import { headers } from "next/headers";
import { AuthForm } from "@/components/identity/auth-form";
import { DemoEntry } from "@/components/identity/demo-entry";
import { localDemoOrigin } from "@/server/identity/local-demo";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ verified?: string; error?: string; reset?: string }>;
}) {
  const [query, request] = await Promise.all([searchParams, headers()]);
  const demoEnabled = request.get("host") === localDemoOrigin()?.host;
  return (
    <>
      {query.reset === "1" && (
        <p className="notice" role="status">
          Password updated. Sign in with your new password.
        </p>
      )}
      <AuthForm
        mode="sign-in"
        verified={query.verified === "1"}
        error={Boolean(query.error)}
      />
      {demoEnabled && (
        <DemoEntry className="quiet-link inline-flex min-h-11 items-center gap-2" />
      )}
    </>
  );
}
