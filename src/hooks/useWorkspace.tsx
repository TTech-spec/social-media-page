import { useState, useEffect, useCallback, useContext, createContext, type ReactNode } from "react";
import { useAuth } from "./useAuth";

export interface Workspace {
  id: string;
  name: string;
  owner_id: string;
  role: string;
}

interface WorkspaceContextType {
  workspaces: Workspace[];
  current: Workspace | null;
  loading: boolean;
  setCurrent: (ws: Workspace) => void;
  refresh: () => Promise<void>;
  createWorkspace: (name: string) => Promise<Workspace | null>;
}

const WorkspaceContext = createContext<WorkspaceContextType>({
  workspaces: [],
  current: null,
  loading: true,
  setCurrent: () => {},
  refresh: async () => {},
  createWorkspace: async () => null,
});

export const useWorkspace = () => useContext(WorkspaceContext);

const STORAGE_KEY = "socialpage:current-workspace";

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const { user, loading: authLoading } = useAuth();
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [current, setCurrentState] = useState<Workspace | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!user) {
      setWorkspaces([]);
      setCurrentState(null);
      setLoading(false);
      return;
    }
    try {
      const { supabase } = await import("@/integrations/supabase/client");
      const { data } = await supabase
        .from("workspace_members")
        .select("role, workspace_id, workspaces!inner(id, name, owner_id)")
        .eq("user_id", user.id);

      const list: Workspace[] = (data || []).map((row: any) => ({
        id: row.workspaces.id,
        name: row.workspaces.name,
        owner_id: row.workspaces.owner_id,
        role: row.role,
      }));
      setWorkspaces(list);

      // Restore selection from localStorage
      const stored = typeof window !== "undefined" ? window.localStorage.getItem(STORAGE_KEY) : null;
      const found = stored ? list.find((w) => w.id === stored) : null;
      setCurrentState(found || list[0] || null);
    } catch (e) {
      console.error("Failed to load workspaces", e);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (!authLoading) load();
  }, [authLoading, load]);

  const setCurrent = useCallback((ws: Workspace) => {
    setCurrentState(ws);
    if (typeof window !== "undefined") window.localStorage.setItem(STORAGE_KEY, ws.id);
  }, []);

  const createWorkspace = useCallback(async (name: string): Promise<Workspace | null> => {
    if (!user) return null;
    const { supabase } = await import("@/integrations/supabase/client");
    const { data: ws } = await supabase
      .from("workspaces")
      .insert({ name, owner_id: user.id })
      .select()
      .single();
    if (!ws) return null;
    await supabase.from("workspace_members").insert({
      workspace_id: ws.id,
      user_id: user.id,
      role: "owner",
    });
    await load();
    const created: Workspace = { id: ws.id, name: ws.name, owner_id: ws.owner_id, role: "owner" };
    setCurrent(created);
    return created;
  }, [user, load, setCurrent]);

  return (
    <WorkspaceContext value={{ workspaces, current, loading, setCurrent, refresh: load, createWorkspace }}>
      {children}
    </WorkspaceContext>
  );
}
