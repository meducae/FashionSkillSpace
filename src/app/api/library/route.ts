/** GET /api/library?kind=garment|accessory|mannequin → LibraryAssetDTO[] (public library assets with blob hashes) */
import { z } from "zod";
import { ASSET_KINDS } from "@/contracts/asset";
import { getContext } from "@/server/context";
import { json, parseQuery, route } from "@/server/http";
import { readLibraryAssets } from "@/server/read/designs";

const query = z.object({ kind: z.enum(ASSET_KINDS).optional() });

export const GET = route(async (req: Request) => json(readLibraryAssets(getContext(), parseQuery(req, query).kind)));
