import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";

// Publish a LinkedIn post via the Lovable connector gateway
async function publishLinkedIn(text: string): Promise<{ ok: boolean; error?: string; id?: string }> {
  const lovableKey = process.env.LOVABLE_API_KEY;
  const linkedinKey = process.env.LINKEDIN_API_KEY;
  if (!lovableKey || !linkedinKey) {
    return { ok: false, error: "LinkedIn integration not connected" };
  }
  const gateway = "https://connector-gateway.lovable.dev/linkedin";
  // Get the connected user URN
  const meRes = await fetch(`${gateway}/v2/userinfo`, {
    headers: {
      Authorization: `Bearer ${lovableKey}`,
      "X-Connection-Api-Key": linkedinKey,
    },
  });
  if (!meRes.ok) return { ok: false, error: `LinkedIn auth failed: ${meRes.status}` };
  const me = await meRes.json();
  const authorUrn = `urn:li:person:${me.sub}`;

  const postRes = await fetch(`${gateway}/v2/ugcPosts`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${lovableKey}`,
      "X-Connection-Api-Key": linkedinKey,
      "Content-Type": "application/json",
      "X-Restli-Protocol-Version": "2.0.0",
    },
    body: JSON.stringify({
      author: authorUrn,
      lifecycleState: "PUBLISHED",
      specificContent: {
        "com.linkedin.ugc.ShareContent": {
          shareCommentary: { text },
          shareMediaCategory: "NONE",
        },
      },
      visibility: { "com.linkedin.ugc.MemberNetworkVisibility": "PUBLIC" },
    }),
  });
  if (!postRes.ok) {
    const body = await postRes.text();
    return { ok: false, error: `LinkedIn post failed: ${postRes.status} ${body.slice(0, 200)}` };
  }
  const data = await postRes.json();
  return { ok: true, id: data.id };
}

export const Route = createFileRoute("/api/public/hooks/process-scheduled")({
  server: {
    handlers: {
      POST: async () => {
        const supabaseUrl = process.env.SUPABASE_URL!;
        const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
        const admin = createClient(supabaseUrl, serviceKey, {
          auth: { autoRefreshToken: false, persistSession: false },
        });

        // Find scheduled posts due now
        const { data: due, error } = await admin
          .from("scheduled_posts")
          .select("id, draft_id, workspace_id, user_id, platforms, drafts(text)")
          .eq("status", "scheduled")
          .lte("scheduled_at", new Date().toISOString())
          .limit(20);

        if (error) {
          return Response.json({ ok: false, error: error.message }, { status: 500 });
        }

        const processed: any[] = [];

        for (const post of (due || []) as any[]) {
          // Mark publishing
          await admin.from("scheduled_posts").update({ status: "publishing" }).eq("id", post.id);

          const results: Record<string, any> = {};
          let overallOk = true;
          let lastError = "";
          const text = post.drafts?.text || "";

          for (const platform of (post.platforms || []) as string[]) {
            if (platform === "linkedin") {
              const r = await publishLinkedIn(text);
              results[platform] = r;
              if (!r.ok) { overallOk = false; lastError = r.error || ""; }
              await admin.from("post_analytics_events").insert({
                workspace_id: post.workspace_id,
                draft_id: post.draft_id,
                scheduled_post_id: post.id,
                user_id: post.user_id,
                event_type: r.ok ? "publish_success" : "publish_failed",
                platform: "linkedin" as any,
                metadata: r,
              });
            } else {
              // Other platforms: mark as reminder (manual publish required)
              results[platform] = { ok: false, error: "Auto-publish not available — copy from editor" };
              overallOk = false;
              if (!lastError) lastError = `${platform} requires manual publish`;
              await admin.from("post_analytics_events").insert({
                workspace_id: post.workspace_id,
                draft_id: post.draft_id,
                scheduled_post_id: post.id,
                user_id: post.user_id,
                event_type: "publish_skipped",
                platform: platform as any,
                metadata: results[platform],
              });
            }
          }

          await admin.from("scheduled_posts").update({
            status: overallOk ? "published" : "failed",
            publish_results: results,
            error_message: overallOk ? null : lastError,
            published_at: overallOk ? new Date().toISOString() : null,
          }).eq("id", post.id);

          processed.push({ id: post.id, ok: overallOk });
        }

        return Response.json({ ok: true, processed: processed.length, results: processed });
      },
    },
  },
});
