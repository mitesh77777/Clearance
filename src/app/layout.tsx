import type { Metadata } from "next";
import type { ReactNode } from "react";
import "@fontsource-variable/source-sans-3/wght.css";
import "@fontsource/spectral/latin-400.css";
import "@fontsource/spectral/latin-500.css";
import "@fontsource/spectral/latin-600.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "Clearance",
  description: "A knowledge desk for company policies and procedures.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
