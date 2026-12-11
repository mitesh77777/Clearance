"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ActionForm } from "./action-form";
import { acceptInvitationAction } from "./actions";
import { AuthForm, SignOut } from "./auth-form";

const storageKey = "clearance.pendingInvite";

export function Invite({
  email,
  verified,
  error,
}: {
  email?: string;
  verified: boolean;
  error: boolean;
}) {
  const [token, setToken] = useState<string | null>();
  const [signUp, setSignUp] = useState(false);
  useEffect(() => {
    const fragment = window.location.hash.slice(1);
    const uuid =
      /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
    let value = fragment || null;
    try {
      if (fragment) {
        if (uuid.test(fragment)) sessionStorage.setItem(storageKey, fragment);
        else sessionStorage.removeItem(storageKey);
      } else {
        value = sessionStorage.getItem(storageKey);
      }
    } catch {
      // An invitation opened in this tab still works when browser storage is blocked.
    }
    if (fragment)
      history.replaceState(null, "", location.pathname + location.search);
    const resolved = value && uuid.test(value) ? value : null;
    const frame = requestAnimationFrame(() => setToken(resolved));
    return () => cancelAnimationFrame(frame);
  }, []);

  if (!token)
    return (
      <>
        <h1>Workspace invitation</h1>
        <p className="intro">
          {token === null
            ? "Open the original invitation from your email to continue."
            : "Opening your invitation…"}
        </p>
        {token === null && (
          <Link href="/workspaces">Go to your workspaces</Link>
        )}
      </>
    );
  if (email)
    return (
      <>
        <h1>Join your workspace</h1>
        <p className="intro">
          You’re signed in as <strong>{email}</strong>. Use the email address
          that received the invitation.
        </p>
        <ActionForm action={acceptInvitationAction} label="Join workspace">
          <input type="hidden" name="token" value={token} />
        </ActionForm>
        <div className="identity-links">
          <SignOut returnTo="/invite" />
          <Link href="/workspaces">Go to your workspaces</Link>
        </div>
      </>
    );
  return (
    <>
      <AuthForm
        key={signUp ? "sign-up" : "sign-in"}
        mode={signUp ? "sign-up" : "sign-in"}
        invitation={token}
        verified={verified}
        error={error}
      />
      <div className="identity-links">
        <button
          className="link-button"
          type="button"
          onClick={() => setSignUp(!signUp)}
        >
          {signUp ? "I already have an account" : "Create an account"}
        </button>
        <Link href="/forgot-password">Forgot password?</Link>
      </div>
    </>
  );
}
