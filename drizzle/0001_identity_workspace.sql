CREATE TABLE "clearance"."auth_account" (
	"id" text PRIMARY KEY NOT NULL,
	"account_id" text NOT NULL,
	"provider_id" text NOT NULL,
	"user_id" text NOT NULL,
	"access_token" text,
	"refresh_token" text,
	"id_token" text,
	"access_token_expires_at" timestamp with time zone,
	"refresh_token_expires_at" timestamp with time zone,
	"scope" text,
	"password" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone NOT NULL,
	CONSTRAINT "auth_account_provider_id_account_id_unique" UNIQUE("provider_id","account_id")
);
--> statement-breakpoint
CREATE TABLE "clearance"."audit_event" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"actor_id" text NOT NULL,
	"operation" text NOT NULL,
	"details" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "clearance"."audit_event" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "clearance"."founder_admission" (
	"email" text PRIMARY KEY NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"consumed_at" timestamp with time zone,
	CONSTRAINT "founder_normalized_email" CHECK ("clearance"."founder_admission"."email" = lower("clearance"."founder_admission"."email"))
);
--> statement-breakpoint
ALTER TABLE "clearance"."founder_admission" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "clearance"."invitation" (
	"workspace_id" uuid NOT NULL,
	"id" uuid DEFAULT gen_random_uuid() NOT NULL,
	"email" text NOT NULL,
	"token_hash" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"consumed_at" timestamp with time zone,
	"revoked_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "invitation_workspace_id_id_pk" PRIMARY KEY("workspace_id","id"),
	CONSTRAINT "invitation_token_hash_unique" UNIQUE("token_hash"),
	CONSTRAINT "invite_normalized_email" CHECK ("clearance"."invitation"."email" = lower("clearance"."invitation"."email"))
);
--> statement-breakpoint
ALTER TABLE "clearance"."invitation" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "clearance"."membership" (
	"workspace_id" uuid NOT NULL,
	"user_id" text NOT NULL,
	"role" text DEFAULT 'member' NOT NULL,
	"publish_everyone" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "membership_workspace_id_user_id_pk" PRIMARY KEY("workspace_id","user_id"),
	CONSTRAINT "membership_role" CHECK ("clearance"."membership"."role" in ('owner', 'admin', 'member'))
);
--> statement-breakpoint
ALTER TABLE "clearance"."membership" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "clearance"."publisher_team" (
	"workspace_id" uuid NOT NULL,
	"team_id" uuid NOT NULL,
	"user_id" text NOT NULL,
	CONSTRAINT "publisher_team_workspace_id_team_id_user_id_pk" PRIMARY KEY("workspace_id","team_id","user_id")
);
--> statement-breakpoint
ALTER TABLE "clearance"."publisher_team" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "clearance"."auth_session" (
	"id" text PRIMARY KEY NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"token" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone NOT NULL,
	"ip_address" text,
	"user_agent" text,
	"user_id" text NOT NULL,
	CONSTRAINT "auth_session_token_unique" UNIQUE("token")
);
--> statement-breakpoint
CREATE TABLE "clearance"."team" (
	"workspace_id" uuid NOT NULL,
	"id" uuid DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "team_workspace_id_id_pk" PRIMARY KEY("workspace_id","id")
);
--> statement-breakpoint
ALTER TABLE "clearance"."team" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "clearance"."team_member" (
	"workspace_id" uuid NOT NULL,
	"team_id" uuid NOT NULL,
	"user_id" text NOT NULL,
	CONSTRAINT "team_member_workspace_id_team_id_user_id_pk" PRIMARY KEY("workspace_id","team_id","user_id")
);
--> statement-breakpoint
ALTER TABLE "clearance"."team_member" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "clearance"."auth_user" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"email_verified" boolean DEFAULT false NOT NULL,
	"image" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "auth_user_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "clearance"."auth_verification" (
	"id" text PRIMARY KEY NOT NULL,
	"identifier" text NOT NULL,
	"value" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "clearance"."workspace" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "clearance"."workspace" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "clearance"."auth_account" ADD CONSTRAINT "auth_account_user_id_auth_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "clearance"."auth_user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "clearance"."audit_event" ADD CONSTRAINT "audit_event_workspace_id_workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "clearance"."workspace"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "clearance"."audit_event" ADD CONSTRAINT "audit_event_actor_id_auth_user_id_fk" FOREIGN KEY ("actor_id") REFERENCES "clearance"."auth_user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "clearance"."invitation" ADD CONSTRAINT "invitation_workspace_id_workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "clearance"."workspace"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "clearance"."membership" ADD CONSTRAINT "membership_workspace_id_workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "clearance"."workspace"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "clearance"."membership" ADD CONSTRAINT "membership_user_id_auth_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "clearance"."auth_user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "clearance"."publisher_team" ADD CONSTRAINT "publisher_team_workspace_id_team_id_team_workspace_id_id_fk" FOREIGN KEY ("workspace_id","team_id") REFERENCES "clearance"."team"("workspace_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "clearance"."publisher_team" ADD CONSTRAINT "publisher_team_workspace_id_user_id_membership_workspace_id_user_id_fk" FOREIGN KEY ("workspace_id","user_id") REFERENCES "clearance"."membership"("workspace_id","user_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "clearance"."auth_session" ADD CONSTRAINT "auth_session_user_id_auth_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "clearance"."auth_user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "clearance"."team" ADD CONSTRAINT "team_workspace_id_workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "clearance"."workspace"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "clearance"."team_member" ADD CONSTRAINT "team_member_workspace_id_team_id_team_workspace_id_id_fk" FOREIGN KEY ("workspace_id","team_id") REFERENCES "clearance"."team"("workspace_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "clearance"."team_member" ADD CONSTRAINT "team_member_workspace_id_user_id_membership_workspace_id_user_id_fk" FOREIGN KEY ("workspace_id","user_id") REFERENCES "clearance"."membership"("workspace_id","user_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "auth_account_user_id_index" ON "clearance"."auth_account" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "audit_event_workspace_id_created_at_index" ON "clearance"."audit_event" USING btree ("workspace_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "one_open_invite" ON "clearance"."invitation" USING btree ("workspace_id","email") WHERE "clearance"."invitation"."consumed_at" is null and "clearance"."invitation"."revoked_at" is null;--> statement-breakpoint
CREATE INDEX "membership_user_id_index" ON "clearance"."membership" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "membership_workspace_id_index" ON "clearance"."membership" USING btree ("workspace_id") WHERE "clearance"."membership"."role" = 'owner';--> statement-breakpoint
CREATE INDEX "auth_session_user_id_index" ON "clearance"."auth_session" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "team_workspace_name" ON "clearance"."team" USING btree ("workspace_id",lower("name"));--> statement-breakpoint
CREATE INDEX "auth_verification_identifier_index" ON "clearance"."auth_verification" USING btree ("identifier");
--> statement-breakpoint
-- Identity tables belong to Better Auth. All workspace tables below use RLS.
GRANT SELECT, INSERT, UPDATE, DELETE ON clearance.auth_user, clearance.auth_session,
  clearance.auth_account, clearance.auth_verification TO clearance_app;
GRANT SELECT ON clearance.workspace, clearance.membership, clearance.team,
  clearance.team_member, clearance.publisher_team, clearance.audit_event TO clearance_app;
GRANT SELECT (workspace_id, id, email, expires_at, consumed_at, revoked_at, created_at),
  INSERT (workspace_id, email, token_hash, expires_at), UPDATE (revoked_at)
  ON clearance.invitation TO clearance_app;
GRANT UPDATE (publish_everyone), DELETE ON clearance.membership TO clearance_app;
GRANT INSERT ON clearance.team, clearance.team_member, clearance.publisher_team,
  clearance.audit_event TO clearance_app;
GRANT DELETE ON clearance.team_member, clearance.publisher_team TO clearance_app;
--> statement-breakpoint
CREATE FUNCTION clearance.actor_id() RETURNS text
LANGUAGE sql STABLE SET search_path = pg_catalog
AS $$ SELECT nullif(current_setting('clearance.actor', true), '') $$;
--> statement-breakpoint
CREATE FUNCTION clearance.workspace_id() RETURNS uuid
LANGUAGE sql STABLE SET search_path = pg_catalog
AS $$ SELECT nullif(current_setting('clearance.workspace', true), '')::uuid $$;
--> statement-breakpoint
-- Deliberately reads membership as its owner, avoiding recursive membership policies.
CREATE FUNCTION clearance.workspace_role() RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog
AS $$
  SELECT role FROM clearance.membership
  WHERE workspace_id = clearance.workspace_id() AND user_id = clearance.actor_id()
$$;
--> statement-breakpoint
CREATE FUNCTION clearance.can_manage() RETURNS boolean
LANGUAGE sql STABLE SET search_path = pg_catalog
AS $$ SELECT coalesce(clearance.workspace_role() IN ('owner', 'admin'), false) $$;
--> statement-breakpoint
CREATE POLICY workspace_read ON clearance.workspace FOR SELECT TO clearance_app
  USING (id = clearance.workspace_id() AND clearance.workspace_role() IS NOT NULL);
CREATE POLICY membership_read ON clearance.membership FOR SELECT TO clearance_app
  USING (workspace_id = clearance.workspace_id() AND clearance.workspace_role() IS NOT NULL
    AND (user_id = clearance.actor_id() OR clearance.can_manage()));
CREATE POLICY membership_publish ON clearance.membership FOR UPDATE TO clearance_app
  USING (workspace_id = clearance.workspace_id() AND clearance.can_manage())
  WITH CHECK (workspace_id = clearance.workspace_id() AND clearance.can_manage());
CREATE POLICY membership_remove ON clearance.membership FOR DELETE TO clearance_app
  USING (workspace_id = clearance.workspace_id() AND
    (role = 'member' AND clearance.can_manage()
      OR role = 'admin' AND clearance.workspace_role() = 'owner'));
--> statement-breakpoint
CREATE POLICY team_read ON clearance.team FOR SELECT TO clearance_app
  USING (workspace_id = clearance.workspace_id() AND clearance.workspace_role() IS NOT NULL
    AND (clearance.can_manage() OR EXISTS (SELECT 1 FROM clearance.team_member tm
      WHERE tm.workspace_id = team.workspace_id AND tm.team_id = team.id AND tm.user_id = clearance.actor_id())));
CREATE POLICY team_create ON clearance.team FOR INSERT TO clearance_app
  WITH CHECK (workspace_id = clearance.workspace_id() AND clearance.can_manage());
CREATE POLICY team_member_read ON clearance.team_member FOR SELECT TO clearance_app
  USING (workspace_id = clearance.workspace_id() AND clearance.workspace_role() IS NOT NULL
    AND (clearance.can_manage() OR user_id = clearance.actor_id()));
CREATE POLICY team_member_add ON clearance.team_member FOR INSERT TO clearance_app
  WITH CHECK (workspace_id = clearance.workspace_id() AND clearance.can_manage());
CREATE POLICY team_member_remove ON clearance.team_member FOR DELETE TO clearance_app
  USING (workspace_id = clearance.workspace_id() AND clearance.can_manage());
CREATE POLICY publisher_team_read ON clearance.publisher_team FOR SELECT TO clearance_app
  USING (workspace_id = clearance.workspace_id() AND clearance.workspace_role() IS NOT NULL
    AND (clearance.can_manage() OR user_id = clearance.actor_id()));
CREATE POLICY publisher_team_add ON clearance.publisher_team FOR INSERT TO clearance_app
  WITH CHECK (workspace_id = clearance.workspace_id() AND clearance.can_manage());
CREATE POLICY publisher_team_remove ON clearance.publisher_team FOR DELETE TO clearance_app
  USING (workspace_id = clearance.workspace_id() AND clearance.can_manage());
--> statement-breakpoint
CREATE POLICY invitation_read ON clearance.invitation FOR SELECT TO clearance_app
  USING (workspace_id = clearance.workspace_id() AND clearance.can_manage());
CREATE POLICY invitation_issue ON clearance.invitation FOR INSERT TO clearance_app
  WITH CHECK (workspace_id = clearance.workspace_id() AND clearance.can_manage()
    AND consumed_at IS NULL AND revoked_at IS NULL);
CREATE POLICY invitation_revoke ON clearance.invitation FOR UPDATE TO clearance_app
  USING (workspace_id = clearance.workspace_id() AND clearance.can_manage()
    AND consumed_at IS NULL AND revoked_at IS NULL)
  WITH CHECK (workspace_id = clearance.workspace_id() AND clearance.can_manage() AND revoked_at IS NOT NULL);
CREATE POLICY audit_read ON clearance.audit_event FOR SELECT TO clearance_app
  USING (workspace_id = clearance.workspace_id() AND clearance.can_manage());
CREATE POLICY audit_append ON clearance.audit_event FOR INSERT TO clearance_app
  WITH CHECK (workspace_id = clearance.workspace_id() AND actor_id = clearance.actor_id() AND clearance.can_manage());
--> statement-breakpoint
CREATE FUNCTION clearance.can_register(candidate_email text, candidate_token uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog
AS $$
  SELECT EXISTS (
    SELECT 1 FROM clearance.founder_admission
    WHERE email = candidate_email AND expires_at > statement_timestamp() AND consumed_at IS NULL
      AND candidate_token IS NULL
  ) OR EXISTS (
    SELECT 1 FROM clearance.invitation
    WHERE email = candidate_email AND expires_at > statement_timestamp()
      AND token_hash = encode(sha256(convert_to(candidate_token::text, 'UTF8')), 'hex')
      AND consumed_at IS NULL AND revoked_at IS NULL
  )
$$;
--> statement-breakpoint
CREATE FUNCTION clearance.can_found_workspace() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog
AS $$
  SELECT EXISTS (
    SELECT 1 FROM clearance.founder_admission a JOIN clearance.auth_user u ON u.email = a.email
    WHERE u.id = clearance.actor_id() AND u.email_verified
      AND a.consumed_at IS NULL AND a.expires_at > statement_timestamp()
  )
$$;
--> statement-breakpoint
CREATE FUNCTION clearance.my_workspaces() RETURNS TABLE (id uuid, name text, role text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog
AS $$
  SELECT w.id, w.name, m.role FROM clearance.membership m JOIN clearance.workspace w ON w.id = m.workspace_id
  WHERE m.user_id = clearance.actor_id() ORDER BY lower(w.name), w.id
$$;
--> statement-breakpoint
CREATE FUNCTION clearance.member_directory() RETURNS TABLE (id text, name text, email text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog
AS $$
  SELECT u.id, u.name, u.email
  FROM clearance.membership m JOIN clearance.auth_user u ON u.id = m.user_id
  WHERE m.workspace_id = clearance.workspace_id() AND clearance.can_manage()
$$;
--> statement-breakpoint
CREATE FUNCTION clearance.create_workspace(workspace_name text) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog
AS $$
DECLARE
  created_workspace uuid;
  verified_email text;
BEGIN
  IF workspace_name IS NULL OR char_length(btrim(workspace_name)) NOT BETWEEN 1 AND 80 THEN
    RETURN NULL;
  END IF;
  UPDATE clearance.founder_admission a SET consumed_at = clock_timestamp()
  FROM clearance.auth_user u
  WHERE u.id = clearance.actor_id() AND u.email_verified AND a.email = u.email
    AND a.consumed_at IS NULL AND a.expires_at > clock_timestamp()
  RETURNING a.email INTO verified_email;
  IF verified_email IS NULL THEN RETURN NULL; END IF;

  INSERT INTO clearance.workspace (name) VALUES (btrim(workspace_name)) RETURNING id INTO created_workspace;
  INSERT INTO clearance.membership (workspace_id, user_id, role)
    VALUES (created_workspace, clearance.actor_id(), 'owner');
  INSERT INTO clearance.audit_event (workspace_id, actor_id, operation, details)
    VALUES (created_workspace, clearance.actor_id(), 'workspace.created', '{}');
  RETURN created_workspace;
END
$$;
--> statement-breakpoint
CREATE FUNCTION clearance.accept_invitation(candidate_token uuid) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog
AS $$
DECLARE
  target_workspace uuid;
  target_invitation uuid;
  verified_email text;
BEGIN
  SELECT u.email INTO verified_email FROM clearance.auth_user u
    WHERE u.id = clearance.actor_id() AND u.email_verified;
  IF verified_email IS NULL THEN RETURN NULL; END IF;

  SELECT i.workspace_id, i.id INTO target_workspace, target_invitation FROM clearance.invitation i
    WHERE i.token_hash = encode(sha256(convert_to(candidate_token::text, 'UTF8')), 'hex')
      AND i.email = verified_email AND i.consumed_at IS NULL AND i.revoked_at IS NULL
      AND i.expires_at > clock_timestamp();
  IF target_invitation IS NULL THEN RETURN NULL; END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended(target_workspace::text, 0));
  UPDATE clearance.invitation i SET consumed_at = clock_timestamp()
    WHERE i.workspace_id = target_workspace AND i.id = target_invitation AND i.consumed_at IS NULL
      AND i.revoked_at IS NULL AND i.expires_at > clock_timestamp();
  IF NOT FOUND THEN RETURN NULL; END IF;

  INSERT INTO clearance.membership (workspace_id, user_id) VALUES (target_workspace, clearance.actor_id())
    ON CONFLICT (workspace_id, user_id) DO NOTHING;
  INSERT INTO clearance.audit_event (workspace_id, actor_id, operation, details)
    VALUES (target_workspace, clearance.actor_id(), 'invitation.accepted', jsonb_build_object('invitationId', target_invitation));
  RETURN target_workspace;
END
$$;
--> statement-breakpoint
CREATE FUNCTION clearance.change_member_role(target_user text, new_role text) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog
AS $$
BEGIN
  IF clearance.workspace_role() IS DISTINCT FROM 'owner' OR new_role IS NULL
    OR new_role NOT IN ('member', 'admin') THEN RETURN false; END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended(clearance.workspace_id()::text, 0));
  UPDATE clearance.membership m SET role = new_role
    WHERE m.workspace_id = clearance.workspace_id() AND m.user_id = target_user
      AND m.role <> 'owner' AND m.role <> new_role;
  IF NOT FOUND THEN RETURN false; END IF;

  INSERT INTO clearance.audit_event (workspace_id, actor_id, operation, details)
    VALUES (clearance.workspace_id(), clearance.actor_id(), 'membership.role_changed',
      jsonb_build_object('userId', target_user, 'role', new_role));
  RETURN true;
END
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION clearance.actor_id(), clearance.workspace_id(), clearance.workspace_role(),
  clearance.can_manage(), clearance.can_register(text, uuid), clearance.can_found_workspace(),
  clearance.my_workspaces(), clearance.member_directory(), clearance.create_workspace(text),
  clearance.accept_invitation(uuid), clearance.change_member_role(text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION clearance.actor_id(), clearance.workspace_id(), clearance.workspace_role(),
  clearance.can_manage(), clearance.can_register(text, uuid), clearance.can_found_workspace(),
  clearance.my_workspaces(), clearance.member_directory(), clearance.create_workspace(text),
  clearance.accept_invitation(uuid), clearance.change_member_role(text, text) TO clearance_app;
