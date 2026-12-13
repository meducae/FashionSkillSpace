"use client";
import type { AtelierViewportProps, ViewportApi } from "@/contracts/viewport";
import { Stage } from "./stage";
export interface FittedViewportApi extends ViewportApi { readonly hasFittedMannequin: boolean }
type ViewportProps = Omit<AtelierViewportProps, "onReady"> & { onReady?: (api: FittedViewportApi) => void };
export function AtelierViewport({onReady,...props}: ViewportProps) { return <Stage {...props} onReady={api=>onReady?.(api as FittedViewportApi)}/>; }
export default AtelierViewport;
