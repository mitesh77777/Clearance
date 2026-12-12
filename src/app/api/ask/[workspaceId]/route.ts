import { sql } from "drizzle-orm";
import { z } from "zod";
import { askInput, sourceRef, type AskEvent } from "@/ask-contract";
import { ask, inspectSource } from "@/server/ask/answer";
import { db } from "@/server/db/client";
import { verifiedActor } from "@/server/identity/auth";
import {
  demoPersonaForEmail,
  demoVisitor,
  publicDemoOrigin,
} from "@/server/identity/local-demo";
import { WorkspaceError } from "@/server/identity/workspaces";
import { appOrigin } from "@/server/identity/mail";

const responseHeaders = { "cache-control": "private, no-store" };
const missing = () =>
  new Response(null, { status: 404, headers: responseHeaders });

async function boundedJson(request: Request) {
  const reader = request.body?.getReader();
  if (!reader) return null;
  const decoder = new TextDecoder();
  let size = 0;
  let content = "";
  try {
    while (true) {
      const part = await reader.read();
      if (part.done) return JSON.parse(content + decoder.decode());
      size += part.value.length;
      if (size > 32_768) return null;
      content += decoder.decode(part.value, { stream: true });
    }
  } catch {
    return null;
  } finally {
    await reader.cancel().catch(() => {});
  }
}

type Context = { params: Promise<{ workspaceId: string }> };

export async function POST(request: Request, { params }: Context) {
  const { workspaceId } = await params;
  if (!z.uuid().safeParse(workspaceId).success) return missing();
  if (request.headers.get("origin") !== appOrigin())
    return new Response(null, { status: 403, headers: responseHeaders });
  const input = askInput.safeParse(await boundedJson(request));
  if (!input.success)
    return new Response(null, { status: 400, headers: responseHeaders });

  // The public demo binds every answer to a signed visitor key and a seeded
  // persona. The visitor key bounds request volume; the database reservation
  // bounds provider spend. Neither is trusted from the client.
  let demo: { visitor: string; persona: string } | undefined;
  if (publicDemoOrigin()) {
    const visitor = demoVisitor(request);
    if (!visitor)
      return new Response(null, { status: 403, headers: responseHeaders });
    const actor = await verifiedActor(request.headers);
    if (!actor)
      return new Response(null, { status: 403, headers: responseHeaders });
    const [allowed] = await db().execute<{ allowed: boolean }>(sql`
      select clearance.demo_request(${visitor}) as allowed
    `);
    if (!allowed?.allowed)
      return new Response(null, {
        status: 429,
        headers: { ...responseHeaders, "retry-after": "60" },
      });
    demo = {
      visitor,
      persona: demoPersonaForEmail(actor.email) ?? "visitor",
    };
  }

  const abort = new AbortController();
  const signal = AbortSignal.any([abort.signal, request.signal]);
  const encoder = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: AskEvent) => {
        if (!signal.aborted)
          controller.enqueue(encoder.encode(JSON.stringify(event) + "\n"));
      };
      try {
        const result = await ask(
          request.headers,
          workspaceId,
          input.data,
          signal,
          send,
          demo,
        );
        send({ type: "result", result });
      } catch {
        send({ type: "error" });
      } finally {
        if (!abort.signal.aborted) controller.close();
      }
    },
    cancel() {
      abort.abort();
    },
  });
  return new Response(body, {
    headers: {
      ...responseHeaders,
      "content-type": "application/x-ndjson; charset=utf-8",
      "x-accel-buffering": "no",
    },
  });
}

export async function GET(request: Request, { params }: Context) {
  const { workspaceId } = await params;
  const query = new URL(request.url).searchParams;
  const ref = sourceRef.safeParse({
    document: query.get("document"),
    version: query.get("version"),
    paragraph: query.get("paragraph"),
  });
  if (!ref.success || !z.uuid().safeParse(workspaceId).success)
    return missing();
  try {
    const source = await inspectSource(request.headers, workspaceId, ref.data);
    return source
      ? Response.json(source, { headers: responseHeaders })
      : missing();
  } catch (error) {
    if (error instanceof WorkspaceError) return missing();
    return new Response(null, { status: 503, headers: responseHeaders });
  }
}
