import postgres from "postgres";
import { databaseUrl } from "../env";
import { localEmbedding } from "../ask/local-ai";
import {
  buildPassages,
  type ContentBlock,
  type DocumentFormat,
} from "./content";

type Job = {
  workspace_id: string;
  document_id: string;
  version_id: string;
  lease_token: string;
  blocks: ContentBlock[] | null;
  format: DocumentFormat;
};

export function connectIndexer() {
  return postgres(databaseUrl("INDEXER_DATABASE_URL"), { max: 1 });
}

type Connection = ReturnType<typeof connectIndexer>;

export async function claimIndexJob(connection: Connection) {
  const [job] = await connection<Job[]>`
    select * from clearance.claim_index_job()
  `;
  return job;
}

export async function finishIndexJob(
  connection: Connection,
  job: Job,
  embed: (text: string) => number[] = localEmbedding,
) {
  let failure: "authority" | "embedding" | null = job.blocks
    ? null
    : "authority";
  let indexed: (ReturnType<typeof buildPassages>[number] & {
    embedding: string;
  })[] = [];
  try {
    indexed = buildPassages(job.blocks ?? [], job.format).map((passage) => ({
      ...passage,
      embedding: JSON.stringify(
        embed([...passage.heading_path, passage.body].join("\n")),
      ),
    }));
  } catch {
    failure = "embedding";
  }
  const [result] = await connection<{ activated: boolean }[]>`
    select clearance.finish_index_job(
      ${job.workspace_id}, ${job.document_id}, ${job.version_id}, ${job.lease_token},
      ${failure}, ${connection.json(indexed)}::jsonb
    ) as activated
  `;
  return !!result?.activated;
}

const workerProcess = globalThis as typeof globalThis & {
  clearanceIndexWake?: () => void;
};

export function startIndexWorker() {
  if (workerProcess.clearanceIndexWake || !process.env.INDEXER_DATABASE_URL)
    return;
  const connection = connectIndexer();
  let timer: ReturnType<typeof setTimeout> | undefined;
  let running = false;
  let reported = false;
  const schedule = (delay: number) => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => void drain(), delay);
    timer.unref();
  };
  async function drain() {
    if (running) return;
    running = true;
    let delay = 800;
    try {
      // A bounded batch keeps the web process responsive while a backlog drains.
      for (let count = 0; count < 8; count++) {
        const job = await claimIndexJob(connection);
        if (!job) break;
        await finishIndexJob(connection, job);
      }
      reported = false;
    } catch {
      delay = 3000;
      if (!reported)
        console.warn(
          "The document worker could not reach or complete a job. It will retry.",
        );
      reported = true;
    } finally {
      running = false;
      schedule(delay);
    }
  }
  workerProcess.clearanceIndexWake = () => schedule(0);
  workerProcess.clearanceIndexWake();
}

export function wakeIndexWorker() {
  startIndexWorker();
  workerProcess.clearanceIndexWake?.();
}
