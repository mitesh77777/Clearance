import {
  appOrigin,
  localMailKey,
  readLocalMailbox,
} from "@/server/identity/mail";

export const dynamic = "force-dynamic";

const privateHeaders = {
  "Cache-Control": "no-store",
  "X-Robots-Tag": "noindex",
  "X-Content-Type-Options": "nosniff",
};

export function GET(request: Request) {
  const key = localMailKey();
  if (!key || request.headers.get("host") !== new URL(appOrigin()).host) {
    return new Response(null, { status: 404, headers: privateHeaders });
  }
  const authorization = `Basic ${Buffer.from(`local:${key}`).toString("base64")}`;
  if (request.headers.get("authorization") !== authorization) {
    return new Response("Local mailbox access required", {
      status: 401,
      headers: {
        ...privateHeaders,
        "WWW-Authenticate": 'Basic realm="Clearance local mailbox"',
      },
    });
  }
  if (request.headers.get("accept")?.includes("application/json")) {
    return Response.json(readLocalMailbox(), { headers: privateHeaders });
  }
  return new Response(
    readLocalMailbox()
      .reverse()
      .map(({ to, subject, text }) => `${subject}\nTo ${to}\n${text}\n`)
      .join("\n") || "No local mail has arrived yet.",
    {
      headers: {
        ...privateHeaders,
        "Content-Type": "text/plain; charset=utf-8",
      },
    },
  );
}
