CREATE TABLE "clearance"."demo_entry_log" (
	"ip_hash" text NOT NULL,
	"window_start" timestamp with time zone NOT NULL,
	"count" integer NOT NULL,
	CONSTRAINT "demo_entry_log_ip_hash_window_start_pk" PRIMARY KEY("ip_hash","window_start")
);
--> statement-breakpoint
ALTER TABLE "clearance"."demo_entry_log" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "clearance"."demo_rate_limit" (
	"visitor" text NOT NULL,
	"window_start" timestamp with time zone NOT NULL,
	"credits" integer NOT NULL,
	CONSTRAINT "demo_rate_limit_visitor_window_start_pk" PRIMARY KEY("visitor","window_start")
);
--> statement-breakpoint
ALTER TABLE "clearance"."demo_rate_limit" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "clearance"."demo_request_log" (
	"visitor" text NOT NULL,
	"window_start" timestamp with time zone NOT NULL,
	"count" integer NOT NULL,
	CONSTRAINT "demo_request_log_visitor_window_start_pk" PRIMARY KEY("visitor","window_start")
);
--> statement-breakpoint
ALTER TABLE "clearance"."demo_request_log" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "clearance"."demo_visitor_usage" (
	"day" date NOT NULL,
	"visitor" text NOT NULL,
	"credits" integer NOT NULL,
	CONSTRAINT "demo_visitor_usage_day_visitor_pk" PRIMARY KEY("day","visitor")
);
--> statement-breakpoint
ALTER TABLE "clearance"."demo_visitor_usage" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint

-- Public demo budgets, rate limits and abuse controls. These functions are
-- SECURITY DEFINER and are granted only to the demo app role. The customer
-- runtime role never receives execute permission on them.
CREATE FUNCTION clearance.demo_limits()
RETURNS TABLE (
  workspace_limit integer,
  global_limit integer,
  visitor_limit integer,
  window_seconds integer,
  window_limit integer,
  request_limit integer,
  entry_limit integer
)
LANGUAGE sql IMMUTABLE SET search_path = pg_catalog
AS $$ SELECT 360, 900, 40, 600, 60, 30, 20 $$;
--> statement-breakpoint

CREATE FUNCTION clearance.demo_entry(p_ip_hash text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE
  limits record;
  bucket timestamptz := to_timestamp(floor(extract(epoch from clock_timestamp()) / 600) * 600);
  current_count integer;
BEGIN
  IF p_ip_hash IS NULL OR length(p_ip_hash) NOT BETWEEN 16 AND 128 THEN RETURN false; END IF;
  SELECT * INTO limits FROM clearance.demo_limits();
  PERFORM pg_advisory_xact_lock(hashtextextended('clearance.demo_entry', 0));
  DELETE FROM clearance.demo_entry_log WHERE window_start < clock_timestamp() - interval '1 day';
  INSERT INTO clearance.demo_entry_log (ip_hash, window_start, count)
    VALUES (p_ip_hash, bucket, 1)
    ON CONFLICT (ip_hash, window_start) DO UPDATE SET count = demo_entry_log.count + 1
    RETURNING count INTO current_count;
  RETURN current_count <= limits.entry_limit;
END
$$;
--> statement-breakpoint

CREATE FUNCTION clearance.demo_request(p_visitor text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE
  limits record;
  bucket timestamptz := to_timestamp(floor(extract(epoch from clock_timestamp()) / 600) * 600);
  current_count integer;
BEGIN
  IF p_visitor IS NULL OR length(p_visitor) NOT BETWEEN 16 AND 64 THEN RETURN false; END IF;
  SELECT * INTO limits FROM clearance.demo_limits();
  PERFORM pg_advisory_xact_lock(hashtextextended('clearance.demo_request', 0));
  DELETE FROM clearance.demo_request_log WHERE window_start < clock_timestamp() - interval '1 day';
  INSERT INTO clearance.demo_request_log (visitor, window_start, count)
    VALUES (p_visitor, bucket, 1)
    ON CONFLICT (visitor, window_start) DO UPDATE SET count = demo_request_log.count + 1
    RETURNING count INTO current_count;
  RETURN current_count <= limits.request_limit;
END
$$;
--> statement-breakpoint

CREATE FUNCTION clearance.reserve_demo_ask(p_operation text, p_visitor text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE
  cost integer := CASE p_operation WHEN 'embed' THEN 1 WHEN 'context' THEN 6 WHEN 'answer' THEN 12 END;
  today date := (clock_timestamp() AT TIME ZONE 'UTC')::date;
  limits record;
  bucket timestamptz := to_timestamp(floor(extract(epoch from clock_timestamp()) / 600) * 600);
  visitor_credits bigint;
  window_credits bigint;
BEGIN
  IF cost IS NULL OR clearance.workspace_role() IS NULL
    OR p_visitor IS NULL OR length(p_visitor) NOT BETWEEN 16 AND 64 THEN RETURN false; END IF;
  SELECT * INTO limits FROM clearance.demo_limits();
  PERFORM pg_advisory_xact_lock(hashtextextended('clearance.ai_usage', 0));
  DELETE FROM clearance.ai_usage WHERE day < today - 7;
  DELETE FROM clearance.demo_visitor_usage WHERE day < today - 7;
  DELETE FROM clearance.demo_rate_limit WHERE window_start < clock_timestamp() - interval '1 day';
  IF EXISTS (SELECT 1 FROM clearance.ai_usage WHERE day = today AND (
    (workspace_id IS NULL AND credits + cost > limits.global_limit) OR
    (workspace_id = clearance.workspace_id() AND credits + cost > limits.workspace_limit)
  )) THEN RETURN false; END IF;
  SELECT coalesce(sum(credits), 0) INTO visitor_credits FROM clearance.demo_visitor_usage
    WHERE day = today AND visitor = p_visitor;
  IF visitor_credits + cost > limits.visitor_limit THEN RETURN false; END IF;
  SELECT coalesce(sum(credits), 0) INTO window_credits FROM clearance.demo_rate_limit
    WHERE window_start = bucket AND visitor = p_visitor;
  IF window_credits + cost > limits.window_limit THEN RETURN false; END IF;
  INSERT INTO clearance.ai_usage (day, workspace_id, credits)
    VALUES (today, NULL, cost), (today, clearance.workspace_id(), cost)
    ON CONFLICT ON CONSTRAINT ai_usage_scope
    DO UPDATE SET credits = ai_usage.credits + excluded.credits;
  INSERT INTO clearance.demo_visitor_usage (day, visitor, credits)
    VALUES (today, p_visitor, cost)
    ON CONFLICT (day, visitor) DO UPDATE SET credits = demo_visitor_usage.credits + excluded.credits;
  INSERT INTO clearance.demo_rate_limit (visitor, window_start, credits)
    VALUES (p_visitor, bucket, cost)
    ON CONFLICT (visitor, window_start) DO UPDATE SET credits = demo_rate_limit.credits + excluded.credits;
  RETURN true;
END
$$;
--> statement-breakpoint

REVOKE ALL ON FUNCTION clearance.demo_limits(), clearance.demo_entry(text),
  clearance.demo_request(text), clearance.reserve_demo_ask(text, text) FROM PUBLIC;
--> statement-breakpoint

-- The demo roles are created by the local setup script or the container init
-- script. The customer database does not have them, so these grants are
-- conditional and never widen the customer runtime role.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'clearance_demo_app') THEN
    GRANT USAGE ON SCHEMA clearance TO clearance_demo_app;
    GRANT SELECT ON clearance.workspace, clearance.team, clearance.team_member,
      clearance.document, clearance.document_version,
      clearance.document_publication, clearance.document_passage,
      clearance.document_draft, clearance.auth_user,
      clearance.readable_publication TO clearance_demo_app;
    GRANT SELECT, INSERT, UPDATE, DELETE ON clearance.auth_user,
      clearance.auth_session, clearance.auth_account,
      clearance.auth_verification TO clearance_demo_app;
    GRANT EXECUTE ON FUNCTION clearance.actor_id(), clearance.workspace_id(),
      clearance.workspace_role(), clearance.can_manage(),
      clearance.can_read_publication(uuid, uuid, uuid),
      clearance.can_edit_document(uuid, uuid), clearance.can_create_document(),
      clearance.my_workspaces(), clearance.can_found_workspace(),
      clearance.demo_entry(text), clearance.demo_request(text),
      clearance.reserve_demo_ask(text, text) TO clearance_demo_app;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'clearance_demo_indexer') THEN
    GRANT USAGE ON SCHEMA clearance TO clearance_demo_indexer;
    GRANT EXECUTE ON FUNCTION clearance.claim_index_job(),
      clearance.finish_index_job(uuid, uuid, uuid, uuid, text, jsonb),
      clearance.reserve_index_embedding(uuid, uuid, uuid, uuid) TO clearance_demo_indexer;
  END IF;
END
$$;