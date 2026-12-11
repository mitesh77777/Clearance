import { auth } from "@/server/identity/auth";

const getEndpoints = new Set(["verify-email", "get-session"]);
const postEndpoints = new Set([
  "sign-up/email",
  "sign-in/email",
  "sign-out",
  "request-password-reset",
  "reset-password",
]);

function handle(request: Request, endpoints: Set<string>) {
  const endpoint = new URL(request.url).pathname.slice("/api/auth/".length);
  const resetRedirect =
    request.method === "GET" && /^reset-password\/[^/]+$/.test(endpoint);
  if (!endpoints.has(endpoint) && !resetRedirect) {
    return new Response(null, { status: 404 });
  }
  return auth().handler(request);
}

export const GET = (request: Request) => handle(request, getEndpoints);
export const POST = (request: Request) => handle(request, postEndpoints);
