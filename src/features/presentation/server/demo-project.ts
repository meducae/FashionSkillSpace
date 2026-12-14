import "server-only";
import { FLAGSHIP } from "../flagship";

/**
 * The project the live demo creates in: the dedicated demonstration project when this deployment configures one
 * (PRESENTATION_PROJECT_ID, see scripts/presentation-prestage.mjs), else the seeded flagship project.
 */
export function demoProjectId(): string {
  const id = (process.env.PRESENTATION_PROJECT_ID ?? "").trim();
  return /^[a-z0-9_-]{3,64}$/i.test(id) ? id : FLAGSHIP.projectId;
}
