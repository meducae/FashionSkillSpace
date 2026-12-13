"use client";
import dynamic from "next/dynamic";

const Harness = dynamic(() => import("./harness"), { ssr: false });
export function GarmentEntry() { return <Harness />; }
