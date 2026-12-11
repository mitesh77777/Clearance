"use client";

import { Button } from "@/components/ui/button";

export default function WorkspaceErrorPage({ reset }: { reset: () => void }) {
  return (
    <section className="loading-state">
      <h1>Workspace temporarily unavailable</h1>
      <p className="hint">We couldn’t load this page. Try again in a moment.</p>
      <div>
        <Button onClick={reset}>Try again</Button>
      </div>
    </section>
  );
}
