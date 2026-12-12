import type { ProjectRole } from "@/contracts/roles";

/** The minimum the client-side shell needs to know about the signed-in person (no email, no ids beyond handle). */
export interface ShellViewer {
  name: string;
  handle: string;
  avatarUrl: string | null;
  primaryRole: ProjectRole;
  isBrandRep: boolean;
}
