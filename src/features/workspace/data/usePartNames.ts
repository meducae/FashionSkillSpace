"use client";
import { useMessages } from "next-intl";
import { useMemo } from "react";
import { partNamesFrom, type PartNameDictionary } from "./part-name";

export function usePartNames(): PartNameDictionary {
  const messages = useMessages();
  return useMemo(() => partNamesFrom(messages), [messages]);
}
