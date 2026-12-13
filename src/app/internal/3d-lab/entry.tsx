"use client";
import dynamic from "next/dynamic";
const Lab=dynamic(()=>import("./lab"),{ssr:false});
export function LabEntry({renderOnly=false}:{renderOnly?:boolean}) { return <Lab renderOnly={renderOnly}/>; }
