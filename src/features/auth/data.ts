import "server-only";
import { unstable_rethrow } from "next/navigation";
import type { DemoPersonaDTO } from "@/contracts/domain";
import { isDemoLoginEnabled, listDemoPersonas } from "@/server/queries";

export interface DemoAccess {
  enabled: boolean;
  personas: DemoPersonaDTO[];
}

/** Demo personas for the sign-in page (only when ATELIER_DEMO_LOGIN is on). A failed lookup hides the section. */
export async function getDemoAccess(): Promise<DemoAccess> {
  try {
    const enabled = await isDemoLoginEnabled();
    return { enabled, personas: enabled ? await listDemoPersonas() : [] };
  } catch (err) {
    unstable_rethrow(err);
    console.error("[uipub] demo personas lookup failed:", err);
    return { enabled: false, personas: [] };
  }
}
