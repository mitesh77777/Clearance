import { library } from "@/server/documents/documents";
import { auth, verifiedActor } from "@/server/identity/auth";
import {
  demoRequestAllowed,
  localDemoEmail,
  localDemoOrigin,
  localDemoPassword,
  localDemoWorkspace,
} from "@/server/identity/local-demo";

const privateHeaders = {
  "Cache-Control": "no-store",
  "X-Robots-Tag": "noindex",
};
const ask = "/workspaces/" + localDemoWorkspace + "/ask";

export async function POST(request: Request) {
  const origin = localDemoOrigin();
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
    if (actor?.email === localDemoEmail) return redirect(ask);
    if (actor) return redirect("/?demo=active-session#demo");

    const session = await auth().handler(
      new Request(new URL("/api/auth/sign-in/email", origin), {
        method: "POST",
        headers: {
          Origin: origin.origin,
          "Content-Type": "application/json",
          "X-Forwarded-For": "127.0.0.1",
        },
        body: JSON.stringify({
          email: localDemoEmail,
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
      if (documents.length) return redirect(ask, cookies);
    }
  } catch {
    // Avoid exposing sign-in, workspace or publication details.
  }
  return redirect("/?demo=unavailable#demo");
}
