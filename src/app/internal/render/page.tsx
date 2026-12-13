import { notFound } from "next/navigation";
import { LabEntry } from "../3d-lab/entry";
export default function RenderPage() {
  if(process.env.NODE_ENV === "production" && process.env.ATELIER_INTERNAL_ROUTES !== "1") notFound();
  return <LabEntry renderOnly/>;
}
