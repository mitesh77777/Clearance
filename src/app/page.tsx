import Link from "next/link";
import { IdentityLayout } from "@/components/identity/layout";
import { Button } from "@/components/ui/button";

export default function Home() {
  return (
    <IdentityLayout>
      <h1>Clearance</h1>
      <p className="intro">
        A knowledge desk for company policies and procedures.
      </p>
      <div className="home-actions">
        <Button asChild>
          <Link href="/workspaces">Open Clearance</Link>
        </Button>
        <Link href="/sign-up">Create an account</Link>
      </div>
    </IdentityLayout>
  );
}
