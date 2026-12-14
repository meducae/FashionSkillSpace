"use client";
import dynamic from "next/dynamic";

const Film = dynamic(() => import("./film"), { ssr: false });
export function FilmEntry() { return <Film />; }
