/**
 * Identity's graded campaign photography (public/images/images.json → campaign). Atmosphere only: these photographs
 * never stand in for a piece, project or person (identity's honesty rule); their credits live on /credits.
 */
import manifest from "../../../public/images/images.json";

export interface CampaignPhoto {
  src: string;
  width: number;
  height: number;
  blurDataURL?: string;
}

type Entry = { src: string; width: number; height: number; blurDataURL?: string };
const campaign = (manifest as { campaign?: { images?: Record<string, Entry>; cutouts?: Record<string, Entry> } }).campaign;

const pick = (e: Entry | undefined): CampaignPhoto | null =>
  e ? { src: e.src, width: e.width, height: e.height, ...(e.blurDataURL ? { blurDataURL: e.blurDataURL } : {}) } : null;

export const campaignPhoto = (key: string): CampaignPhoto | null => pick(campaign?.images?.[key]);
export const campaignCutout = (key: string): CampaignPhoto | null => pick(campaign?.cutouts?.[key]);
