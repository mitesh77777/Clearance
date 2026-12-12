import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { db } from "@/server/db/client";
import { auth } from "@/server/identity/auth";
import {
  demoIpHash,
  demoPersonaPassword,
  demoRequestAllowed,
  demoVisitor,
  demoVisitorCookieHeader,
  localDemoWorkspace,
  publicDemoOrigin,
  publicDemoPersonas,
} from "@/server/identity/local-demo";

const privateHeaders = {
  "Cache-Control": "no-store",
  "X-Robots-Tag": "noindex",
};
const ask = "/workspaces/" + localDemoWorkspace + "/ask";

// Demo-only persona switching. It exists only in the isolated public demo
// deployment, accepts only the seeded synthetic personas, and replaces the
// session so the previous answer and conversation token cannot carry over.
export async function POST(request: Request) {
  const origin = publicDemoOrigin();
  if (!origin || request.headers.get("host") !== origin.host)
    return new Response(null, { status: 404, headers: privateHeaders });
  if (!demoRequestAllowed(request, origin))
    return new Response(null, { status: 403, headers: privateHeaders });

  function redirect(location: string, cookies: string[] = []) {
    const headers = new Headers({ ...privateHeaders, Location: location });
    for (const cookie of cookies) headers.append("Set-Cookie", cookie);
    return new Response(null, { status: 303, headers });
  }

  try {
    const [allowed] = await db().execute<{ allowed: boolean }>(sql`
      select clearance.demo_entry(${demoIpHash(request)}) as allowed
    `);
    if (!allowed?.allowed) return redirect("/?demo=limited#demo");

    const form = await request.formData();
    const persona = publicDemoPersonas.find(
      ({ id }) => id === String(form.get("persona") ?? ""),
    );
    if (!persona) return redirect("/?demo=unavailable#demo");
    const password = demoPersonaPassword(persona.id);
    if (!password) return redirect("/?demo=unavailable#demo");

    const visitor = demoVisitor(request) ?? randomUUID();
    const visitorCookie = demoVisitorCookieHeader(visitor, origin);

    const signOut = await auth().handler(
      new Request(new URL("/api/auth/sign-out", origin), {
        method: "POST",
        headers: {
          Origin: origin.origin,
          Cookie: request.headers.get("cookie") ?? "",
        },
      }),
    );
    const signIn = await auth().handler(
      new Request(new URL("/api/auth/sign-in/email", origin), {
        method: "POST",
        headers: {
          Origin: origin.origin,
          "Content-Type": "application/json",
          "X-Forwarded-For": "127.0.0.1",
        },
        body: JSON.stringify({ email: persona.email, password }),
      }),
    );
    if (signIn.status === 429) return redirect("/?demo=limited#demo");
    if (!signIn.ok) return redirect("/?demo=unavailable#demo");
    return redirect(ask, [
      ...signOut.headers.getSetCookie(),
      ...signIn.headers.getSetCookie(),
      visitorCookie,
    ]);
  } catch {
    return redirect("/?demo=unavailable#demo");
  }
}
