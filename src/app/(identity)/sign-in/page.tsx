import { AuthForm } from "@/components/identity/auth-form";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ verified?: string; error?: string; reset?: string }>;
}) {
  const query = await searchParams;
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
    </>
  );
}
