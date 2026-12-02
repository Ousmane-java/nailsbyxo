"use client";

import { useRouter } from "next/navigation";
import type { ReactNode } from "react";

/** Ligne de tableau entièrement cliquable. */
export default function RowLink({ href, children }: { href: string; children: ReactNode }) {
  const router = useRouter();
  return (
    <tr
      onClick={() => router.push(href)}
      onKeyDown={(e) => e.key === "Enter" && router.push(href)}
      tabIndex={0}
      className="cursor-pointer transition-colors hover:bg-cream focus:bg-cream focus:outline-none"
    >
      {children}
    </tr>
  );
}
