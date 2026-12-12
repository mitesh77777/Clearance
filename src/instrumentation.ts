export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    // The pre-indexed public demo has nothing to index at runtime, and a
    // polling worker keeps a serverless host awake around the clock. Disable it
    // there so the service can sleep when idle.
    if (process.env.CLEARANCE_INDEX_WORKER === "0") return;
    const { startIndexWorker } = await import("./server/documents/worker");
    startIndexWorker();
  }
}
