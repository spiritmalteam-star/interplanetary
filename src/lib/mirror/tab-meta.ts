import type { ToolTabKey } from "@/lib/mirror-store";
import { WORKSPACES, WORKSPACE_ORDER } from "@/lib/mirror/workspaces";

/* THE TAB MARKS — one icon and one label per room, read from the registry.
   They live here (not inside the workspace component) because the tree reads
   them at the chamber's first breath, and importing them from the workspace
   dragged the whole workspace shell into the first bundle although the
   workspace itself mounts only when a room opens. ToolWorkspace re-exports
   them, so every old import keeps working. */

/* one row per page — read from the registry (the tab bar and the
   history panel's maker trail wear the same marks from the same shelf) */
export const TAB_META: Record<
  ToolTabKey,
  { icon: (typeof WORKSPACES)[ToolTabKey]["icon"]; label: string }
> = WORKSPACE_ORDER.reduce(
  (acc, id) => {
    acc[id] = { icon: WORKSPACES[id].icon, label: WORKSPACES[id].title };
    return acc;
  },
  {} as Record<
    ToolTabKey,
    { icon: (typeof WORKSPACES)[ToolTabKey]["icon"]; label: string }
  >
);
