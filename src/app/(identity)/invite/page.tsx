import { headers } from "next/headers";
import { Invite } from "@/components/identity/invite";
import { verifiedActor } from "@/server/identity/auth";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [actor, query] = await Promise.all([
    verifiedActor(await headers()),
    searchParams,
  ]);
  return (
    <Invite
      email={actor?.email}
      verified={query.verified === "1"}
      error={typeof query.error === "string"}
    />
  );
}
