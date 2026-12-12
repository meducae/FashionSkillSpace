import type { ReactNode } from "react";
import { PublicShell } from "@/features/shell/public-shell";

/** Header and colophon persist across this segment; loading.tsx skeletons render inside. */
export default function Layout({ children }: { children: ReactNode }) {
  return <PublicShell>{children}</PublicShell>;
}
