"use client";
import { useMemo } from "react";
import type { AtelierViewerProps } from "@/contracts/viewport";
import { Stage } from "./stage";
export function AtelierViewer({state,background,...props}:AtelierViewerProps) {
  const display=useMemo(()=>background ? {...state,presentation:{...state.presentation,background}} : state,[background,state]);
  return <Stage {...props} readOnly state={display}/>;
}
export default AtelierViewer;
