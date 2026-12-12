CREATE TABLE "clearance"."gap" (
	"workspace_id" uuid NOT NULL,
	"id" uuid DEFAULT gen_random_uuid() NOT NULL,
	"submitter_id" text NOT NULL,
	"recipient_id" text NOT NULL,
	"document_id" uuid NOT NULL,
	"document_title" text NOT NULL,
	"question" text NOT NULL,
	"status" text DEFAULT 'submitted' NOT NULL,
	"verification_state" text,
	"verification_failure" text,
	"owner_can_inspect" boolean,
	"verification_at" timestamp with time zone,
	"verification_by" text,
	"submitter_decision" text,
	"submitter_decided_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"resolved_at" timestamp with time zone,
	"resolved_by" text,
	CONSTRAINT "gap_workspace_id_id_pk" PRIMARY KEY("workspace_id","id"),
	CONSTRAINT "gap_question" CHECK (char_length("clearance"."gap"."question") between 1 and 800),
	CONSTRAINT "gap_document_title" CHECK (char_length("clearance"."gap"."document_title") between 1 and 160),
	CONSTRAINT "gap_status" CHECK ("clearance"."gap"."status" in ('submitted', 'in_review', 'awaiting_submitter', 'resolved')),
	CONSTRAINT "gap_verification_state" CHECK ("clearance"."gap"."verification_state" is null or "clearance"."gap"."verification_state" in ('completed', 'failed')),
	CONSTRAINT "gap_verification_failure" CHECK ("clearance"."gap"."verification_failure" is null or "clearance"."gap"."verification_failure" in ('insufficient', 'unavailable', 'budget', 'changed')),
	CONSTRAINT "gap_verification_failure_state" CHECK (("clearance"."gap"."verification_state" = 'failed' and "clearance"."gap"."verification_failure" is not null) or ("clearance"."gap"."verification_state" is distinct from 'failed' and "clearance"."gap"."verification_failure" is null)),
	CONSTRAINT "gap_submitter_decision" CHECK ("clearance"."gap"."submitter_decision" is null or "clearance"."gap"."submitter_decision" in ('confirmed', 'rejected', 'stale')),
	CONSTRAINT "gap_submitter_decided" CHECK (("clearance"."gap"."submitter_decision" is null) = ("clearance"."gap"."submitter_decided_at" is null)),
	CONSTRAINT "gap_resolution" CHECK (("clearance"."gap"."status" = 'resolved') = ("clearance"."gap"."resolved_at" is not null and "clearance"."gap"."resolved_by" is not null))
);
--> statement-breakpoint
ALTER TABLE "clearance"."gap" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "clearance"."gap_verification" (
	"workspace_id" uuid NOT NULL,
	"gap_id" uuid NOT NULL,
	"result" jsonb NOT NULL,
	"outcome" text NOT NULL,
	"owner_can_inspect" boolean NOT NULL,
	"verified_by" text NOT NULL,
	"submitter_decision" text,
	"decided_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "gap_verification_workspace_id_gap_id_pk" PRIMARY KEY("workspace_id","gap_id"),
	CONSTRAINT "gap_verification_outcome" CHECK ("clearance"."gap_verification"."outcome" in ('answered', 'partial', 'insufficient', 'unavailable', 'budget', 'changed')),
	CONSTRAINT "gap_verification_result" CHECK (jsonb_typeof("clearance"."gap_verification"."result") = 'object' and octet_length("clearance"."gap_verification"."result"::text) <= 200000),
	CONSTRAINT "gap_verification_decision" CHECK ("clearance"."gap_verification"."submitter_decision" is null or "clearance"."gap_verification"."submitter_decision" in ('confirmed', 'rejected', 'stale')),
	CONSTRAINT "gap_verification_decided" CHECK (("clearance"."gap_verification"."submitter_decision" is null) = ("clearance"."gap_verification"."decided_at" is null))
);
--> statement-breakpoint
ALTER TABLE "clearance"."gap_verification" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "clearance"."gap" ADD CONSTRAINT "gap_workspace_id_workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "clearance"."workspace"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "clearance"."gap" ADD CONSTRAINT "gap_submitter_id_auth_user_id_fk" FOREIGN KEY ("submitter_id") REFERENCES "clearance"."auth_user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "clearance"."gap" ADD CONSTRAINT "gap_recipient_id_auth_user_id_fk" FOREIGN KEY ("recipient_id") REFERENCES "clearance"."auth_user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "clearance"."gap" ADD CONSTRAINT "gap_verification_by_auth_user_id_fk" FOREIGN KEY ("verification_by") REFERENCES "clearance"."auth_user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "clearance"."gap" ADD CONSTRAINT "gap_resolved_by_auth_user_id_fk" FOREIGN KEY ("resolved_by") REFERENCES "clearance"."auth_user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "clearance"."gap" ADD CONSTRAINT "gap_workspace_id_document_id_document_workspace_id_id_fk" FOREIGN KEY ("workspace_id","document_id") REFERENCES "clearance"."document"("workspace_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "clearance"."gap_verification" ADD CONSTRAINT "gap_verification_verified_by_auth_user_id_fk" FOREIGN KEY ("verified_by") REFERENCES "clearance"."auth_user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "clearance"."gap_verification" ADD CONSTRAINT "gap_verification_workspace_id_gap_id_gap_workspace_id_id_fk" FOREIGN KEY ("workspace_id","gap_id") REFERENCES "clearance"."gap"("workspace_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "gap_submitter" ON "clearance"."gap" USING btree ("workspace_id","submitter_id","updated_at");--> statement-breakpoint
CREATE INDEX "gap_recipient" ON "clearance"."gap" USING btree ("workspace_id","recipient_id","updated_at");--> statement-breakpoint
CREATE INDEX "gap_status" ON "clearance"."gap" USING btree ("workspace_id","status");--> statement-breakpoint
-- Gap submission, owner review and submitter confirmation.
-- The runtime role reads only its own submissions or assigned items. Every write
-- goes through a security-definer function that rechecks workspace membership,
-- document readership and the responsible owner.
CREATE FUNCTION clearance.gap_recipients()
RETURNS TABLE (document uuid, title text, owner text, owner_name text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog AS $$
  SELECT p.document_id, p.title, p.owner_id, p.owner_name
  FROM clearance.readable_publication p
  JOIN clearance.membership m
    ON m.workspace_id = p.workspace_id AND m.user_id = p.owner_id
  WHERE p.workspace_id = clearance.workspace_id()
    AND clearance.workspace_role() IS NOT NULL
  ORDER BY lower(p.title), p.document_id
  LIMIT 100
$$;
--> statement-breakpoint
CREATE FUNCTION clearance.gap_submitter_active(w uuid, g uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog AS $$
  SELECT w = clearance.workspace_id()
    AND clearance.workspace_role() IS NOT NULL
    AND EXISTS (
      SELECT 1 FROM clearance.gap gap
      JOIN clearance.membership m
        ON m.workspace_id = gap.workspace_id AND m.user_id = gap.submitter_id
      WHERE gap.workspace_id = w AND gap.id = g
    )
$$;
--> statement-breakpoint
CREATE FUNCTION clearance.can_read_gap_verification(w uuid, g uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog AS $$
  SELECT w = clearance.workspace_id()
    AND clearance.workspace_role() IS NOT NULL
    AND EXISTS (
      SELECT 1 FROM clearance.gap gap
      WHERE gap.workspace_id = w AND gap.id = g
        AND (gap.submitter_id = clearance.actor_id()
          OR (gap.recipient_id = clearance.actor_id() AND gap.owner_can_inspect IS TRUE))
    )
$$;
--> statement-breakpoint
-- A verification result is inspectable only when every cited passage is readable
-- by the current actor. The owner uses this to decide whether they may see it.
CREATE FUNCTION clearance.gap_sources_readable(w uuid, result jsonb)
RETURNS boolean LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog AS $$
BEGIN
  IF w IS DISTINCT FROM clearance.workspace_id() OR clearance.workspace_role() IS NULL THEN
    RETURN false;
  END IF;
  IF result IS NULL OR jsonb_typeof(result->'claims') IS DISTINCT FROM 'array' THEN
    RETURN false;
  END IF;
  IF EXISTS (
    SELECT 1 FROM jsonb_array_elements(result->'claims') claim
    WHERE jsonb_typeof(claim->'sources') IS DISTINCT FROM 'array'
  ) THEN
    RETURN false;
  END IF;
  RETURN NOT EXISTS (
    SELECT 1
    FROM jsonb_array_elements(result->'claims') claim,
      jsonb_array_elements(claim->'sources') source
    WHERE NOT clearance.can_read_publication(
      w,
      (source->>'document')::uuid,
      (source->>'version')::uuid
    )
  );
END
$$;
--> statement-breakpoint
CREATE FUNCTION clearance.submit_gap(d uuid, q text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE
  w uuid := clearance.workspace_id();
  actor text := clearance.actor_id();
  owner_id text;
  doc_title text;
  existing uuid;
  open_count integer;
  new_id uuid;
BEGIN
  IF w IS NULL OR actor IS NULL OR clearance.workspace_role() IS NULL THEN
    RETURN jsonb_build_object('error', 'invalid');
  END IF;
  IF q IS NULL OR char_length(btrim(q)) NOT BETWEEN 1 AND 800 THEN
    RETURN jsonb_build_object('error', 'invalid');
  END IF;
  SELECT doc.owner_id, version.title INTO owner_id, doc_title
  FROM clearance.document doc
  JOIN clearance.document_publication pub
    ON (pub.workspace_id, pub.document_id) = (doc.workspace_id, doc.id)
  JOIN clearance.document_version version
    ON (version.workspace_id, version.document_id, version.id) =
      (pub.workspace_id, pub.document_id, pub.version_id)
  WHERE doc.workspace_id = w AND doc.id = d
    AND clearance.can_read_publication(w, d);
  IF owner_id IS NULL OR doc_title IS NULL THEN
    RETURN jsonb_build_object('error', 'invalid');
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM clearance.membership m
    WHERE m.workspace_id = w AND m.user_id = owner_id
  ) THEN
    RETURN jsonb_build_object('error', 'invalid');
  END IF;
  SELECT count(*) INTO open_count
  FROM clearance.gap gap
  WHERE gap.workspace_id = w AND gap.submitter_id = actor
    AND gap.status <> 'resolved';
  IF open_count >= 20 THEN
    RETURN jsonb_build_object('error', 'limit');
  END IF;
  SELECT gap.id INTO existing
  FROM clearance.gap gap
  WHERE gap.workspace_id = w AND gap.submitter_id = actor
    AND gap.document_id = d AND gap.question = btrim(q)
    AND gap.status <> 'resolved'
  LIMIT 1;
  IF existing IS NOT NULL THEN
    RETURN jsonb_build_object('id', existing);
  END IF;
  INSERT INTO clearance.gap
    (workspace_id, submitter_id, recipient_id, document_id, document_title, question)
  VALUES (w, actor, owner_id, d, doc_title, btrim(q))
  RETURNING id INTO new_id;
  RETURN jsonb_build_object('id', new_id);
END
$$;
--> statement-breakpoint
CREATE FUNCTION clearance.start_gap_review(g uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE
  w uuid := clearance.workspace_id();
  actor text := clearance.actor_id();
BEGIN
  IF w IS NULL OR actor IS NULL OR clearance.workspace_role() IS NULL THEN
    RETURN false;
  END IF;
  UPDATE clearance.gap
  SET status = 'in_review', updated_at = clock_timestamp()
  WHERE workspace_id = w AND id = g AND recipient_id = actor
    AND status = 'submitted';
  RETURN FOUND;
END
$$;
--> statement-breakpoint
CREATE FUNCTION clearance.record_gap_verification(g uuid, result jsonb, outcome text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE
  w uuid := clearance.workspace_id();
  actor text := clearance.actor_id();
  target clearance.gap;
  inspectable boolean;
  state text;
  failure text;
  next_status text;
BEGIN
  IF w IS NULL OR actor IS NULL OR clearance.workspace_role() IS NULL THEN
    RETURN false;
  END IF;
  IF outcome IS NULL OR outcome NOT IN
    ('answered', 'partial', 'insufficient', 'unavailable', 'budget', 'changed') THEN
    RETURN false;
  END IF;
  IF result IS NULL OR jsonb_typeof(result) <> 'object'
    OR octet_length(result::text) > 200000 THEN
    RETURN false;
  END IF;
  SELECT * INTO target FROM clearance.gap
  WHERE workspace_id = w AND id = g AND recipient_id = actor
    AND status IN ('submitted', 'in_review')
  FOR UPDATE;
  IF NOT FOUND THEN
    RETURN false;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM clearance.membership m
    WHERE m.workspace_id = w AND m.user_id = target.submitter_id
  ) THEN
    RETURN false;
  END IF;
  inspectable := outcome IN ('answered', 'partial')
    AND clearance.gap_sources_readable(w, result);
  state := CASE WHEN outcome IN ('answered', 'partial') THEN 'completed' ELSE 'failed' END;
  failure := CASE WHEN outcome IN ('insufficient', 'unavailable', 'budget', 'changed')
    THEN outcome ELSE NULL END;
  next_status := CASE
    WHEN outcome IN ('answered', 'partial') AND inspectable THEN 'in_review'
    WHEN outcome IN ('answered', 'partial') THEN 'awaiting_submitter'
    ELSE 'in_review'
  END;
  INSERT INTO clearance.gap_verification
    (workspace_id, gap_id, result, outcome, owner_can_inspect, verified_by)
  VALUES (w, g, result, outcome, inspectable, actor)
  ON CONFLICT (workspace_id, gap_id) DO UPDATE SET
    result = excluded.result,
    outcome = excluded.outcome,
    owner_can_inspect = excluded.owner_can_inspect,
    verified_by = excluded.verified_by,
    submitter_decision = NULL,
    decided_at = NULL,
    created_at = clock_timestamp();
  UPDATE clearance.gap
  SET status = next_status,
    verification_state = state,
    verification_failure = failure,
    owner_can_inspect = inspectable,
    verification_at = clock_timestamp(),
    verification_by = actor,
    submitter_decision = NULL,
    submitter_decided_at = NULL,
    updated_at = clock_timestamp()
  WHERE workspace_id = w AND id = g;
  RETURN true;
END
$$;
--> statement-breakpoint
CREATE FUNCTION clearance.resolve_gap(g uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE
  w uuid := clearance.workspace_id();
  actor text := clearance.actor_id();
  target clearance.gap;
  verification clearance.gap_verification;
BEGIN
  IF w IS NULL OR actor IS NULL OR clearance.workspace_role() IS NULL THEN
    RETURN false;
  END IF;
  SELECT * INTO target FROM clearance.gap
  WHERE workspace_id = w AND id = g AND recipient_id = actor
    AND status = 'in_review'
  FOR UPDATE;
  IF NOT FOUND THEN
    RETURN false;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM clearance.membership m
    WHERE m.workspace_id = w AND m.user_id = target.submitter_id
  ) THEN
    RETURN false;
  END IF;
  SELECT * INTO verification FROM clearance.gap_verification
  WHERE workspace_id = w AND gap_id = g;
  IF NOT FOUND THEN
    RETURN false;
  END IF;
  IF verification.outcome NOT IN ('answered', 'partial')
    OR verification.owner_can_inspect IS NOT TRUE THEN
    RETURN false;
  END IF;
  IF NOT clearance.gap_sources_readable(w, verification.result) THEN
    RETURN false;
  END IF;
  UPDATE clearance.gap
  SET status = 'resolved', resolved_at = clock_timestamp(), resolved_by = actor,
    updated_at = clock_timestamp()
  WHERE workspace_id = w AND id = g;
  RETURN true;
END
$$;
--> statement-breakpoint
CREATE FUNCTION clearance.confirm_gap_resolution(g uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE
  w uuid := clearance.workspace_id();
  actor text := clearance.actor_id();
  target clearance.gap;
  verification clearance.gap_verification;
BEGIN
  IF w IS NULL OR actor IS NULL OR clearance.workspace_role() IS NULL THEN
    RETURN false;
  END IF;
  SELECT * INTO target FROM clearance.gap
  WHERE workspace_id = w AND id = g AND submitter_id = actor
    AND status = 'awaiting_submitter'
  FOR UPDATE;
  IF NOT FOUND THEN
    RETURN false;
  END IF;
  SELECT * INTO verification FROM clearance.gap_verification
  WHERE workspace_id = w AND gap_id = g;
  IF NOT FOUND THEN
    RETURN false;
  END IF;
  IF verification.outcome NOT IN ('answered', 'partial') THEN
    RETURN false;
  END IF;
  IF NOT clearance.gap_sources_readable(w, verification.result) THEN
    RETURN false;
  END IF;
  UPDATE clearance.gap
  SET status = 'resolved', resolved_at = clock_timestamp(), resolved_by = actor,
    submitter_decision = 'confirmed', submitter_decided_at = clock_timestamp(),
    updated_at = clock_timestamp()
  WHERE workspace_id = w AND id = g;
  UPDATE clearance.gap_verification
  SET submitter_decision = 'confirmed', decided_at = clock_timestamp()
  WHERE workspace_id = w AND gap_id = g;
  RETURN true;
END
$$;
--> statement-breakpoint
CREATE FUNCTION clearance.return_gap(g uuid, decision text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE
  w uuid := clearance.workspace_id();
  actor text := clearance.actor_id();
BEGIN
  IF w IS NULL OR actor IS NULL OR clearance.workspace_role() IS NULL THEN
    RETURN false;
  END IF;
  IF decision IS NULL OR decision NOT IN ('rejected', 'stale') THEN
    RETURN false;
  END IF;
  UPDATE clearance.gap
  SET status = 'in_review', submitter_decision = decision,
    submitter_decided_at = clock_timestamp(), updated_at = clock_timestamp()
  WHERE workspace_id = w AND id = g AND submitter_id = actor
    AND status = 'awaiting_submitter';
  IF NOT FOUND THEN
    RETURN false;
  END IF;
  UPDATE clearance.gap_verification
  SET submitter_decision = decision, decided_at = clock_timestamp()
  WHERE workspace_id = w AND gap_id = g;
  RETURN true;
END
$$;
--> statement-breakpoint
CREATE POLICY gap_read ON clearance.gap FOR SELECT TO clearance_app
  USING (workspace_id = clearance.workspace_id()
    AND clearance.workspace_role() IS NOT NULL
    AND (submitter_id = clearance.actor_id() OR recipient_id = clearance.actor_id()));
CREATE POLICY gap_verification_read ON clearance.gap_verification FOR SELECT TO clearance_app
  USING (workspace_id = clearance.workspace_id()
    AND clearance.can_read_gap_verification(workspace_id, gap_id));
GRANT SELECT ON clearance.gap, clearance.gap_verification TO clearance_app;
--> statement-breakpoint
REVOKE ALL ON FUNCTION clearance.gap_recipients(),
  clearance.gap_submitter_active(uuid, uuid),
  clearance.can_read_gap_verification(uuid, uuid),
  clearance.gap_sources_readable(uuid, jsonb),
  clearance.submit_gap(uuid, text),
  clearance.start_gap_review(uuid),
  clearance.record_gap_verification(uuid, jsonb, text),
  clearance.resolve_gap(uuid),
  clearance.confirm_gap_resolution(uuid),
  clearance.return_gap(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION clearance.gap_recipients(),
  clearance.gap_submitter_active(uuid, uuid),
  clearance.can_read_gap_verification(uuid, uuid),
  clearance.gap_sources_readable(uuid, jsonb),
  clearance.submit_gap(uuid, text),
  clearance.start_gap_review(uuid),
  clearance.record_gap_verification(uuid, jsonb, text),
  clearance.resolve_gap(uuid),
  clearance.confirm_gap_resolution(uuid),
  clearance.return_gap(uuid, text) TO clearance_app;