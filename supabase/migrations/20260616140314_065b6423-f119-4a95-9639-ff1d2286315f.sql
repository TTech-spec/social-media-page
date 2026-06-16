
-- ============ ENUMS ============
CREATE TYPE public.workspace_role AS ENUM ('owner', 'admin', 'editor', 'viewer');
CREATE TYPE public.scheduled_post_status AS ENUM ('scheduled', 'ready', 'publishing', 'published', 'failed', 'canceled');
CREATE TYPE public.publish_platform AS ENUM ('linkedin', 'x', 'instagram', 'facebook');

-- ============ WORKSPACES ============
CREATE TABLE public.workspaces (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL DEFAULT 'Workspace',
  owner_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.workspaces TO authenticated;
GRANT ALL ON public.workspaces TO service_role;
ALTER TABLE public.workspaces ENABLE ROW LEVEL SECURITY;

-- ============ MEMBERS ============
CREATE TABLE public.workspace_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  role public.workspace_role NOT NULL DEFAULT 'editor',
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (workspace_id, user_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.workspace_members TO authenticated;
GRANT ALL ON public.workspace_members TO service_role;
ALTER TABLE public.workspace_members ENABLE ROW LEVEL SECURITY;

-- ============ INVITES ============
CREATE TABLE public.workspace_invites (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  email text NOT NULL,
  role public.workspace_role NOT NULL DEFAULT 'editor',
  invited_by uuid NOT NULL,
  accepted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_invites_email ON public.workspace_invites(lower(email)) WHERE accepted_at IS NULL;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.workspace_invites TO authenticated;
GRANT ALL ON public.workspace_invites TO service_role;
ALTER TABLE public.workspace_invites ENABLE ROW LEVEL SECURITY;

-- ============ HELPER FN ============
CREATE OR REPLACE FUNCTION public.is_workspace_member(_workspace_id uuid, _min_role public.workspace_role DEFAULT 'viewer')
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.workspace_members
    WHERE workspace_id = _workspace_id
      AND user_id = auth.uid()
      AND CASE _min_role
        WHEN 'viewer' THEN role IN ('viewer','editor','admin','owner')
        WHEN 'editor' THEN role IN ('editor','admin','owner')
        WHEN 'admin' THEN role IN ('admin','owner')
        WHEN 'owner' THEN role = 'owner'
      END
  )
$$;

-- ============ POLICIES: workspaces ============
CREATE POLICY "Members read workspaces" ON public.workspaces
  FOR SELECT TO authenticated
  USING (public.is_workspace_member(id, 'viewer'));
CREATE POLICY "Authenticated create workspaces" ON public.workspaces
  FOR INSERT TO authenticated
  WITH CHECK (owner_id = auth.uid());
CREATE POLICY "Admins update workspaces" ON public.workspaces
  FOR UPDATE TO authenticated
  USING (public.is_workspace_member(id, 'admin'))
  WITH CHECK (public.is_workspace_member(id, 'admin'));
CREATE POLICY "Owners delete workspaces" ON public.workspaces
  FOR DELETE TO authenticated
  USING (public.is_workspace_member(id, 'owner'));

-- ============ POLICIES: workspace_members ============
CREATE POLICY "Members read members" ON public.workspace_members
  FOR SELECT TO authenticated
  USING (public.is_workspace_member(workspace_id, 'viewer'));
CREATE POLICY "Admins add members" ON public.workspace_members
  FOR INSERT TO authenticated
  WITH CHECK (public.is_workspace_member(workspace_id, 'admin') OR user_id = auth.uid());
CREATE POLICY "Admins update members" ON public.workspace_members
  FOR UPDATE TO authenticated
  USING (public.is_workspace_member(workspace_id, 'admin'))
  WITH CHECK (public.is_workspace_member(workspace_id, 'admin'));
CREATE POLICY "Admins or self remove members" ON public.workspace_members
  FOR DELETE TO authenticated
  USING (public.is_workspace_member(workspace_id, 'admin') OR user_id = auth.uid());

-- ============ POLICIES: workspace_invites ============
CREATE POLICY "Admins read invites" ON public.workspace_invites
  FOR SELECT TO authenticated
  USING (public.is_workspace_member(workspace_id, 'admin'));
CREATE POLICY "Admins create invites" ON public.workspace_invites
  FOR INSERT TO authenticated
  WITH CHECK (public.is_workspace_member(workspace_id, 'admin') AND invited_by = auth.uid());
CREATE POLICY "Admins delete invites" ON public.workspace_invites
  FOR DELETE TO authenticated
  USING (public.is_workspace_member(workspace_id, 'admin'));

-- ============ DRAFTS: workspace_id ============
ALTER TABLE public.drafts ADD COLUMN workspace_id uuid REFERENCES public.workspaces(id) ON DELETE CASCADE;

-- Backfill: create a Personal workspace for every user who has data or a profile, then assign drafts.
INSERT INTO public.workspaces (id, name, owner_id)
SELECT gen_random_uuid(), 'Personal', p.id
FROM public.profiles p
WHERE NOT EXISTS (
  SELECT 1 FROM public.workspace_members m WHERE m.user_id = p.id
);

INSERT INTO public.workspace_members (workspace_id, user_id, role)
SELECT w.id, w.owner_id, 'owner'
FROM public.workspaces w
WHERE NOT EXISTS (
  SELECT 1 FROM public.workspace_members m
  WHERE m.workspace_id = w.id AND m.user_id = w.owner_id
);

UPDATE public.drafts d
SET workspace_id = (
  SELECT w.id FROM public.workspaces w
  WHERE w.owner_id = d.user_id
  ORDER BY w.created_at ASC LIMIT 1
)
WHERE workspace_id IS NULL;

-- Make NOT NULL after backfill
ALTER TABLE public.drafts ALTER COLUMN workspace_id SET NOT NULL;

-- Drop old user-scoped draft policy and replace with workspace-scoped ones
DROP POLICY IF EXISTS "Users can CRUD own drafts" ON public.drafts;
CREATE POLICY "Workspace members read drafts" ON public.drafts
  FOR SELECT TO authenticated
  USING (public.is_workspace_member(workspace_id, 'viewer'));
CREATE POLICY "Workspace editors insert drafts" ON public.drafts
  FOR INSERT TO authenticated
  WITH CHECK (public.is_workspace_member(workspace_id, 'editor') AND user_id = auth.uid());
CREATE POLICY "Workspace editors update drafts" ON public.drafts
  FOR UPDATE TO authenticated
  USING (public.is_workspace_member(workspace_id, 'editor'))
  WITH CHECK (public.is_workspace_member(workspace_id, 'editor'));
CREATE POLICY "Workspace editors delete drafts" ON public.drafts
  FOR DELETE TO authenticated
  USING (public.is_workspace_member(workspace_id, 'editor'));

-- Update draft_media policy to follow draft workspace
DROP POLICY IF EXISTS "Users can CRUD own draft media" ON public.draft_media;
CREATE POLICY "Workspace members read draft media" ON public.draft_media
  FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.drafts d
    WHERE d.id = draft_id AND public.is_workspace_member(d.workspace_id, 'viewer')
  ));
CREATE POLICY "Workspace editors write draft media" ON public.draft_media
  FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid() AND EXISTS (
    SELECT 1 FROM public.drafts d
    WHERE d.id = draft_id AND public.is_workspace_member(d.workspace_id, 'editor')
  ));
CREATE POLICY "Workspace editors update draft media" ON public.draft_media
  FOR UPDATE TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.drafts d
    WHERE d.id = draft_id AND public.is_workspace_member(d.workspace_id, 'editor')
  ));
CREATE POLICY "Workspace editors delete draft media" ON public.draft_media
  FOR DELETE TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.drafts d
    WHERE d.id = draft_id AND public.is_workspace_member(d.workspace_id, 'editor')
  ));

-- ============ SCHEDULED POSTS ============
CREATE TABLE public.scheduled_posts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  draft_id uuid NOT NULL REFERENCES public.drafts(id) ON DELETE CASCADE,
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  scheduled_at timestamptz NOT NULL,
  status public.scheduled_post_status NOT NULL DEFAULT 'scheduled',
  platforms public.publish_platform[] NOT NULL DEFAULT '{}',
  publish_results jsonb NOT NULL DEFAULT '{}'::jsonb,
  error_message text,
  published_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_scheduled_due ON public.scheduled_posts(scheduled_at) WHERE status IN ('scheduled', 'ready');
GRANT SELECT, INSERT, UPDATE, DELETE ON public.scheduled_posts TO authenticated;
GRANT ALL ON public.scheduled_posts TO service_role;
ALTER TABLE public.scheduled_posts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Workspace members read scheduled posts" ON public.scheduled_posts
  FOR SELECT TO authenticated
  USING (public.is_workspace_member(workspace_id, 'viewer'));
CREATE POLICY "Workspace editors create scheduled posts" ON public.scheduled_posts
  FOR INSERT TO authenticated
  WITH CHECK (public.is_workspace_member(workspace_id, 'editor') AND user_id = auth.uid());
CREATE POLICY "Workspace editors update scheduled posts" ON public.scheduled_posts
  FOR UPDATE TO authenticated
  USING (public.is_workspace_member(workspace_id, 'editor'))
  WITH CHECK (public.is_workspace_member(workspace_id, 'editor'));
CREATE POLICY "Workspace editors delete scheduled posts" ON public.scheduled_posts
  FOR DELETE TO authenticated
  USING (public.is_workspace_member(workspace_id, 'editor'));

-- ============ ANALYTICS EVENTS ============
CREATE TABLE public.post_analytics_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  draft_id uuid REFERENCES public.drafts(id) ON DELETE SET NULL,
  scheduled_post_id uuid REFERENCES public.scheduled_posts(id) ON DELETE SET NULL,
  user_id uuid NOT NULL,
  event_type text NOT NULL,
  platform public.publish_platform,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_analytics_workspace_time ON public.post_analytics_events(workspace_id, created_at DESC);
GRANT SELECT, INSERT ON public.post_analytics_events TO authenticated;
GRANT ALL ON public.post_analytics_events TO service_role;
ALTER TABLE public.post_analytics_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Workspace members read analytics" ON public.post_analytics_events
  FOR SELECT TO authenticated
  USING (public.is_workspace_member(workspace_id, 'viewer'));
CREATE POLICY "Workspace members insert analytics" ON public.post_analytics_events
  FOR INSERT TO authenticated
  WITH CHECK (public.is_workspace_member(workspace_id, 'viewer') AND user_id = auth.uid());

-- ============ UPDATED_AT TRIGGERS ============
CREATE OR REPLACE FUNCTION public.touch_updated_at()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END;
$$;
CREATE TRIGGER trg_workspaces_updated BEFORE UPDATE ON public.workspaces
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER trg_scheduled_posts_updated BEFORE UPDATE ON public.scheduled_posts
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- ============ NEW USER: auto-create Personal workspace ============
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _ws_id uuid;
BEGIN
  INSERT INTO public.profiles (id, display_name)
  VALUES (NEW.id, COALESCE(NEW.raw_user_meta_data->>'full_name', ''))
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.workspaces (name, owner_id)
  VALUES ('Personal', NEW.id)
  RETURNING id INTO _ws_id;

  INSERT INTO public.workspace_members (workspace_id, user_id, role)
  VALUES (_ws_id, NEW.id, 'owner');

  -- Auto-accept any pending invites for this email
  INSERT INTO public.workspace_members (workspace_id, user_id, role)
  SELECT i.workspace_id, NEW.id, i.role
  FROM public.workspace_invites i
  WHERE lower(i.email) = lower(NEW.email)
    AND i.accepted_at IS NULL
  ON CONFLICT (workspace_id, user_id) DO NOTHING;

  UPDATE public.workspace_invites
  SET accepted_at = now()
  WHERE lower(email) = lower(NEW.email) AND accepted_at IS NULL;

  RETURN NEW;
END; $$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
