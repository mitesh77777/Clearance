import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "Clearance",
  description: "A knowledge desk for company policies and procedures.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-paper px-6 py-16 font-sans text-base text-ink sm:py-24">
        <main className="mx-auto max-w-reading">{children}</main>
      </body>
    </html>
  );
}
