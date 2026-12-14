import { notFound } from "next/navigation";
import { FilmEntry } from "./entry";

/** Dev-only: the ATELIER 3D launch film's frame-exact composition (atelier-film, D-film-1). */
export default function FilmPage() {
  if (process.env.NODE_ENV === "production" && process.env.ATELIER_INTERNAL_ROUTES !== "1") notFound();
  return <FilmEntry />;
}
