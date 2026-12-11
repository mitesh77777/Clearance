import { AuthForm } from "@/components/identity/auth-form";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;
  return (
    <AuthForm
      mode="reset"
      token={
        typeof token === "string" && token.length <= 256 ? token : undefined
      }
    />
  );
}
