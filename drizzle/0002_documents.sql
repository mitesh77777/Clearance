CREATE TABLE "clearance"."document" (
	"workspace_id" uuid NOT NULL,
	"id" uuid DEFAULT gen_random_uuid() NOT NULL,
	"owner_id" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "document_workspace_id_id_pk" PRIMARY KEY("workspace_id","id")
);
--> statement-breakpoint
ALTER TABLE "clearance"."document" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "clearance"."document_draft" (
	"workspace_id" uuid NOT NULL,
	"document_id" uuid NOT NULL,
	"revision" integer DEFAULT 1 NOT NULL,
	"title" text NOT NULL,
	"source" text NOT NULL,
	"format" text NOT NULL,
	"effective_on" date,
	"everyone" boolean NOT NULL,
	"team_ids" uuid[] NOT NULL,
	CONSTRAINT "document_draft_workspace_id_document_id_pk" PRIMARY KEY("workspace_id","document_id"),
	CONSTRAINT "draft_format" CHECK ("clearance"."document_draft"."format" in ('text', 'markdown')),
	CONSTRAINT "draft_audience" CHECK ("clearance"."document_draft"."everyone" = (cardinality("clearance"."document_draft"."team_ids") = 0)),
	CONSTRAINT "draft_bounds" CHECK (char_length("clearance"."document_draft"."title") between 1 and 160 and octet_length("clearance"."document_draft"."source") between 1 and 65536 and "clearance"."document_draft"."revision" > 0)
);
--> statement-breakpoint
ALTER TABLE "clearance"."document_draft" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "clearance"."document_editor" (
	"workspace_id" uuid NOT NULL,
	"document_id" uuid NOT NULL,
	"user_id" text NOT NULL,
	CONSTRAINT "document_editor_workspace_id_document_id_user_id_pk" PRIMARY KEY("workspace_id","document_id","user_id")
);
--> statement-breakpoint
ALTER TABLE "clearance"."document_editor" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "clearance"."document_passage" (
	"workspace_id" uuid NOT NULL,
	"document_id" uuid NOT NULL,
	"version_id" uuid NOT NULL,
	"ordinal" integer NOT NULL,
	"heading_path" text[] NOT NULL,
	"paragraph_ids" text[] NOT NULL,
	"body" text NOT NULL,
	"search_text" text NOT NULL,
	"embedding" vector(32) NOT NULL,
	"embedding_model" text NOT NULL,
	"keyword" "tsvector" GENERATED ALWAYS AS (to_tsvector('english'::regconfig, search_text)) STORED NOT NULL,
	CONSTRAINT "document_passage_workspace_id_document_id_version_id_ordinal_pk" PRIMARY KEY("workspace_id","document_id","version_id","ordinal")
);
--> statement-breakpoint
ALTER TABLE "clearance"."document_passage" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "clearance"."document_publication" (
	"workspace_id" uuid NOT NULL,
	"document_id" uuid NOT NULL,
	"version_id" uuid NOT NULL,
	"everyone" boolean NOT NULL,
	"team_ids" uuid[] NOT NULL,
	"published_at" timestamp with time zone NOT NULL,
	CONSTRAINT "document_publication_workspace_id_document_id_pk" PRIMARY KEY("workspace_id","document_id"),
	CONSTRAINT "publication_audience" CHECK (not "clearance"."document_publication"."everyone" or cardinality("clearance"."document_publication"."team_ids") = 0)
);
--> statement-breakpoint
ALTER TABLE "clearance"."document_publication" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "clearance"."document_version" (
	"workspace_id" uuid NOT NULL,
	"document_id" uuid NOT NULL,
	"id" uuid DEFAULT gen_random_uuid() NOT NULL,
	"revision" integer NOT NULL,
	"title" text NOT NULL,
	"source" text NOT NULL,
	"format" text NOT NULL,
	"effective_on" date,
	"blocks" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "document_version_workspace_id_document_id_id_pk" PRIMARY KEY("workspace_id","document_id","id"),
	CONSTRAINT "version_blocks" CHECK (jsonb_typeof("clearance"."document_version"."blocks") = 'array' and jsonb_array_length("clearance"."document_version"."blocks") > 0)
);
--> statement-breakpoint
ALTER TABLE "clearance"."document_version" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "clearance"."index_job" (
	"workspace_id" uuid NOT NULL,
	"document_id" uuid NOT NULL,
	"version_id" uuid NOT NULL,
	"requested_by" text NOT NULL,
	"status" text DEFAULT 'queued' NOT NULL,
	"lease_token" uuid,
	"lease_until" timestamp with time zone,
	"failure" text,
	"published_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "index_job_workspace_id_document_id_version_id_pk" PRIMARY KEY("workspace_id","document_id","version_id"),
	CONSTRAINT "index_job_status" CHECK ("clearance"."index_job"."status" in ('queued', 'indexing', 'failed', 'published', 'superseded')),
	CONSTRAINT "index_job_lease" CHECK (("clearance"."index_job"."status" = 'indexing') = ("clearance"."index_job"."lease_token" is not null and "clearance"."index_job"."lease_until" is not null))
);
--> statement-breakpoint
ALTER TABLE "clearance"."index_job" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "clearance"."document" ADD CONSTRAINT "document_workspace_id_workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "clearance"."workspace"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "clearance"."document" ADD CONSTRAINT "document_owner_id_auth_user_id_fk" FOREIGN KEY ("owner_id") REFERENCES "clearance"."auth_user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "clearance"."document_draft" ADD CONSTRAINT "document_draft_workspace_id_document_id_document_workspace_id_id_fk" FOREIGN KEY ("workspace_id","document_id") REFERENCES "clearance"."document"("workspace_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "clearance"."document_editor" ADD CONSTRAINT "document_editor_workspace_id_document_id_document_workspace_id_id_fk" FOREIGN KEY ("workspace_id","document_id") REFERENCES "clearance"."document"("workspace_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "clearance"."document_editor" ADD CONSTRAINT "document_editor_workspace_id_user_id_membership_workspace_id_user_id_fk" FOREIGN KEY ("workspace_id","user_id") REFERENCES "clearance"."membership"("workspace_id","user_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "clearance"."document_passage" ADD CONSTRAINT "document_passage_workspace_id_document_id_version_id_document_version_workspace_id_document_id_id_fk" FOREIGN KEY ("workspace_id","document_id","version_id") REFERENCES "clearance"."document_version"("workspace_id","document_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "clearance"."document_publication" ADD CONSTRAINT "document_publication_workspace_id_document_id_version_id_document_version_workspace_id_document_id_id_fk" FOREIGN KEY ("workspace_id","document_id","version_id") REFERENCES "clearance"."document_version"("workspace_id","document_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "clearance"."document_version" ADD CONSTRAINT "document_version_workspace_id_document_id_document_workspace_id_id_fk" FOREIGN KEY ("workspace_id","document_id") REFERENCES "clearance"."document"("workspace_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "clearance"."index_job" ADD CONSTRAINT "index_job_requested_by_auth_user_id_fk" FOREIGN KEY ("requested_by") REFERENCES "clearance"."auth_user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "clearance"."index_job" ADD CONSTRAINT "index_job_workspace_id_document_id_version_id_document_version_workspace_id_document_id_id_fk" FOREIGN KEY ("workspace_id","document_id","version_id") REFERENCES "clearance"."document_version"("workspace_id","document_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "passage_keyword" ON "clearance"."document_passage" USING gin ("keyword");--> statement-breakpoint
CREATE INDEX "index_job_ready" ON "clearance"."index_job" USING btree ("created_at") WHERE "clearance"."index_job"."status" in ('queued', 'indexing');
--> statement-breakpoint
-- Administrative activity must not signal hidden editorial changes.
ALTER POLICY audit_read ON clearance.audit_event
  USING (workspace_id = clearance.workspace_id() AND clearance.can_manage() AND operation NOT LIKE 'document.%');
--> statement-breakpoint
-- Employee access is deliberately independent of editorial assignments and workspace role.
CREATE FUNCTION clearance.can_read_publication(w uuid, d uuid, v uuid DEFAULT NULL)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog AS $$
  SELECT w = clearance.workspace_id() AND clearance.workspace_role() IS NOT NULL
    AND EXISTS (
      SELECT 1 FROM clearance.document_publication p
      WHERE p.workspace_id = w AND p.document_id = d AND (v IS NULL OR p.version_id = v)
        AND (p.everyone OR EXISTS (
          SELECT 1 FROM clearance.team_member tm
          WHERE tm.workspace_id = w AND tm.user_id = clearance.actor_id() AND tm.team_id = ANY(p.team_ids)
        ))
    )
$$;
--> statement-breakpoint
CREATE FUNCTION clearance.can_edit_document(w uuid, d uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog AS $$
  SELECT w = clearance.workspace_id() AND clearance.workspace_role() IS NOT NULL
    AND EXISTS (
      SELECT 1 FROM clearance.document doc
      WHERE doc.workspace_id = w AND doc.id = d
        AND (doc.owner_id = clearance.actor_id() OR EXISTS (
          SELECT 1 FROM clearance.document_editor e
          WHERE e.workspace_id = w AND e.document_id = d AND e.user_id = clearance.actor_id()
        ))
    )
$$;
--> statement-breakpoint
CREATE FUNCTION clearance.can_publish_to(w uuid, actor text, all_members boolean, scopes uuid[])
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog AS $$
  SELECT EXISTS (
    SELECT 1 FROM clearance.membership m WHERE m.workspace_id = w AND m.user_id = actor
      AND CASE WHEN all_members THEN m.publish_everyone ELSE NOT EXISTS (
        SELECT 1 FROM unnest(scopes) scope
        WHERE NOT EXISTS (
          SELECT 1 FROM clearance.publisher_team p WHERE p.workspace_id = w
            AND p.user_id = actor AND p.team_id = scope
        )
      ) END
  )
$$;
--> statement-breakpoint
CREATE FUNCTION clearance.can_create_document()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog AS $$
  SELECT EXISTS (
    SELECT 1 FROM clearance.membership m
    WHERE m.workspace_id = clearance.workspace_id() AND m.user_id = clearance.actor_id()
      AND (m.publish_everyone OR EXISTS (
        SELECT 1 FROM clearance.publisher_team p WHERE p.workspace_id = m.workspace_id AND p.user_id = m.user_id
      ))
  )
$$;
--> statement-breakpoint
CREATE POLICY document_read ON clearance.document FOR SELECT TO clearance_app
  USING (clearance.can_read_publication(workspace_id, id) OR clearance.can_edit_document(workspace_id, id));
CREATE POLICY editor_read ON clearance.document_editor FOR SELECT TO clearance_app
  USING (clearance.can_edit_document(workspace_id, document_id));
CREATE POLICY draft_read ON clearance.document_draft FOR SELECT TO clearance_app
  USING (clearance.can_edit_document(workspace_id, document_id));
CREATE POLICY version_read ON clearance.document_version FOR SELECT TO clearance_app
  USING (clearance.can_read_publication(workspace_id, document_id, id) OR clearance.can_edit_document(workspace_id, document_id));
CREATE POLICY publication_read ON clearance.document_publication FOR SELECT TO clearance_app
  USING (clearance.can_read_publication(workspace_id, document_id, version_id));
CREATE POLICY passage_read ON clearance.document_passage FOR SELECT TO clearance_app
  USING (clearance.can_read_publication(workspace_id, document_id, version_id));
CREATE POLICY job_read ON clearance.index_job FOR SELECT TO clearance_app
  USING (clearance.can_edit_document(workspace_id, document_id));
GRANT SELECT ON clearance.document, clearance.document_editor, clearance.document_draft,
  clearance.document_version, clearance.document_passage, clearance.index_job TO clearance_app;
GRANT SELECT (workspace_id, document_id, version_id, everyone, published_at)
  ON clearance.document_publication TO clearance_app;
--> statement-breakpoint
CREATE VIEW clearance.readable_publication WITH (security_invoker = true, security_barrier = true) AS
  SELECT p.workspace_id, p.document_id, p.version_id, p.everyone, p.published_at,
    d.owner_id, u.name AS owner_name, v.title, v.effective_on, v.format, v.blocks
  FROM clearance.document_publication p
  JOIN clearance.document d ON (d.workspace_id, d.id) = (p.workspace_id, p.document_id)
  JOIN clearance.document_version v ON (v.workspace_id, v.document_id, v.id) =
    (p.workspace_id, p.document_id, p.version_id)
  JOIN clearance.auth_user u ON u.id = d.owner_id
  WHERE clearance.can_read_publication(p.workspace_id, p.document_id, p.version_id);
GRANT SELECT ON clearance.readable_publication TO clearance_app;
--> statement-breakpoint
CREATE FUNCTION clearance.document_choices(d uuid) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog AS $$
  SELECT jsonb_build_object(
    'actorId', clearance.actor_id(),
    'everyone', clearance.can_publish_to(clearance.workspace_id(), clearance.actor_id(), true, '{}'::uuid[]),
    'teams', coalesce((
      SELECT jsonb_agg(jsonb_build_object('id', t.id, 'name', t.name, 'granted', p.user_id IS NOT NULL) ORDER BY t.name, t.id)
      FROM clearance.team t
      LEFT JOIN clearance.publisher_team p ON (p.workspace_id, p.team_id, p.user_id) =
        (t.workspace_id, t.id, clearance.actor_id())
      LEFT JOIN clearance.document_draft draft ON (draft.workspace_id, draft.document_id) = (t.workspace_id, d)
      WHERE t.workspace_id = clearance.workspace_id() AND (p.user_id IS NOT NULL OR t.id = ANY(draft.team_ids))
    ), '[]'::jsonb),
    'people', coalesce((
      SELECT jsonb_agg(jsonb_build_object('id', u.id, 'name', u.name) ORDER BY u.name, u.id)
      FROM clearance.membership m JOIN clearance.auth_user u ON u.id = m.user_id
      WHERE m.workspace_id = clearance.workspace_id() AND (d IS NULL OR EXISTS (
        SELECT 1 FROM clearance.document doc WHERE doc.workspace_id = m.workspace_id
          AND doc.id = d AND doc.owner_id = clearance.actor_id()
      ))
    ), '[]'::jsonb),
    'publication', (
      SELECT jsonb_build_object(
        'id', p.version_id, 'title', v.title, 'revision', v.revision, 'everyone', p.everyone,
        'teamIds', p.team_ids, 'publishedAt', p.published_at,
        'canChange', clearance.can_publish_to(p.workspace_id, clearance.actor_id(), p.everyone, p.team_ids)
      )
      FROM clearance.document_publication p JOIN clearance.document_version v
      ON (v.workspace_id, v.document_id, v.id) = (p.workspace_id, p.document_id, p.version_id)
      WHERE (p.workspace_id, p.document_id) = (clearance.workspace_id(), d)
    )
  )
  WHERE CASE WHEN d IS NULL THEN clearance.can_create_document()
    ELSE clearance.can_edit_document(clearance.workspace_id(), d) END
$$;
--> statement-breakpoint
CREATE FUNCTION clearance.save_document(d uuid, expected integer, doc_title text, doc_source text,
  doc_format text, effective date, all_members boolean, scopes uuid[], new_owner text, editors text[])
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE
  w uuid := clearance.workspace_id();
  actor text := clearance.actor_id();
  current_owner text;
  draft clearance.document_draft;
  publication clearance.document_publication;
BEGIN
  IF clearance.workspace_role() IS NULL THEN RAISE EXCEPTION USING ERRCODE = 'P1002', MESSAGE = 'denied'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(w::text, 0));
  IF clearance.workspace_role() IS NULL THEN RAISE EXCEPTION USING ERRCODE = 'P1002', MESSAGE = 'denied'; END IF;
  IF doc_title IS NULL OR char_length(btrim(doc_title)) NOT BETWEEN 1 AND 160
    OR doc_source IS NULL OR octet_length(doc_source) NOT BETWEEN 1 AND 65536 OR btrim(doc_source) = ''
    OR doc_format IS NULL OR doc_format NOT IN ('text', 'markdown')
    OR all_members IS NULL OR scopes IS NULL OR all_members <> (cardinality(scopes) = 0)
    OR cardinality(scopes) > 100 OR cardinality(editors) > 100
    OR EXISTS (SELECT 1 FROM unnest(scopes) s WHERE NOT EXISTS (
      SELECT 1 FROM clearance.team t WHERE t.workspace_id = w AND t.id = s
    )) THEN RAISE EXCEPTION USING ERRCODE = 'P1001', MESSAGE = 'invalid'; END IF;

  IF d IS NOT NULL THEN
    IF clearance.can_edit_document(w, d) IS NOT TRUE
      THEN RAISE EXCEPTION USING ERRCODE = 'P1002', MESSAGE = 'denied'; END IF;
    SELECT owner_id INTO current_owner FROM clearance.document WHERE workspace_id = w AND id = d;
    SELECT * INTO STRICT draft FROM clearance.document_draft WHERE workspace_id = w AND document_id = d;
    IF expected IS DISTINCT FROM draft.revision
      THEN RAISE EXCEPTION USING ERRCODE = 'P1003', MESSAGE = 'conflict'; END IF;
  ELSE
    current_owner := actor;
  END IF;
  IF (d IS NULL OR all_members IS DISTINCT FROM draft.everyone OR NOT (scopes @> draft.team_ids AND draft.team_ids @> scopes))
    AND NOT clearance.can_publish_to(w, actor, all_members, scopes)
    THEN RAISE EXCEPTION USING ERRCODE = 'P1002', MESSAGE = 'denied'; END IF;

  IF new_owner IS NOT NULL OR editors IS NOT NULL THEN
    IF current_owner <> actor THEN RAISE EXCEPTION USING ERRCODE = 'P1002', MESSAGE = 'denied'; END IF;
    IF EXISTS (SELECT 1 FROM unnest(array_append(coalesce(editors, '{}'), coalesce(new_owner, current_owner))) u
      WHERE NOT EXISTS (SELECT 1 FROM clearance.membership m WHERE m.workspace_id = w AND m.user_id = u))
      THEN RAISE EXCEPTION USING ERRCODE = 'P1001', MESSAGE = 'invalid'; END IF;
  END IF;

  IF d IS NULL THEN
    INSERT INTO clearance.document (workspace_id, owner_id) VALUES (w, coalesce(new_owner, actor)) RETURNING id INTO d;
  ELSIF new_owner IS NOT NULL THEN
    UPDATE clearance.document SET owner_id = new_owner WHERE workspace_id = w AND id = d;
  END IF;
  IF editors IS NOT NULL THEN
    DELETE FROM clearance.document_editor WHERE workspace_id = w AND document_id = d;
    INSERT INTO clearance.document_editor (workspace_id, document_id, user_id)
      SELECT DISTINCT w, d, u FROM unnest(editors) u WHERE u <> coalesce(new_owner, current_owner);
  END IF;

  SELECT * INTO publication FROM clearance.document_publication WHERE workspace_id = w AND document_id = d;
  IF FOUND AND NOT all_members AND (publication.everyone OR NOT publication.team_ids <@ scopes) THEN
    IF NOT clearance.can_publish_to(w, actor, publication.everyone, publication.team_ids)
      THEN RAISE EXCEPTION USING ERRCODE = 'P1002', MESSAGE = 'denied'; END IF;
    UPDATE clearance.document_publication AS p SET everyone = false, team_ids = ARRAY(
      SELECT DISTINCT s FROM unnest(scopes) s WHERE publication.everyone OR s = ANY(publication.team_ids)
    ) WHERE p.workspace_id = w AND p.document_id = d;
  END IF;
  INSERT INTO clearance.document_draft (workspace_id, document_id, title, source, format, effective_on, everyone, team_ids)
    VALUES (w, d, btrim(doc_title), doc_source, doc_format, effective, all_members, scopes)
  ON CONFLICT (workspace_id, document_id) DO UPDATE SET
    revision = document_draft.revision + 1, title = excluded.title, source = excluded.source,
    format = excluded.format, effective_on = excluded.effective_on, everyone = excluded.everyone, team_ids = excluded.team_ids;
  UPDATE clearance.index_job SET status = 'superseded', lease_token = NULL, lease_until = NULL
    WHERE workspace_id = w AND document_id = d AND status IN ('queued', 'indexing', 'failed');
  INSERT INTO clearance.audit_event (workspace_id, actor_id, operation, details)
    VALUES (w, actor, 'document.saved', jsonb_build_object('documentId', d));
  RETURN d;
END
$$;
--> statement-breakpoint
CREATE FUNCTION clearance.change_publication(d uuid, expected integer, operation text, blocks jsonb DEFAULT NULL)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE
  w uuid := clearance.workspace_id();
  actor text := clearance.actor_id();
  draft clearance.document_draft;
  publication clearance.document_publication;
  candidate uuid;
BEGIN
  IF clearance.can_edit_document(w, d) IS NOT TRUE
    THEN RAISE EXCEPTION USING ERRCODE = 'P1002', MESSAGE = 'denied'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(w::text, 0));
  IF clearance.can_edit_document(w, d) IS NOT TRUE
    THEN RAISE EXCEPTION USING ERRCODE = 'P1002', MESSAGE = 'denied'; END IF;
  SELECT * INTO STRICT draft FROM clearance.document_draft WHERE workspace_id = w AND document_id = d;
  IF expected IS DISTINCT FROM draft.revision
    THEN RAISE EXCEPTION USING ERRCODE = 'P1003', MESSAGE = 'conflict'; END IF;
  SELECT * INTO publication FROM clearance.document_publication WHERE workspace_id = w AND document_id = d;
  IF publication.version_id IS NOT NULL AND NOT clearance.can_publish_to(w, actor, publication.everyone, publication.team_ids)
    THEN RAISE EXCEPTION USING ERRCODE = 'P1002', MESSAGE = 'denied'; END IF;
  IF operation = 'withdraw' THEN
    IF publication.version_id IS NULL AND NOT clearance.can_publish_to(w, actor, draft.everyone, draft.team_ids)
      THEN RAISE EXCEPTION USING ERRCODE = 'P1002', MESSAGE = 'denied'; END IF;
    DELETE FROM clearance.document_publication WHERE workspace_id = w AND document_id = d;
    UPDATE clearance.index_job SET status = 'superseded', lease_token = NULL, lease_until = NULL
      WHERE workspace_id = w AND document_id = d AND status IN ('queued', 'indexing', 'failed');
    UPDATE clearance.document_draft SET revision = revision + 1 WHERE workspace_id = w AND document_id = d;
  ELSE
    IF NOT clearance.can_publish_to(w, actor, draft.everyone, draft.team_ids)
      THEN RAISE EXCEPTION USING ERRCODE = 'P1002', MESSAGE = 'denied'; END IF;
    IF operation = 'publish' THEN
      IF EXISTS (
        SELECT 1 FROM clearance.index_job j JOIN clearance.document_version v
        ON (v.workspace_id, v.document_id, v.id) = (j.workspace_id, j.document_id, j.version_id)
        WHERE v.workspace_id = w AND v.document_id = d AND v.revision = expected AND j.status <> 'superseded'
      ) THEN RAISE EXCEPTION USING ERRCODE = 'P1003', MESSAGE = 'conflict'; END IF;
      IF blocks IS NULL OR jsonb_typeof(blocks) <> 'array' OR jsonb_array_length(blocks) NOT BETWEEN 1 AND 2000
        THEN RAISE EXCEPTION USING ERRCODE = 'P1001', MESSAGE = 'invalid'; END IF;
      INSERT INTO clearance.document_version (workspace_id, document_id, revision, title, source, format, effective_on, blocks)
        VALUES (w, d, expected, draft.title, draft.source, draft.format, draft.effective_on, blocks) RETURNING id INTO candidate;
      INSERT INTO clearance.index_job (workspace_id, document_id, version_id, requested_by)
        VALUES (w, d, candidate, actor);
    ELSIF operation = 'retry' THEN
      UPDATE clearance.index_job j SET status = 'queued', failure = NULL, requested_by = actor
        FROM clearance.document_version v
        WHERE (v.workspace_id, v.document_id, v.id) = (j.workspace_id, j.document_id, j.version_id)
          AND v.workspace_id = w AND v.document_id = d AND v.revision = expected AND j.status = 'failed'
        RETURNING j.version_id INTO candidate;
      IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE = 'P1003', MESSAGE = 'conflict'; END IF;
    ELSE
      RAISE EXCEPTION USING ERRCODE = 'P1001', MESSAGE = 'invalid';
    END IF;
  END IF;
  INSERT INTO clearance.audit_event (workspace_id, actor_id, operation, details)
    VALUES (w, actor, 'document.' || operation, jsonb_build_object('documentId', d));
END
$$;
--> statement-breakpoint
-- Workers use the saved requester, then recheck current membership, assignment and grants.
CREATE FUNCTION clearance.index_authorized(w uuid, d uuid, actor text)
RETURNS boolean LANGUAGE sql STABLE SET search_path = pg_catalog AS $$
  SELECT EXISTS (
    SELECT 1 FROM clearance.document doc
    JOIN clearance.document_draft draft ON (draft.workspace_id, draft.document_id) = (doc.workspace_id, doc.id)
    JOIN clearance.auth_user u ON u.id = actor AND u.email_verified
    LEFT JOIN clearance.document_publication p ON (p.workspace_id, p.document_id) = (doc.workspace_id, doc.id)
    WHERE (doc.workspace_id, doc.id) = (w, d)
      AND (doc.owner_id = actor OR EXISTS (
        SELECT 1 FROM clearance.document_editor e
        WHERE (e.workspace_id, e.document_id, e.user_id) = (w, d, actor)
      ))
      AND clearance.can_publish_to(w, actor, draft.everyone, draft.team_ids)
      AND (p.version_id IS NULL OR clearance.can_publish_to(w, actor, p.everyone, p.team_ids))
  )
$$;
--> statement-breakpoint
CREATE FUNCTION clearance.claim_index_job()
RETURNS TABLE (workspace_id uuid, document_id uuid, version_id uuid, lease_token uuid, blocks jsonb, format text)
LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path = pg_catalog AS $$
  WITH next_job AS (
    SELECT j.workspace_id, j.document_id, j.version_id FROM clearance.index_job j
    WHERE j.status = 'queued' OR (j.status = 'indexing' AND j.lease_until <= clock_timestamp())
    ORDER BY j.created_at, j.version_id LIMIT 1 FOR UPDATE SKIP LOCKED
  ), leased AS (
    UPDATE clearance.index_job j
      SET status = 'indexing', lease_token = gen_random_uuid(), lease_until = clock_timestamp() + interval '45 seconds'
      FROM next_job n WHERE (j.workspace_id, j.document_id, j.version_id) = (n.workspace_id, n.document_id, n.version_id)
      RETURNING j.workspace_id, j.document_id, j.version_id, j.lease_token, j.requested_by
  )
  SELECT l.workspace_id, l.document_id, l.version_id, l.lease_token,
    CASE WHEN clearance.index_authorized(l.workspace_id, l.document_id, l.requested_by) THEN v.blocks END, v.format
  FROM leased l JOIN clearance.document_version v
  ON (v.workspace_id, v.document_id, v.id) = (l.workspace_id, l.document_id, l.version_id)
$$;
--> statement-breakpoint
CREATE FUNCTION clearance.finish_index_job(w uuid, d uuid, v uuid, token uuid, failure_code text, passages jsonb)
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
        array_to_string(p.heading_path, ' ') || ' ' || p.body, p.embedding::public.vector(32), 'local-sha256-v1'
      FROM jsonb_to_recordset(passages) AS p(ordinal integer, heading_path text[], paragraph_ids text[], body text, embedding text);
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
--> statement-breakpoint
REVOKE ALL ON FUNCTION clearance.can_read_publication(uuid, uuid, uuid), clearance.can_edit_document(uuid, uuid),
  clearance.can_publish_to(uuid, text, boolean, uuid[]), clearance.can_create_document(),
  clearance.document_choices(uuid), clearance.save_document(uuid, integer, text, text, text, date, boolean, uuid[], text, text[]),
  clearance.change_publication(uuid, integer, text, jsonb), clearance.claim_index_job(),
  clearance.index_authorized(uuid, uuid, text),
  clearance.finish_index_job(uuid, uuid, uuid, uuid, text, jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION clearance.can_read_publication(uuid, uuid, uuid), clearance.can_edit_document(uuid, uuid),
  clearance.can_create_document(), clearance.document_choices(uuid),
  clearance.save_document(uuid, integer, text, text, text, date, boolean, uuid[], text, text[]),
  clearance.change_publication(uuid, integer, text, jsonb) TO clearance_app;
GRANT USAGE ON SCHEMA clearance TO clearance_indexer;
GRANT EXECUTE ON FUNCTION clearance.claim_index_job(),
  clearance.finish_index_job(uuid, uuid, uuid, uuid, text, jsonb) TO clearance_indexer;
