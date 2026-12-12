"use client";

import { createAuthClient } from "better-auth/react";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";

const client = createAuthClient();

type Mode = "sign-in" | "sign-up" | "recover" | "reset";
type Notice = { text: string; error?: boolean };
const labels: Record<Mode, { title: string; intro: string; button: string }> = {
  "sign-in": {
    title: "Sign in",
    intro: "Open your Clearance workspace.",
    button: "Sign in",
  },
  "sign-up": {
    title: "Create your account",
    intro: "Use the email address that received your invitation.",
    button: "Create account",
  },
  recover: {
    title: "Reset your password",
    intro: "Enter the email address you use with Clearance.",
    button: "Send reset link",
  },
  reset: {
    title: "Choose a new password",
    intro: "Use at least 12 characters for your new password.",
    button: "Save password",
  },
};

export function AuthForm({
  mode,
  token,
  invitation,
  verified,
  error,
}: {
  mode: Mode;
  token?: string;
  invitation?: string;
  verified?: boolean;
  error?: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [done, setDone] = useState(false);
  const invite = Boolean(invitation);
  const signIn = mode === "sign-in";
  const signUp = mode === "sign-up";
  const reset = mode === "reset";
  const invalidReset = reset && !token;
  const { title, intro, button } = labels[mode];

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || done) return;
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email") ?? "").trim();
    const password = String(form.get("password") ?? "");
    const passwordInput = event.currentTarget.elements.namedItem("password");
    if (passwordInput instanceof HTMLInputElement) passwordInput.value = "";
    setBusy(true);
    setNotice(null);
    try {
      if (signIn) {
        const { error } = await client.signIn.email({
          email,
          password,
          callbackURL: invite ? "/invite?verified=1" : "/sign-in?verified=1",
        });
        if (error) {
          setNotice({
            text:
              error.code === "EMAIL_NOT_VERIFIED"
                ? "Verify your email first. Check your inbox for a new verification link."
                : error.status === 429
                  ? "Too many sign-in attempts. Wait a moment and try again."
                  : "We couldn’t sign you in. Check your email and password.",
            error: true,
          });
          return;
        }
        window.location.assign(invite ? "/invite" : "/workspaces");
      } else if (signUp) {
        const { error } = await client.signUp.email({
          name: String(form.get("name") ?? "").trim(),
          email,
          password,
          callbackURL: invite ? "/invite?verified=1" : "/sign-in?verified=1",
          fetchOptions: invitation
            ? { headers: { "x-clearance-invitation": invitation } }
            : undefined,
        });
        if (error) {
          setNotice({
            text:
              error.status === 403
                ? "An active invitation for this email address is required."
                : "We couldn’t create the account. Check the details and try again.",
            error: true,
          });
          return;
        }
        setNotice({
          text: "Check your inbox for a verification link. If you already have an account, sign in instead.",
        });
        setDone(true);
      } else if (reset) {
        const { error } = await client.resetPassword({
          newPassword: password,
          token,
        });
        if (error) {
          setNotice({
            text: "We couldn’t reset the password. Request a new link if this one expired or was used.",
            error: true,
          });
          return;
        }
        window.location.assign(
          new URL("/sign-in?reset=1", window.location.origin),
        );
      } else {
        await client.requestPasswordReset({
          email,
          redirectTo: "/reset-password",
          fetchOptions: { throw: true },
        });
        setNotice({
          text: "If this email has a Clearance account, a password reset link is on its way.",
        });
        setDone(true);
      }
    } catch {
      setNotice({
        text: "We couldn’t complete that request. Try again in a moment.",
        error: true,
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <h1>{title}</h1>
      <p className="intro">
        {invalidReset ? "This reset link is missing or has expired." : intro}
      </p>
      {verified && (
        <p className="notice" role="status">
          Email verified. You can sign in now.
        </p>
      )}
      {error && !reset && (
        <p className="notice error" role="alert">
          This verification link couldn’t be used. Sign in to request a fresh
          link.
        </p>
      )}
      {!invalidReset && (
        <form className="fields" onSubmit={submit}>
          {signUp && (
            <label>
              Full name
              <input name="name" autoComplete="name" maxLength={80} required />
            </label>
          )}
          {!reset && (
            <label>
              Email address
              <input
                name="email"
                type="email"
                autoComplete="email"
                maxLength={254}
                required
              />
            </label>
          )}
          {(signIn || signUp || reset) && (
            <div className="password-field">
              <label>
                {reset ? "New password" : "Password"}
                <input
                  name="password"
                  type="password"
                  autoComplete={signIn ? "current-password" : "new-password"}
                  minLength={signIn ? undefined : 12}
                  maxLength={128}
                  required
                  aria-describedby={signUp ? "password-rule" : undefined}
                />
              </label>
              {signUp && (
                <span id="password-rule" className="hint">
                  Use at least 12 characters.
                </span>
              )}
            </div>
          )}
          <Button
            className="primary-wide"
            type="submit"
            aria-disabled={busy || done}
            onClick={(event) => {
              if (busy || done) event.preventDefault();
            }}
          >
            {busy ? "One moment…" : button}
          </Button>
        </form>
      )}
      <div aria-live="polite" aria-atomic="true">
        {notice && (
          <p className={`notice${notice.error ? " error" : ""}`}>
            {notice.text}
          </p>
        )}
      </div>
      {!invite && (
        <div className="identity-links identity-account-links">
          {signIn ? (
            <>
              <Link href="/forgot-password">Forgot password?</Link>
              <Link href="/sign-up">Create an account</Link>
            </>
          ) : (
            <Link href="/sign-in">Back to sign in</Link>
          )}
          {invalidReset && (
            <Link href="/forgot-password">Request a new link</Link>
          )}
        </div>
      )}
    </>
  );
}

export function SignOut({
  returnTo = "/",
  label = "Sign out",
}: {
  returnTo?: "/" | "/invite";
  label?: string;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  return (
    <div className="sign-out">
      <button
        type="button"
        className="link-button"
        aria-disabled={busy}
        onClick={async () => {
          if (busy) return;
          setBusy(true);
          setError(false);
          try {
            await client.signOut({ fetchOptions: { throw: true } });
            window.location.assign(returnTo);
          } catch {
            setError(true);
            setBusy(false);
          }
        }}
      >
        {busy ? "Signing out…" : label}
      </button>
      {error && (
        <p className="notice error" role="alert">
          Sign-out failed. Try again.
        </p>
      )}
    </div>
  );
}
