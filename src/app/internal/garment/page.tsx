import { notFound } from "next/navigation";
import { GarmentEntry } from "./entry";

/** Dev-only visual harness for the parametric garment engine (src/garment): real engine + flats. */
export default function GarmentHarnessPage() {
  if (process.env.NODE_ENV === "production" && process.env.ATELIER_INTERNAL_ROUTES !== "1") notFound();
  return <GarmentEntry />;
}
