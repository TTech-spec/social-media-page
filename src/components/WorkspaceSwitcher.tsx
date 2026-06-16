import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { ChevronDown, Check, Plus, Users } from "lucide-react";
import { useWorkspace } from "@/hooks/useWorkspace";

export function WorkspaceSwitcher() {
  const { workspaces, current, setCurrent, createWorkspace } = useWorkspace();
  const [open, setOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");

  const handleCreate = async () => {
    if (!name.trim()) return;
    await createWorkspace(name.trim());
    setName("");
    setCreating(false);
    setOpen(false);
  };

  return (
    <div className="relative">
      <button
        onClick={() => setOpen(!open)}
        className="flex items-center gap-2 rounded-md border border-border bg-white px-2.5 py-1.5 text-xs font-medium text-foreground hover:border-primary/40 transition-colors"
      >
        <Users className="h-3.5 w-3.5 text-muted-foreground" />
        <span className="max-w-[120px] truncate">{current?.name || "Workspace"}</span>
        <ChevronDown className={`h-3 w-3 text-muted-foreground transition-transform ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => { setOpen(false); setCreating(false); }} />
          <div className="absolute left-0 top-full z-20 mt-1 w-64 rounded-lg border border-border bg-popover p-1 shadow-lg">
            <div className="px-2 py-1.5 text-[10px] uppercase tracking-wider text-muted-foreground">Workspaces</div>
            {workspaces.map((ws) => (
              <button
                key={ws.id}
                onClick={() => { setCurrent(ws); setOpen(false); }}
                className="flex w-full items-center justify-between rounded-md px-2 py-1.5 text-sm text-foreground hover:bg-accent"
              >
                <span className="flex items-center gap-2 min-w-0">
                  <span className="truncate">{ws.name}</span>
                  <span className="text-[10px] uppercase text-muted-foreground">{ws.role}</span>
                </span>
                {current?.id === ws.id && <Check className="h-3.5 w-3.5 text-primary" />}
              </button>
            ))}
            <div className="my-1 border-t border-border" />
            {creating ? (
              <div className="flex items-center gap-1 p-1">
                <input
                  autoFocus
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter") handleCreate(); }}
                  placeholder="Workspace name"
                  className="flex-1 rounded border border-input bg-transparent px-2 py-1 text-sm focus:outline-none focus:ring-1 focus:ring-ring"
                />
                <button onClick={handleCreate} className="rounded bg-primary px-2 py-1 text-xs text-primary-foreground">Add</button>
              </div>
            ) : (
              <button
                onClick={() => setCreating(true)}
                className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-sm text-foreground hover:bg-accent"
              >
                <Plus className="h-3.5 w-3.5" /> New workspace
              </button>
            )}
            <Link
              to="/workspaces"
              onClick={() => setOpen(false)}
              className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-sm text-muted-foreground hover:bg-accent hover:text-foreground"
            >
              Manage workspace →
            </Link>
          </div>
        </>
      )}
    </div>
  );
}
