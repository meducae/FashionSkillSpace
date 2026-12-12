import "server-only";
import type { DemoPersonaDTO } from "@/contracts/domain";

export interface DemoAccess {
  enabled: boolean;
  personas: DemoPersonaDTO[];
}

/**
 * Integration seam with atelier-platform (listDemoPersonas + ATELIER_DEMO_LOGIN).
 * Until the platform's seed and demo endpoint exist, demo access is reported as off and the section is not shown.
 */
export async function getDemoAccess(): Promise<DemoAccess> {
  return { enabled: false, personas: [] };
}
