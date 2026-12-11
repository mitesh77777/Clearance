import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <>
      <h1 className="mb-6 font-reading text-4xl">Page unavailable</h1>
      <Button asChild>
        <Link href="/">Return to Clearance</Link>
      </Button>
    </>
  );
}
