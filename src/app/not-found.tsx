import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="unavailable">
      <h1>Page unavailable</h1>
      <p className="intro">
        This page may have moved or your access may have changed.
      </p>
      <Button asChild>
        <Link href="/">Return to Clearance</Link>
      </Button>
    </main>
  );
}
