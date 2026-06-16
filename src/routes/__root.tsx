import { Outlet, createRootRoute, HeadContent, Scripts } from "@tanstack/react-router";
import { AuthProvider } from "@/hooks/useAuth";
import { WorkspaceProvider } from "@/hooks/useWorkspace";

import appCss from "../styles.css?url";

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "Social Page — Plan, preview, and schedule social posts together" },
      { name: "description", content: "Social Page is a free team workspace for crafting, previewing, scheduling, and publishing social media posts across Instagram, LinkedIn, X, and Facebook." },
      { name: "author", content: "Social Page" },
      { property: "og:title", content: "Social Page — Plan, preview, and schedule social posts together" },
      { property: "og:description", content: "Free team workspace for crafting, previewing, scheduling and publishing posts across every major platform." },
      { property: "og:type", content: "website" },
      { name: "twitter:title", content: "Social Page — Plan, preview, and schedule social posts together" },
      { name: "twitter:description", content: "Free team workspace for crafting, previewing, scheduling and publishing posts across every major platform." },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      { rel: "stylesheet", href: "https://fonts.googleapis.com/css2?family=Miranda+Sans:wght@400;500;600;700&display=swap" },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
});

function RootShell({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  return (
    <AuthProvider>
      <WorkspaceProvider>
        <Outlet />
      </WorkspaceProvider>
    </AuthProvider>
  );
}
