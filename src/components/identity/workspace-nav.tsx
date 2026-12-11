"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function WorkspaceNavigation({
  href,
  admin,
}: {
  href: string;
  admin: boolean;
}) {
  const pathname = usePathname();
  function navLink(path: string, label: string) {
    const active =
      pathname === path ||
      (path !== href && pathname.startsWith(path + "/")) ||
      (label === "Library" && pathname.startsWith(href + "/documents"));
    return (
      <Link
        key={path}
        href={path}
        prefetch={false}
        aria-current={active ? "page" : undefined}
      >
        {label}
      </Link>
    );
  }
  return (
    <nav className="workspace-nav" aria-label="Workspace">
      <div className="nav-group">
        {navLink(href + "/ask", "Ask")}
        {navLink(href + "/library", "Library")}
        {navLink(href, "Overview")}
      </div>
      {admin && (
        <div className="nav-group">
          <span className="nav-label">Administration</span>
          {navLink(href + "/people", "People")}
          {navLink(href + "/teams", "Teams")}
          {navLink(href + "/activity", "Activity")}
        </div>
      )}
    </nav>
  );
}
