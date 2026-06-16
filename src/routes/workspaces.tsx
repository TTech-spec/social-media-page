import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useAuth } from "@/hooks/useAuth";
import { useWorkspace } from "@/hooks/useWorkspace";
import { useEffect, useState } from "react";
import { Users, Mail, Trash2, Plus, Shield } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AppNav } from "@/components/AppNav";
import { WorkspaceSwitcher } from "@/components/WorkspaceSwitcher";

export const Route = createFileRoute("/workspaces")({
  component: WorkspacesPage,
});

interface Member {
  id: string;
  user_id: string;
  role: string;
  display_name: string;
}
interface Invite {
  id: string;
  email: string;
  role: string;
  created_at: string;
}

function WorkspacesPage() {
  const { user, loading: authLoading } = useAuth();
  const { current, refresh, createWorkspace } = useWorkspace();
  const navigate = useNavigate();
  const [members, setMembers] = useState<Member[]>([]);
  const [invites, setInvites] = useState<Invite[]>([]);
  const [name, setName] = useState("");
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<"editor" | "admin" | "viewer">("editor");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!authLoading && !user) navigate({ to: "/login" });
  }, [authLoading, user, navigate]);

  useEffect(() => { if (current) setName(current.name); }, [current?.id]);

  useEffect(() => {
    if (!current) return;
    (async () => {
      const { supabase } = await import("@/integrations/supabase/client");
      const [mRes, iRes] = await Promise.all([
        supabase.from("workspace_members")
          .select("id, user_id, role, profiles(display_name)")
          .eq("workspace_id", current.id),
        supabase.from("workspace_invites")
          .select("id, email, role, created_at")
          .eq("workspace_id", current.id)
          .is("accepted_at", null),
      ]);
      setMembers(((mRes.data || []) as any[]).map((m) => ({
        id: m.id, user_id: m.user_id, role: m.role,
        display_name: m.profiles?.display_name || "",
      })));
      setInvites((iRes.data || []) as Invite[]);
    })();
  }, [current?.id]);

  const renameWs = async () => {
    if (!current || !name.trim()) return;
    setBusy(true);
    const { supabase } = await import("@/integrations/supabase/client");
    await supabase.from("workspaces").update({ name: name.trim() }).eq("id", current.id);
    await refresh();
    setBusy(false);
  };

  const invite = async () => {
    if (!current || !user || !inviteEmail.includes("@")) return;
    setBusy(true);
    const { supabase } = await import("@/integrations/supabase/client");
    const { data, error } = await supabase.from("workspace_invites").insert({
      workspace_id: current.id,
      email: inviteEmail.trim().toLowerCase(),
      role: inviteRole,
      invited_by: user.id,
    }).select().single();
    if (!error && data) setInvites((p) => [...p, data as Invite]);
    setInviteEmail("");
    setBusy(false);
  };

  const removeMember = async (id: string) => {
    const { supabase } = await import("@/integrations/supabase/client");
    await supabase.from("workspace_members").delete().eq("id", id);
    setMembers((p) => p.filter((m) => m.id !== id));
  };

  const cancelInvite = async (id: string) => {
    const { supabase } = await import("@/integrations/supabase/client");
    await supabase.from("workspace_invites").delete().eq("id", id);
    setInvites((p) => p.filter((i) => i.id !== id));
  };

  const updateRole = async (id: string, role: string) => {
    const { supabase } = await import("@/integrations/supabase/client");
    await supabase.from("workspace_members").update({ role: role as any }).eq("id", id);
    setMembers((p) => p.map((m) => (m.id === id ? { ...m, role } : m)));
  };

  if (authLoading || !user) {
    return <div className="flex min-h-screen items-center justify-center bg-background"><div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" /></div>;
  }

  const isAdmin = current?.role === "owner" || current?.role === "admin";

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-10 flex h-14 items-center justify-between border-b border-border bg-white px-6">
        <div className="flex items-center gap-4">
          <Link to="/dashboard" className="text-base font-semibold tracking-tight">Social Page</Link>
          <WorkspaceSwitcher />
          <AppNav />
        </div>
      </header>

      <div className="mx-auto max-w-3xl px-6 py-10 space-y-8">
        <section>
          <h1 className="text-2xl font-semibold tracking-tight">Workspace</h1>
          <p className="text-sm text-muted-foreground mt-1">Manage your team's shared workspace, members, and invitations.</p>
        </section>

        {current && (
          <>
            <section className="rounded-xl border border-border bg-card p-6 shadow-sm space-y-4">
              <h2 className="text-base font-semibold">Workspace details</h2>
              <div className="flex items-center gap-2">
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  disabled={!isAdmin}
                  className="flex-1 rounded-lg border border-input bg-transparent px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring disabled:opacity-60"
                />
                <Button size="sm" onClick={renameWs} disabled={!isAdmin || busy}>Save</Button>
              </div>
              <p className="text-xs text-muted-foreground">Your role: <span className="font-medium text-foreground">{current.role}</span></p>
            </section>

            <section className="rounded-xl border border-border bg-card p-6 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold flex items-center gap-2"><Users className="h-4 w-4" /> Members</h2>
                <span className="text-xs text-muted-foreground">{members.length} member{members.length === 1 ? "" : "s"}</span>
              </div>
              <div className="space-y-2">
                {members.map((m) => (
                  <div key={m.id} className="flex items-center justify-between rounded-lg border border-border p-3">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10 text-primary text-xs font-medium">
                        {(m.display_name?.[0] || "?").toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-medium truncate">{m.display_name || "Member"}</p>
                        <p className="text-[10px] text-muted-foreground">{m.user_id === user.id ? "You" : m.user_id.slice(0, 8)}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {isAdmin && m.role !== "owner" ? (
                        <select
                          value={m.role}
                          onChange={(e) => updateRole(m.id, e.target.value)}
                          className="rounded border border-input bg-transparent px-2 py-1 text-xs"
                        >
                          <option value="viewer">Viewer</option>
                          <option value="editor">Editor</option>
                          <option value="admin">Admin</option>
                        </select>
                      ) : (
                        <span className="flex items-center gap-1 text-xs text-muted-foreground"><Shield className="h-3 w-3" />{m.role}</span>
                      )}
                      {isAdmin && m.role !== "owner" && m.user_id !== user.id && (
                        <button onClick={() => removeMember(m.id)} className="text-muted-foreground hover:text-destructive">
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {isAdmin && (
              <section className="rounded-xl border border-border bg-card p-6 shadow-sm space-y-4">
                <h2 className="text-base font-semibold flex items-center gap-2"><Mail className="h-4 w-4" /> Invite members</h2>
                <p className="text-xs text-muted-foreground">When the invited person signs up with this email, they're added automatically.</p>
                <div className="flex gap-2">
                  <input
                    type="email"
                    value={inviteEmail}
                    onChange={(e) => setInviteEmail(e.target.value)}
                    placeholder="teammate@company.com"
                    className="flex-1 rounded-lg border border-input bg-transparent px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                  />
                  <select
                    value={inviteRole}
                    onChange={(e) => setInviteRole(e.target.value as any)}
                    className="rounded-lg border border-input bg-transparent px-2 py-2 text-sm"
                  >
                    <option value="viewer">Viewer</option>
                    <option value="editor">Editor</option>
                    <option value="admin">Admin</option>
                  </select>
                  <Button size="sm" onClick={invite} disabled={busy || !inviteEmail.includes("@")}>
                    <Plus className="h-3.5 w-3.5 mr-1" /> Invite
                  </Button>
                </div>
                {invites.length > 0 && (
                  <div className="space-y-1 pt-2 border-t border-border">
                    <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Pending invites</p>
                    {invites.map((i) => (
                      <div key={i.id} className="flex items-center justify-between rounded-md px-2 py-1.5 text-sm hover:bg-accent/50">
                        <span className="truncate">{i.email} <span className="text-xs text-muted-foreground">· {i.role}</span></span>
                        <button onClick={() => cancelInvite(i.id)} className="text-muted-foreground hover:text-destructive">
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}
          </>
        )}
      </div>
    </div>
  );
}
