import { createMailSink } from "./local-mail";

const runtime = globalThis as typeof globalThis & {
  clearanceMail?: ReturnType<typeof createMailSink>;
};
const mailbox = (runtime.clearanceMail ??= createMailSink());

export function appOrigin() {
  const value = process.env.BETTER_AUTH_URL;
  if (!value || !URL.canParse(value))
    throw new Error("Set BETTER_AUTH_URL to the application origin.");
  const url = new URL(value);
  if (url.origin !== value || (url.protocol !== "https:" && !isLoopback(url))) {
    throw new Error(
      "BETTER_AUTH_URL must be an HTTPS origin or a loopback HTTP origin.",
    );
  }
  return url.origin;
}

function isLoopback(url: URL) {
  return ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
}

export function localMailKey() {
  const key = process.env.CLEARANCE_LOCAL_MAIL_KEY;
  return key && isLoopback(new URL(appOrigin())) ? key : undefined;
}

export async function sendMail(message: Parameters<typeof mailbox.send>[0]) {
  if (!localMailKey()) throw new Error("Local mail is unavailable.");
  mailbox.send(message);
}

export function readLocalMailbox() {
  return mailbox.read();
}
