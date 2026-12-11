import {
  createCipheriv,
  createDecipheriv,
  createHmac,
  randomBytes,
} from "node:crypto";
import { z } from "zod";
import { sourceRef } from "../../ask-contract";

const history = z.object({
  expires: z.number(),
  turns: z
    .array(
      z.object({
        question: z.string().max(800),
        sources: z.array(sourceRef).max(20),
      }),
    )
    .max(5),
});

export type Turn = z.infer<typeof history>["turns"][number];

function key() {
  const secret = process.env.BETTER_AUTH_SECRET;
  if (!secret || secret.length < 32) throw new Error("Missing session secret");
  return createHmac("sha256", secret)
    .update("clearance-ask-context-v1")
    .digest();
}

export function sealConversation(scope: string, turns: Turn[]) {
  const nonce = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), nonce);
  cipher.setAAD(Buffer.from(scope));
  const ciphertext = Buffer.concat([
    cipher.update(
      JSON.stringify({
        expires: Date.now() + 90 * 60_000,
        turns: turns.slice(-5),
      }),
    ),
    cipher.final(),
  ]);
  return Buffer.concat([nonce, cipher.getAuthTag(), ciphertext]).toString(
    "base64url",
  );
}

export function openConversation(scope: string, token?: string): Turn[] {
  if (!token) return [];
  try {
    const buffer = Buffer.from(token, "base64url");
    const decipher = createDecipheriv(
      "aes-256-gcm",
      key(),
      buffer.subarray(0, 12),
    );
    decipher.setAAD(Buffer.from(scope));
    decipher.setAuthTag(buffer.subarray(12, 28));
    const decoded = Buffer.concat([
      decipher.update(buffer.subarray(28)),
      decipher.final(),
    ]);
    const { turns, expires } = history.parse(JSON.parse(decoded.toString()));
    return Date.now() < expires ? turns : [];
  } catch {
    return [];
  }
}
