import { notFound } from "next/navigation";
import { PlateEntry } from "./entry";

/** Dev-only: renders a saved design state in the REAL engine at exact camera poses, for the launch film (D-film-1). */
export default function FilmPlatePage() {
  if (process.env.NODE_ENV === "production" && process.env.ATELIER_INTERNAL_ROUTES !== "1") notFound();
  return <PlateEntry />;
}
