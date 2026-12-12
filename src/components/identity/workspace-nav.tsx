"use client";

import type { ComponentProps } from "react";
import { Icon } from "@/components/ui/icon";
import Link from "next/link";
import { usePathname } from "next/navigation";

export function WorkspaceNavigation({
  href,
  admin,
  documents,
  gaps,
  onNavigate,
}: {
  href: string;
  admin: boolean;
  documents: boolean;
  gaps: boolean;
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
        {documents && navLink(href + "/documents", "Documents", "file")}
        {gaps && navLink(href + "/gaps", "Gaps", "checklist")}
        {navLink(href, "Overview", "building")}
      </div>
      {admin && (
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
