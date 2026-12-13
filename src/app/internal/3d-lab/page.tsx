import { notFound } from "next/navigation";
import { LabEntry } from "./entry";
export default function LabPage() {
  if(process.env.NODE_ENV === "production" && process.env.ATELIER_INTERNAL_ROUTES !== "1") notFound();
  return <LabEntry/>;
}
