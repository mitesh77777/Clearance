import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { library } from "@/server/documents/documents";
import { db } from "@/server/db/client";
import { auth, verifiedActor } from "@/server/identity/auth";
import {
  demoIpHash,
  demoRequestAllowed,
  demoVisitor,
  demoVisitorCookieHeader,
  localDemoEmail,
  localDemoOrigin,
  localDemoPassword,
  localDemoWorkspace,
  publicDemoOrigin,
  publicDemoVisitorEmail,
} from "@/server/identity/local-demo";

const privateHeaders = {
  "Cache-Control": "no-store",
  "X-Robots-Tag": "noindex",
};
const ask = "/workspaces/" + localDemoWorkspace + "/ask";

export async function POST(request: Request) {
  const local = localDemoOrigin();
  const publicDemo = publicDemoOrigin();
  const origin = local ?? publicDemo;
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
    const actor = await verifiedActor(request.headers);
    if (actor) {
      if (publicDemo) {
        // Re-establish the signed visitor key even when the session survives.
        const visitor = demoVisitor(request) ?? randomUUID();
        return redirect(ask, [demoVisitorCookieHeader(visitor, origin)]);
      }
      if (actor.email === localDemoEmail) return redirect(ask);
      return redirect("/?demo=active-session#demo");
    }

    let visitorCookie: string | undefined;
    if (publicDemo) {
      // Bound demo entry attempts per hashed address before creating a session.
      const [allowed] = await db().execute<{ allowed: boolean }>(sql`
        select clearance.demo_entry(${demoIpHash(request)}) as allowed
      `);
      if (!allowed?.allowed) return redirect("/?demo=limited#demo");
      const visitor = demoVisitor(request) ?? randomUUID();
      visitorCookie = demoVisitorCookieHeader(visitor, origin);
    }

    const session = await auth().handler(
      new Request(new URL("/api/auth/sign-in/email", origin), {
        method: "POST",
        headers: {
          Origin: origin.origin,
          "Content-Type": "application/json",
          "X-Forwarded-For": "127.0.0.1",
        },
        body: JSON.stringify({
          email: publicDemo ? publicDemoVisitorEmail : localDemoEmail,
          password: localDemoPassword,
        }),
      }),
    );
    if (session.status === 429) return redirect("/?demo=limited#demo");
    if (session.ok) {
      const cookies = session.headers.getSetCookie();
      const headers = new Headers({
        Cookie: cookies.map((cookie) => cookie.split(";")[0]).join("; "),
      });
      const { documents } = await library(
        headers,
        localDemoWorkspace,
        "",
        undefined,
      );
      if (documents.length)
        return redirect(
          ask,
          visitorCookie ? [...cookies, visitorCookie] : cookies,
        );
    }
  } catch {
    // Avoid exposing sign-in, workspace or publication details.
  }
  return redirect("/?demo=unavailable#demo");
}
