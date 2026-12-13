"use client";
import { useMessages } from "next-intl";
import { useMemo } from "react";
import { partNamesFor, type PartNameDictionary } from "./part-name";

/** `garment`: the design shown is a created garment (its state has a spec), so its parts take the builder's names. */
export function usePartNames(garment = false): PartNameDictionary {
  const messages = useMessages();
  return useMemo(() => partNamesFor(messages, garment), [messages, garment]);
}
