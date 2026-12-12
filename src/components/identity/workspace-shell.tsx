"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { type ReactNode, useRef } from "react";
import { Wordmark } from "@/components/brand";
import { SignOut } from "@/components/identity/auth-form";
import { WorkspaceNavigation } from "@/components/identity/workspace-nav";
import { Icon } from "@/components/ui/icon";

export function WorkspaceShell({
  workspace,
  choices,
  account,
  documents,
  gaps,
  demo,
  children,
}: {
  workspace: { id: string; name: string; role: string };
  choices: { id: string; name: string }[];
  account: string;
  documents: boolean;
  gaps: boolean;
  demo?: { persona: string; personas: { id: string; name: string }[] };
  children: ReactNode;
}) {
  const base = "/workspaces/" + workspace.id;
  const pathname = usePathname();
  const onAsk = pathname === base + "/ask";
  const admin = workspace.role !== "member" && !demo;
  const navigation = useRef<HTMLDialogElement>(null);
  const switcher = useRef<HTMLDialogElement>(null);
  const initials = account
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => Array.from(part)[0])
    .join("")
    .toUpperCase();

  return (
    <div className="workspace-frame">
      <a className="skip-link" href="#workspace-main">
        Skip to content
      </a>
      <header className="workspace-header">
        <div className="workspace-header-inner">
          <button
            className="workspace-menu workspace-icon-button"
            type="button"
            aria-label="Open workspace navigation"
            aria-haspopup="dialog"
            onClick={() => navigation.current?.showModal()}
          >
            <Icon name="menu" />
          </button>
          <Wordmark />
          <button
            className="workspace-switch"
            type="button"
            aria-label={"Switch workspace, current workspace " + workspace.name}
            aria-haspopup="dialog"
            onClick={() => switcher.current?.showModal()}
          >
            <Icon name="building" />
            <span>{workspace.name}</span>
            <Icon name="down" />
          </button>
          {demo && <span className="demo-badge">Fictional demo</span>}
          <form
            className="workspace-search"
            action={base + "/library"}
            role="search"
            aria-label="Workspace Library"
          >
            <Icon name="search" />
            <input
              type="search"
              name="q"
              maxLength={160}
              aria-label="Search published policies"
              placeholder="Search published policies…"
            />
          </form>
          <details className="workspace-account">
            <summary aria-label={"Account menu for " + account}>
              <span className="workspace-avatar" aria-hidden="true">
                {initials}
              </span>
              <span className="workspace-account-name">{account}</span>
              <Icon name="down" />
            </summary>
            <div className="workspace-account-menu">
              <SignOut label={demo ? "Exit demo" : "Sign out"} />
            </div>
          </details>
        </div>
      </header>
      <div className="workspace-body">
        <aside className="workspace-sidebar">
          <WorkspaceNavigation
            href={base}
            admin={admin}
            documents={documents}
            gaps={gaps}
            demo={demo ? { ...demo, scope: "sidebar" } : undefined}
          />
          <div className="workspace-access">
            <span>
              <Icon name="lock" />
            </span>
            <h2>Permission-aware answers</h2>
            <p>Answers use guidance available to you.</p>
          </div>
        </aside>
        <main className="workspace-content" id="workspace-main" tabIndex={-1}>
          {children}
        </main>
      </div>
      <dialog
        ref={navigation}
        className="workspace-dialog workspace-drawer"
        aria-labelledby="workspace-menu-title"
      >
        <div className="workspace-dialog-heading">
          <h2 id="workspace-menu-title">{workspace.name}</h2>
          <button
            className="workspace-icon-button"
            type="button"
            aria-label="Close workspace navigation"
            onClick={() => navigation.current?.close()}
          >
            <Icon name="close" />
          </button>
        </div>
        <WorkspaceNavigation
          href={base}
          admin={admin}
          documents={documents}
          gaps={gaps}
          demo={demo ? { ...demo, scope: "drawer" } : undefined}
          onNavigate={() => navigation.current?.close()}
        />
      </dialog>
      <dialog
        ref={switcher}
        className="workspace-dialog"
        aria-labelledby="workspace-switch-title"
      >
        <div className="workspace-dialog-heading">
          <h2 id="workspace-switch-title">Your workspaces</h2>
          <button
            className="workspace-icon-button"
            type="button"
            aria-label="Close workspace switcher"
            onClick={() => switcher.current?.close()}
          >
            <Icon name="close" />
          </button>
        </div>
        <ul className="workspace-list">
          {choices.map(({ id, name }) => (
            <li key={id}>
              {id === workspace.id ? (
                <span className="workspace-current-choice">
                  <Icon name="check" /> {name} <small>Current</small>
                </span>
              ) : (
                <Link
                  href={"/workspaces/" + id + (onAsk ? "/ask" : "")}
                  prefetch={false}
                  onNavigate={() => switcher.current?.close()}
                >
                  {name}
                  <Icon name="chevron" />
                </Link>
              )}
            </li>
          ))}
        </ul>
        {!demo && (
          <Link
            className="quiet-link"
            href="/workspaces"
            prefetch={false}
            onNavigate={() => switcher.current?.close()}
          >
            Manage workspaces
          </Link>
        )}
      </dialog>
    </div>
  );
}
