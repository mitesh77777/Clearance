"use client";

import Link from "next/link";
import { useRef } from "react";
import { Icon } from "@/components/ui/icon";

export function MarketingMenu({ demo = false }: { demo?: boolean }) {
  const menu = useRef<HTMLDialogElement>(null);
  const close = () => menu.current?.close();

  return (
    <div className="landing-menu">
      <button
        type="button"
        aria-label="Open site navigation"
        aria-haspopup="dialog"
        onClick={() => menu.current?.showModal()}
      >
        <Icon name="menu" />
      </button>
      <dialog
        ref={menu}
        className="workspace-dialog"
        aria-labelledby="landing-menu-title"
      >
        <div className="workspace-dialog-heading">
          <h2 id="landing-menu-title">Explore Clearance</h2>
          <button
            type="button"
            aria-label="Close site navigation"
            onClick={close}
          >
            <Icon name="close" />
          </button>
        </div>
        <nav aria-label="Site">
          <a href="#product" onClick={close}>
            Product
          </a>
          <a href="#how-it-works" onClick={close}>
            How it works
          </a>
          <a href="#sample-policies" onClick={close}>
            Sample company policies
          </a>
          <a href="#demo" onClick={close}>
            Demo
          </a>
          {!demo && (
            <Link href="/sign-in" onNavigate={close}>
              Sign in
            </Link>
          )}
        </nav>
      </dialog>
    </div>
  );
}
