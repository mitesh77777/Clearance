import type { ReactNode } from "react";
import { IdentityLayout } from "@/components/identity/layout";

export default function Layout({ children }: { children: ReactNode }) {
  return <IdentityLayout>{children}</IdentityLayout>;
}
