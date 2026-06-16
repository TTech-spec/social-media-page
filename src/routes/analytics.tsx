import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useAuth } from "@/hooks/useAuth";
import { useWorkspace } from "@/hooks/useWorkspace";
import { useEffect, useState } from "react";
import { BarChart3, FileText, Calendar, CheckCircle2, Sparkles, Users } from "lucide-react";
import { AppNav } from "@/components/AppNav";
import { WorkspaceSwitcher } from "@/components/WorkspaceSwitcher";

export const Route = createFileRoute("/analytics")({
  component: AnalyticsPage,
});

interface Stats {
  drafts: number;
  scheduled: number;
  published: number;
  failed: number;
  members: number;
  byPlatform: Record<string, number>;
  recent: { id: string; event_type: string; platform: string | null; created_at: string }[];
}

function AnalyticsPage() {
  const { user, loading: authLoading } = useAuth();
  const { current } = useWorkspace();
  const navigate = useNavigate();
  const [stats, setStats] = useState<Stats | null>(null);

  useEffect(() => {
    if (!authLoading && !user) navigate({ to: "/login" });
  }, [authLoading, user, navigate]);

  useEffect(() => {
    if (!current) return;
    (async () => {
      const { supabase } = await import("@/integrations/supabase/client");
      const [draftsC, schedC, pubC, failC, membersC, evtRes] = await Promise.all([
        supabase.from("drafts").select("id", { count: "exact", head: true }).eq("workspace_id", current.id),
        supabase.from("scheduled_posts").select("id", { count: "exact", head: true }).eq("workspace_id", current.id).in("status", ["scheduled", "ready"]),
        supabase.from("scheduled_posts").select("id, platforms", { count: "exact" }).eq("workspace_id", current.id).eq("status", "published"),
        supabase.from("scheduled_posts").select("id", { count: "exact", head: true }).eq("workspace_id", current.id).eq("status", "failed"),
        supabase.from("workspace_members").select("id", { count: "exact", head: true }).eq("workspace_id", current.id),
        supabase.from("post_analytics_events").select("id, event_type, platform, created_at").eq("workspace_id", current.id).order("created_at", { ascending: false }).limit(20),
      ]);

      const byPlatform: Record<string, number> = {};
      ((pubC.data || []) as any[]).forEach((p) => {
        (p.platforms || []).forEach((pl: string) => { byPlatform[pl] = (byPlatform[pl] || 0) + 1; });
      });

      setStats({
        drafts: draftsC.count || 0,
        scheduled: schedC.count || 0,
        published: pubC.count || 0,
        failed: failC.count || 0,
        members: membersC.count || 0,
        byPlatform,
        recent: (evtRes.data || []) as any,
      });
    })();
  }, [current?.id]);

  if (authLoading || !user) {
    return <div className="flex min-h-screen items-center justify-center bg-background"><div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" /></div>;
  }

  const cards = stats ? [
    { label: "Drafts", value: stats.drafts, icon: FileText, color: "text-blue-600 bg-blue-50" },
    { label: "Scheduled", value: stats.scheduled, icon: Calendar, color: "text-amber-600 bg-amber-50" },
    { label: "Published", value: stats.published, icon: CheckCircle2, color: "text-emerald-600 bg-emerald-50" },
    { label: "Members", value: stats.members, icon: Users, color: "text-purple-600 bg-purple-50" },
  ] : [];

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
          <h1 className="text-2xl font-semibold tracking-tight flex items-center gap-2"><BarChart3 className="h-6 w-6" /> Analytics</h1>
          <p className="text-sm text-muted-foreground mt-1">Workspace activity and publishing summary for {current?.name}.</p>
        </section>

        {!stats ? (
          <div className="flex justify-center py-12"><div className="h-5 w-5 animate-spin rounded-full border-2 border-primary border-t-transparent" /></div>
        ) : (
          <>
            <section className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {cards.map(({ label, value, icon: Icon, color }) => (
                <div key={label} className="rounded-xl border border-border bg-card p-4 shadow-sm">
                  <div className={`h-9 w-9 rounded-lg ${color} flex items-center justify-center mb-2`}>
                    <Icon className="h-4 w-4" />
                  </div>
                  <p className="text-2xl font-semibold">{value}</p>
                  <p className="text-xs text-muted-foreground">{label}</p>
                </div>
              ))}
            </section>

            <section className="rounded-xl border border-border bg-card p-6 shadow-sm">
              <h2 className="text-base font-semibold mb-4">Published by platform</h2>
              {Object.keys(stats.byPlatform).length === 0 ? (
                <p className="text-sm text-muted-foreground">No published posts yet.</p>
              ) : (
                <div className="space-y-2">
                  {Object.entries(stats.byPlatform).map(([platform, count]) => {
                    const max = Math.max(...Object.values(stats.byPlatform));
                    const pct = (count / max) * 100;
                    return (
                      <div key={platform}>
                        <div className="flex justify-between text-xs mb-1">
                          <span className="capitalize font-medium">{platform === "x" ? "X" : platform}</span>
                          <span className="text-muted-foreground">{count}</span>
                        </div>
                        <div className="h-2 bg-muted rounded-full overflow-hidden">
                          <div className="h-full bg-primary rounded-full" style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            <section className="rounded-xl border border-border bg-card p-6 shadow-sm">
              <h2 className="text-base font-semibold mb-4 flex items-center gap-2"><Sparkles className="h-4 w-4" /> Recent activity</h2>
              {stats.recent.length === 0 ? (
                <p className="text-sm text-muted-foreground">No activity yet.</p>
              ) : (
                <ul className="space-y-1">
                  {stats.recent.map((e) => (
                    <li key={e.id} className="flex items-center justify-between text-sm py-1.5 border-b border-border last:border-0">
                      <span className="text-foreground">
                        {e.event_type}
                        {e.platform && <span className="text-muted-foreground"> · {e.platform === "x" ? "X" : e.platform}</span>}
                      </span>
                      <span className="text-xs text-muted-foreground">{new Date(e.created_at).toLocaleString()}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </>
        )}
      </div>
    </div>
  );
}
