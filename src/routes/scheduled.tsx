import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useAuth } from "@/hooks/useAuth";
import { useWorkspace } from "@/hooks/useWorkspace";
import { useEffect, useState } from "react";
import { Calendar, Clock, Trash2, ExternalLink, CheckCircle2, XCircle, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AppNav } from "@/components/AppNav";
import { WorkspaceSwitcher } from "@/components/WorkspaceSwitcher";

export const Route = createFileRoute("/scheduled")({
  component: ScheduledPage,
});

interface ScheduledPost {
  id: string;
  draft_id: string;
  scheduled_at: string;
  status: string;
  platforms: string[];
  error_message: string | null;
  drafts: { title: string; text: string } | null;
}

interface Draft {
  id: string;
  title: string;
}

const PLATFORMS = ["linkedin", "x", "instagram", "facebook"] as const;

function ScheduledPage() {
  const { user, loading: authLoading } = useAuth();
  const { current } = useWorkspace();
  const navigate = useNavigate();
  const [posts, setPosts] = useState<ScheduledPost[]>([]);
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [draftId, setDraftId] = useState("");
  const [when, setWhen] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set(["linkedin"]));
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!authLoading && !user) navigate({ to: "/login" });
  }, [authLoading, user, navigate]);

  useEffect(() => {
    if (!current) return;
    (async () => {
      const { supabase } = await import("@/integrations/supabase/client");
      const [pRes, dRes] = await Promise.all([
        supabase.from("scheduled_posts")
          .select("id, draft_id, scheduled_at, status, platforms, error_message, drafts(title, text)")
          .eq("workspace_id", current.id)
          .order("scheduled_at", { ascending: true }),
        supabase.from("drafts").select("id, title").eq("workspace_id", current.id).order("updated_at", { ascending: false }),
      ]);
      setPosts((pRes.data || []) as any);
      setDrafts((dRes.data || []) as Draft[]);
    })();
  }, [current?.id]);

  const togglePlatform = (p: string) => {
    setSelected((prev) => {
      const n = new Set(prev);
      if (n.has(p)) n.delete(p); else n.add(p);
      return n;
    });
  };

  const schedule = async () => {
    if (!current || !user || !draftId || !when || selected.size === 0) return;
    setBusy(true);
    const { supabase } = await import("@/integrations/supabase/client");
    const { data } = await supabase.from("scheduled_posts").insert({
      draft_id: draftId,
      workspace_id: current.id,
      user_id: user.id,
      scheduled_at: new Date(when).toISOString(),
      platforms: Array.from(selected) as any,
      status: "scheduled",
    }).select("id, draft_id, scheduled_at, status, platforms, error_message, drafts(title, text)").single();
    if (data) setPosts((p) => [...p, data as any].sort((a, b) => a.scheduled_at.localeCompare(b.scheduled_at)));
    setDraftId("");
    setWhen("");
    setBusy(false);
  };

  const cancel = async (id: string) => {
    const { supabase } = await import("@/integrations/supabase/client");
    await supabase.from("scheduled_posts").update({ status: "canceled" }).eq("id", id);
    setPosts((p) => p.map((x) => (x.id === id ? { ...x, status: "canceled" } : x)));
  };

  const remove = async (id: string) => {
    const { supabase } = await import("@/integrations/supabase/client");
    await supabase.from("scheduled_posts").delete().eq("id", id);
    setPosts((p) => p.filter((x) => x.id !== id));
  };

  if (authLoading || !user) {
    return <div className="flex min-h-screen items-center justify-center bg-background"><div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" /></div>;
  }

  const statusBadge = (s: string) => {
    const map: Record<string, { label: string; cls: string; icon: any }> = {
      scheduled: { label: "Scheduled", cls: "bg-blue-100 text-blue-700", icon: Clock },
      ready: { label: "Ready", cls: "bg-amber-100 text-amber-700", icon: Clock },
      publishing: { label: "Publishing", cls: "bg-amber-100 text-amber-700", icon: Clock },
      published: { label: "Published", cls: "bg-emerald-100 text-emerald-700", icon: CheckCircle2 },
      failed: { label: "Failed", cls: "bg-red-100 text-red-700", icon: AlertCircle },
      canceled: { label: "Canceled", cls: "bg-muted text-muted-foreground", icon: XCircle },
    };
    const m = map[s] || map.scheduled;
    const Icon = m.icon;
    return <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium ${m.cls}`}><Icon className="h-2.5 w-2.5" />{m.label}</span>;
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-10 flex h-14 items-center justify-between border-b border-border bg-white px-6">
        <div className="flex items-center gap-4">
          <Link to="/dashboard" className="text-base font-semibold tracking-tight">Social Page</Link>
          <WorkspaceSwitcher />
          <AppNav />
        </div>
      </header>

      <div className="mx-auto max-w-4xl px-6 py-10 space-y-8">
        <section>
          <h1 className="text-2xl font-semibold tracking-tight flex items-center gap-2"><Calendar className="h-6 w-6" /> Scheduled posts</h1>
          <p className="text-sm text-muted-foreground mt-1">Schedule a draft for future publishing. LinkedIn auto-publish requires the LinkedIn integration to be connected.</p>
        </section>

        <section className="rounded-xl border border-border bg-card p-6 shadow-sm space-y-4">
          <h2 className="text-base font-semibold">Schedule a new post</h2>
          {drafts.length === 0 ? (
            <p className="text-sm text-muted-foreground">No drafts yet. <Link to="/editor" className="text-primary underline">Create one</Link> first.</p>
          ) : (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-muted-foreground mb-1.5 block">Draft</label>
                  <select
                    value={draftId}
                    onChange={(e) => setDraftId(e.target.value)}
                    className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm"
                  >
                    <option value="">Select a draft…</option>
                    {drafts.map((d) => <option key={d.id} value={d.id}>{d.title || "Untitled"}</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-medium text-muted-foreground mb-1.5 block">Publish at</label>
                  <input
                    type="datetime-local"
                    value={when}
                    onChange={(e) => setWhen(e.target.value)}
                    className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground mb-1.5 block">Platforms</label>
                <div className="flex flex-wrap gap-1.5">
                  {PLATFORMS.map((p) => (
                    <button
                      key={p}
                      onClick={() => togglePlatform(p)}
                      className={`rounded-full px-3 py-1 text-xs font-medium capitalize transition-colors ${
                        selected.has(p) ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:bg-accent"
                      }`}
                    >
                      {p === "x" ? "X" : p}
                    </button>
                  ))}
                </div>
                <p className="text-[10px] text-muted-foreground mt-2">Only LinkedIn auto-publishes today. Other platforms save the schedule for reminder.</p>
              </div>
              <Button onClick={schedule} disabled={busy || !draftId || !when || selected.size === 0}>
                {busy ? "Scheduling…" : "Schedule post"}
              </Button>
            </>
          )}
        </section>

        <section>
          <h2 className="text-base font-semibold mb-3">Upcoming & history</h2>
          {posts.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border py-12 text-center text-sm text-muted-foreground">
              No scheduled posts yet.
            </div>
          ) : (
            <div className="space-y-2">
              {posts.map((p) => (
                <div key={p.id} className="rounded-lg border border-border bg-card p-4 flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      {statusBadge(p.status)}
                      <span className="text-xs text-muted-foreground">
                        {new Date(p.scheduled_at).toLocaleString()}
                      </span>
                    </div>
                    <p className="text-sm font-medium truncate">{p.drafts?.title || "Untitled draft"}</p>
                    <p className="text-xs text-muted-foreground line-clamp-2 mt-0.5">{p.drafts?.text?.slice(0, 200) || ""}</p>
                    <div className="flex gap-1 mt-2">
                      {p.platforms.map((pl) => (
                        <span key={pl} className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium capitalize">{pl === "x" ? "X" : pl}</span>
                      ))}
                    </div>
                    {p.error_message && <p className="text-xs text-destructive mt-1.5">{p.error_message}</p>}
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <Link to="/editor" search={{ draft: p.draft_id }} className="text-muted-foreground hover:text-foreground p-1.5 rounded hover:bg-accent">
                      <ExternalLink className="h-3.5 w-3.5" />
                    </Link>
                    {p.status === "scheduled" && (
                      <button onClick={() => cancel(p.id)} className="text-xs text-muted-foreground hover:text-foreground px-2 py-1 rounded hover:bg-accent">Cancel</button>
                    )}
                    <button onClick={() => remove(p.id)} className="text-muted-foreground hover:text-destructive p-1.5 rounded hover:bg-destructive/10">
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
