/**
 * Visibility gates for the /projects/[projectId]/** layouts. They run ABOVE the route-level loading boundaries, so
 * a missing or private resource answers a real 404 (or the sign-in redirect) instead of a streamed 200 shell.
 * Anonymous visitors get the same redirect whether a project exists or not — no existence oracle.
 * Wrapped in React cache(): pages reuse the same lookups within a request.
 */
import "server-only";
import { cache } from "react";
import { getDesign, getProjectDetail, getReview, getViewer } from "@/server/queries";
import { DEV_FIXTURE_ID } from "@/features/workspace/dev/fixture";

export const projectFor = cache((projectId: string) => getProjectDetail(projectId));
export const designFor = cache((designId: string) => getDesign(designId));
export const reviewFor = cache((reviewId: string) => getReview(reviewId));

export const isDevFixture = (id: string) => process.env.NODE_ENV !== "production" && id === DEV_FIXTURE_ID;

export type Gate = "ok" | "not_found" | "signin";

export async function projectGate(projectId: string): Promise<Gate> {
  if (isDevFixture(projectId)) return "ok";
  const [viewer, project] = await Promise.all([getViewer(), projectFor(projectId)]);
  if (project) return "ok";
  return viewer ? "not_found" : "signin";
}

export async function designGate(projectId: string, designId: string): Promise<Gate> {
  if (isDevFixture(projectId)) return designId === DEV_FIXTURE_ID ? "ok" : "not_found";
  const design = await designFor(designId);
  return design && design.projectId === projectId ? "ok" : "not_found";
}

export async function reviewGate(projectId: string, reviewId: string): Promise<Gate> {
  if (isDevFixture(projectId)) return ["r-dev", "r-open"].includes(reviewId) ? "ok" : "not_found";
  const found = await reviewFor(reviewId);
  return found && found.review.projectId === projectId ? "ok" : "not_found";
}
