/** GET /api/brands → BrandListItem[] (houses and education partners, with open brief counts) */
import { getContext } from "@/server/context";
import { json, route } from "@/server/http";
import { readBrands } from "@/server/read/briefs";

export const GET = route(async () => json(readBrands(getContext())));
