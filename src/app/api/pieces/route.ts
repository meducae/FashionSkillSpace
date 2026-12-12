/** GET /api/pieces?category=&brandId=&userId=&limit= → PublicPieceDTO[] (approved public work + published Folio pieces) */
import { z } from "zod";
import { idSchema } from "@/contracts/api";
import { getContext } from "@/server/context";
import { json, parseQuery, route } from "@/server/http";
import { readPublicPieces } from "@/server/read/skills";

const query = z.object({
  category: z.string().trim().max(40).optional(),
  brandId: idSchema.optional(),
  userId: idSchema.optional(),
  limit: z.coerce.number().int().min(1).max(200).optional(),
});

export const GET = route(async (req: Request) => json(readPublicPieces(getContext(), parseQuery(req, query))));
