"use client";
import { createContext, useContext } from "react";
import type { Capability } from "@/contracts/roles";
import type { ViewportApi } from "@/contracts/viewport";
import type { Lookups } from "./data/lookups";
import type { WorkspaceBootstrap } from "./data/types";
import type { VersionCache } from "./data/version-cache";
import type { WorkspaceActions } from "./controller";
import type { Store } from "./state/store";
import type { WorkspaceState } from "./state/workspace";

export interface WorkspaceContextValue {
  store: Store<WorkspaceState>;
  boot: WorkspaceBootstrap;
  lookups: Lookups;
  caps: ReadonlySet<Capability>;
  versions: VersionCache;
  actions: WorkspaceActions;
  viewportApiRef: { current: ViewportApi | null };
}

export const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

export function useWorkspace(): WorkspaceContextValue {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) throw new Error("useWorkspace must be used inside <Workspace>");
  return ctx;
}
