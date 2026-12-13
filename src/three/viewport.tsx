"use client";
import type { AtelierViewportProps } from "@/contracts/viewport";
import { Stage } from "./stage";
export function AtelierViewport(props: AtelierViewportProps) { return <Stage {...props}/>; }
export default AtelierViewport;
