CREATE TABLE "clearance"."ai_usage" (
	"day" date NOT NULL,
	"workspace_id" uuid,
	"credits" integer NOT NULL,
	CONSTRAINT "ai_usage_scope" UNIQUE NULLS NOT DISTINCT("day","workspace_id")
);
--> statement-breakpoint
ALTER TABLE "clearance"."ai_usage" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "clearance"."document_passage" ALTER COLUMN "embedding" SET DATA TYPE vector;--> statement-breakpoint
ALTER TABLE "clearance"."ai_usage" ADD CONSTRAINT "ai_usage_workspace_id_workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "clearance"."workspace"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "clearance"."document_passage" ADD CONSTRAINT "passage_embedding_dimensions" CHECK (("clearance"."document_passage"."embedding_model" = 'local-sha256-v1' and public.vector_dims("clearance"."document_passage"."embedding") = 32) or ("clearance"."document_passage"."embedding_model" = 'embeddinggemma-2-search-v1' and public.vector_dims("clearance"."document_passage"."embedding") = 768));
--> statement-breakpoint
-- Reservations charge fixed worst-case credits at dispatch, including failed calls.
-- A single short lock serializes the global and workspace limits.
CREATE FUNCTION clearance.charge_ai(w uuid, cost integer)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE
  today date := (clock_timestamp() AT TIME ZONE 'UTC')::date;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended('clearance.ai_usage', 0));
  DELETE FROM clearance.ai_usage WHERE day < today - 7;
  IF EXISTS (SELECT 1 FROM clearance.ai_usage WHERE day = today AND (
    (workspace_id IS NULL AND credits + cost > 1200) OR
    (workspace_id = w AND credits + cost > 360)
  )) THEN RETURN false; END IF;
  INSERT INTO clearance.ai_usage (day, workspace_id, credits)
    VALUES (today, NULL, cost), (today, w, cost)
    ON CONFLICT ON CONSTRAINT ai_usage_scope
    DO UPDATE SET credits = ai_usage.credits + excluded.credits;
  RETURN true;
END
$$;
--> statement-breakpoint
CREATE FUNCTION clearance.reserve_ask(operation text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE cost integer := CASE operation WHEN 'embed' THEN 1 WHEN 'context' THEN 6 WHEN 'answer' THEN 12 END;
BEGIN
  IF cost IS NULL OR clearance.workspace_role() IS NULL THEN RETURN false; END IF;
  RETURN clearance.charge_ai(clearance.workspace_id(), cost);
END
$$;
--> statement-breakpoint
CREATE FUNCTION clearance.reserve_index_embedding(w uuid, d uuid, v uuid, token uuid)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended(w::text, 0));
  UPDATE clearance.index_job
    SET lease_until = clock_timestamp() + interval '45 seconds'
    WHERE (workspace_id, document_id, version_id) = (w, d, v)
      AND status = 'indexing' AND lease_token = token AND lease_until > clock_timestamp()
      AND clearance.index_authorized(w, d, requested_by);
  IF NOT FOUND THEN RETURN 'authority'; END IF;
  IF NOT clearance.charge_ai(w, 2) THEN RETURN 'embedding'; END IF;
  RETURN NULL;
END
$$;
--> statement-breakpoint
-- Queue the current text through the normal replacement path.
CREATE FUNCTION clearance.reindex_publication(d uuid, expected integer, target_model text, enqueue boolean)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE
  w uuid := clearance.workspace_id();
  actor text := clearance.actor_id();
  blocks jsonb;
BEGIN
  IF target_model <> 'embeddinggemma-2-search-v1' OR
    clearance.can_edit_document(w, d) IS NOT TRUE THEN RETURN false; END IF;
  IF enqueue THEN
    PERFORM pg_advisory_xact_lock(hashtextextended(w::text, 0));
    IF clearance.can_edit_document(w, d) IS NOT TRUE THEN RETURN false; END IF;
  END IF;
  SELECT v.blocks INTO blocks FROM clearance.document_publication p
    JOIN clearance.document_version v ON (v.workspace_id, v.document_id, v.id) =
      (p.workspace_id, p.document_id, p.version_id)
    JOIN clearance.document_draft dr ON (dr.workspace_id, dr.document_id) = (w, d)
    WHERE (p.workspace_id, p.document_id) = (w, d) AND v.revision = expected AND dr.revision = expected
      AND clearance.can_publish_to(w, actor, p.everyone, p.team_ids)
      AND EXISTS (SELECT 1 FROM clearance.document_passage s
        WHERE (s.workspace_id, s.document_id, s.version_id) = (w, d, v.id)
          AND s.embedding_model <> target_model);
  IF NOT FOUND THEN RETURN false; END IF;
  IF enqueue THEN
    UPDATE clearance.document_draft SET revision = expected + 1 WHERE (workspace_id, document_id) = (w, d);
    PERFORM clearance.change_publication(d, expected + 1, 'publish', blocks);
  END IF;
  RETURN true;
END
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION clearance.charge_ai(uuid, integer), clearance.reserve_ask(text),
  clearance.reserve_index_embedding(uuid, uuid, uuid, uuid),
  clearance.reindex_publication(uuid, integer, text, boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION clearance.reserve_ask(text), clearance.reindex_publication(uuid, integer, text, boolean) TO clearance_app;
GRANT EXECUTE ON FUNCTION clearance.reserve_index_embedding(uuid, uuid, uuid, uuid) TO clearance_indexer;
--> statement-breakpoint

CREATE OR REPLACE FUNCTION clearance.finish_index_job(w uuid, d uuid, v uuid, token uuid, failure_code text, passages jsonb)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE
  job clearance.index_job;
  version clearance.document_version;
  draft clearance.document_draft;
  publication clearance.document_publication;
  stamp timestamptz;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended(w::text, 0));
  SELECT * INTO job FROM clearance.index_job j
    WHERE (j.workspace_id, j.document_id, j.version_id) = (w, d, v) FOR UPDATE;
  IF NOT FOUND OR job.status <> 'indexing' OR job.lease_token IS DISTINCT FROM token
    OR job.lease_until <= clock_timestamp() THEN RETURN false; END IF;

  SELECT * INTO STRICT version FROM clearance.document_version
    WHERE (workspace_id, document_id, id) = (w, d, v);
  SELECT * INTO STRICT draft FROM clearance.document_draft WHERE (workspace_id, document_id) = (w, d);
  IF version.revision <> draft.revision THEN
    UPDATE clearance.index_job SET status = 'superseded', lease_token = NULL, lease_until = NULL
      WHERE (workspace_id, document_id, version_id) = (w, d, v);
    RETURN false;
  END IF;

  IF NOT clearance.index_authorized(w, d, job.requested_by)
    THEN failure_code := 'authority'; END IF;

  IF failure_code IS NULL THEN
    BEGIN
      INSERT INTO clearance.document_passage
        (workspace_id, document_id, version_id, ordinal, heading_path, paragraph_ids, body, search_text, embedding, embedding_model)
      SELECT w, d, v, p.ordinal, p.heading_path, p.paragraph_ids, p.body,
        array_to_string(p.heading_path, ' ') || ' ' || p.body, p.embedding::public.vector, passages->>'model'
      FROM jsonb_to_recordset(passages->'items') AS p(ordinal integer, heading_path text[], paragraph_ids text[], body text, embedding text);
      IF NOT FOUND OR EXISTS (
        SELECT 1 FROM jsonb_array_elements(version.blocks) b
        WHERE b->>'kind' <> 'heading' AND NOT EXISTS (
          SELECT 1 FROM clearance.document_passage p
          WHERE (p.workspace_id, p.document_id, p.version_id) = (w, d, v) AND b->>'id' = ANY(p.paragraph_ids)
        )
      ) THEN RAISE EXCEPTION USING ERRCODE = 'P1001', MESSAGE = 'incomplete index'; END IF;
    EXCEPTION WHEN data_exception OR integrity_constraint_violation OR SQLSTATE 'P1001' THEN
      failure_code := 'index';
    END;
  END IF;

  IF failure_code IS NOT NULL THEN
    UPDATE clearance.index_job SET status = 'failed', lease_token = NULL, lease_until = NULL,
      failure = CASE WHEN failure_code IN ('embedding', 'authority') THEN failure_code ELSE 'index' END
      WHERE (workspace_id, document_id, version_id) = (w, d, v);
    RETURN false;
  END IF;
  stamp := clock_timestamp();
  INSERT INTO clearance.document_publication (workspace_id, document_id, version_id, everyone, team_ids, published_at)
    VALUES (w, d, v, draft.everyone, draft.team_ids, stamp)
    ON CONFLICT (workspace_id, document_id) DO UPDATE SET
      version_id = excluded.version_id, everyone = excluded.everyone,
      team_ids = excluded.team_ids, published_at = excluded.published_at;
  UPDATE clearance.index_job SET status = 'published', lease_token = NULL, lease_until = NULL, published_at = stamp
    WHERE (workspace_id, document_id, version_id) = (w, d, v);
  INSERT INTO clearance.audit_event (workspace_id, actor_id, operation, details)
    VALUES (w, job.requested_by, 'document.published', jsonb_build_object('documentId', d, 'versionId', v));
  RETURN true;
END
$$;
