"use client";
import dynamic from "next/dynamic";

const Plate = dynamic(() => import("./plate"), { ssr: false });
export function PlateEntry() { return <Plate />; }
