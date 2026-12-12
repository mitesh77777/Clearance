import "dotenv/config";
import {
  claimIndexJob,
  connectIndexer,
  finishIndexJob,
} from "../src/server/documents/worker";

// One-shot drain of the demo index queue. The public demo disables the
// continuous worker so the host can sleep when idle; this script pre-indexes
// the fictional policies once, before the deployment starts serving.
async function main() {
  const connection = connectIndexer();
  let count = 0;
  try {
    for (;;) {
      const job = await claimIndexJob(connection);
      if (!job) break;
      const activated = await finishIndexJob(connection, job);
      count += 1;
      console.log(
        `indexed ${job.document_id} version ${job.version_id} activated=${activated}`,
      );
      if (count >= 50) throw new Error("The index queue did not drain.");
    }
  } finally {
    await connection.end();
  }
  console.log(`Drained ${count} index job(s).`);
}

main().catch((error: unknown) => {
  console.error(
    error instanceof Error ? error.message : "Demo indexing failed.",
  );
  process.exit(1);
});
