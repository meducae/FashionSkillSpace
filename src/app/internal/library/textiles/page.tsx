// Identity's Workroom proof uses local GLBs generated from the coat and chapan presets.
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { notFound } from "next/navigation";
import { NodeIO } from "@gltf-transform/core";
import { z } from "zod";
import { libraryCatalogSchema } from "@/contracts/asset";
import { createInitialState, makePartId } from "@/lib/design-state";
import { Workroom } from "./workroom";

const query = z.object({ garment: z.enum(["chapan", "coat"]), fabric: z.string().regex(/^[a-z0-9-]+$/) });

export default async function TextileProof({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (process.env.NODE_ENV === "production") notFound();
  const input = query.safeParse(await searchParams);
  if (!input.success) notFound();
  const { garment, fabric } = input.data;
  const catalog = libraryCatalogSchema.parse(JSON.parse(await readFile("public/library/catalog.json", "utf8")));
  if (!catalog.materials.some(m => m.id === fabric)) notFound();
  const bytes = await readFile(`assets-lab/textiles-workroom/${garment}.glb`);
  const state = createInitialState({ assetId: garment, blobHash: createHash("sha256").update(bytes).digest("hex") });
  const glb = await new NodeIO().readBinary(bytes);
  const cloth = new Set(["body", "sleeves", "yoke", "side-panels", "sleeve-stripes", "lapels", "pockets", "lining"]);
  for (const [index, material] of glb.getRoot().listMaterials().entries()) {
    if (cloth.has(material.getName())) state.parts[makePartId(index, material.getName())] = { material: fabric };
  }
  if (!Object.keys(state.parts).length) throw new Error("Proof garment has no fabric regions");
  return <Workroom state={state} glbUrl={"data:model/gltf-binary;base64," + bytes.toString("base64")} />;
}
