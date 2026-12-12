"use client";

import type { ComponentProps } from "react";
import { DemoPersona } from "@/components/identity/demo-persona";
import { Icon } from "@/components/ui/icon";
import Link from "next/link";
import { usePathname } from "next/navigation";

export function WorkspaceNavigation({
  href,
  admin,
  documents,
  gaps,
  demo,
  onNavigate,
}: {
  href: string;
  admin: boolean;
  documents: boolean;
  gaps: boolean;
  demo?: {
    persona: string;
    personas: { id: string; name: string }[];
    scope: string;
  };
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  function navLink(
    path: string,
    label: string,
    icon: ComponentProps<typeof Icon>["name"],
  ) {
    const active =
      pathname === path || (path !== href && pathname.startsWith(path + "/"));
    return (
      <Link
        key={path}
        href={path}
        prefetch={false}
        onNavigate={onNavigate}
        aria-current={active ? "page" : undefined}
      >
        <Icon name={icon} />
        {label}
      </Link>
    );
  }
  return (
    <nav className="workspace-nav" aria-label="Workspace">
      <div className="nav-group">
        {navLink(href + "/ask", "Ask", "chat")}
        {navLink(href + "/library", "Library", "layers")}
        {!demo &&
          documents &&
          navLink(href + "/documents", "Documents", "file")}
        {!demo && gaps && navLink(href + "/gaps", "Gaps", "checklist")}
        {!demo && navLink(href, "Overview", "building")}
      </div>
      {demo && demo.personas.length > 0 && (
        <DemoPersona
          persona={demo.persona}
          personas={demo.personas}
          scope={demo.scope}
        />
      )}
      {!demo && admin && (
        <div className="nav-group">
          <span className="nav-label">Administration</span>
          {navLink(href + "/people", "People", "people")}
          {navLink(href + "/teams", "Teams", "person")}
          {navLink(href + "/activity", "Activity", "checklist")}
          {navLink(href + "/settings", "Settings", "settings")}
        </div>
      )}
    </nav>
  );
}
