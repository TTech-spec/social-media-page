import { Link, useRouterState } from "@tanstack/react-router";
import { LayoutDashboard, Calendar, BarChart3, Users } from "lucide-react";

const items = [
  { to: "/dashboard", label: "Drafts", icon: LayoutDashboard },
  { to: "/scheduled", label: "Scheduled", icon: Calendar },
  { to: "/analytics", label: "Analytics", icon: BarChart3 },
  { to: "/workspaces", label: "Workspace", icon: Users },
] as const;

export function AppNav() {
  const { location } = useRouterState();
  return (
    <nav className="flex items-center gap-0.5">
      {items.map(({ to, label, icon: Icon }) => {
        const active = location.pathname === to;
        return (
          <Link
            key={to}
            to={to}
            className={`flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${
              active ? "bg-accent text-foreground" : "text-muted-foreground hover:bg-accent/50 hover:text-foreground"
            }`}
          >
            <Icon className="h-3.5 w-3.5" />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
