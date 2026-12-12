-- Workspace settings: rename, ownership transfer and daily usage visibility.
-- The owner who creates a workspace can publish the first document without a
-- separate self-grant; delegated publishing remains an explicit membership change.
CREATE OR REPLACE FUNCTION clearance.create_workspace(workspace_name text) RETURNS uuid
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
  INSERT INTO clearance.membership (workspace_id, user_id, role, publish_everyone)
    VALUES (created_workspace, clearance.actor_id(), 'owner', true);
  INSERT INTO clearance.audit_event (workspace_id, actor_id, operation, details)
    VALUES (created_workspace, clearance.actor_id(), 'workspace.created', '{}');
  RETURN created_workspace;
END
$$;
--> statement-breakpoint

-- One source of truth for the UTC day ledger limits.
CREATE FUNCTION clearance.ai_limits() RETURNS TABLE (workspace_limit integer, global_limit integer)
LANGUAGE sql IMMUTABLE SET search_path = pg_catalog
AS $$ SELECT 360, 1200 $$;
--> statement-breakpoint

CREATE OR REPLACE FUNCTION clearance.charge_ai(w uuid, cost integer)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE
  today date := (clock_timestamp() AT TIME ZONE 'UTC')::date;
  limits record;
BEGIN
  SELECT * INTO limits FROM clearance.ai_limits();
  PERFORM pg_advisory_xact_lock(hashtextextended('clearance.ai_usage', 0));
  DELETE FROM clearance.ai_usage WHERE day < today - 7;
  IF EXISTS (SELECT 1 FROM clearance.ai_usage WHERE day = today AND (
    (workspace_id IS NULL AND credits + cost > limits.global_limit) OR
    (workspace_id = w AND credits + cost > limits.workspace_limit)
  )) THEN RETURN false; END IF;
  INSERT INTO clearance.ai_usage (day, workspace_id, credits)
    VALUES (today, NULL, cost), (today, w, cost)
    ON CONFLICT ON CONSTRAINT ai_usage_scope
    DO UPDATE SET credits = ai_usage.credits + excluded.credits;
  RETURN true;
END
$$;
--> statement-breakpoint

-- Managers see the current workspace and shared daily ledger without direct
-- access to the usage table. Members receive no row.
CREATE FUNCTION clearance.usage_summary()
RETURNS TABLE (workspace_credits integer, workspace_limit integer, global_credits integer, global_limit integer)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog
AS $$
  SELECT
    coalesce((SELECT u.credits FROM clearance.ai_usage u
      WHERE u.day = (clock_timestamp() AT TIME ZONE 'UTC')::date
        AND u.workspace_id = clearance.workspace_id()), 0),
    l.workspace_limit,
    coalesce((SELECT u.credits FROM clearance.ai_usage u
      WHERE u.day = (clock_timestamp() AT TIME ZONE 'UTC')::date
        AND u.workspace_id IS NULL), 0),
    l.global_limit
  FROM clearance.ai_limits() l
  WHERE clearance.can_manage()
$$;
--> statement-breakpoint

CREATE FUNCTION clearance.rename_workspace(new_name text) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog
AS $$
DECLARE
  w uuid := clearance.workspace_id();
  cleaned text := btrim(new_name);
BEGIN
  IF clearance.can_manage() IS NOT TRUE OR cleaned IS NULL
    OR char_length(cleaned) NOT BETWEEN 1 AND 80 THEN RETURN false; END IF;
  UPDATE clearance.workspace SET name = cleaned WHERE id = w AND name <> cleaned;
  IF FOUND THEN
    INSERT INTO clearance.audit_event (workspace_id, actor_id, operation, details)
      VALUES (w, clearance.actor_id(), 'workspace.renamed', jsonb_build_object('name', cleaned));
  END IF;
  RETURN true;
END
$$;
--> statement-breakpoint

-- The current owner becomes an admin so the workspace keeps an administrator.
-- The partial unique owner index requires demoting before promoting.
CREATE FUNCTION clearance.transfer_ownership(target_user text) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog
AS $$
DECLARE
  w uuid := clearance.workspace_id();
  actor text := clearance.actor_id();
BEGIN
  IF clearance.workspace_role() IS DISTINCT FROM 'owner' OR target_user IS NULL
    OR target_user = actor THEN RETURN false; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(w::text, 0));
  IF clearance.workspace_role() IS DISTINCT FROM 'owner' THEN RETURN false; END IF;
  IF NOT EXISTS (SELECT 1 FROM clearance.membership
    WHERE workspace_id = w AND user_id = target_user AND role <> 'owner') THEN RETURN false; END IF;
  UPDATE clearance.membership SET role = 'admin'
    WHERE workspace_id = w AND user_id = actor AND role = 'owner';
  UPDATE clearance.membership SET role = 'owner'
    WHERE workspace_id = w AND user_id = target_user AND role <> 'owner';
  IF NOT FOUND THEN RAISE EXCEPTION 'ownership transfer failed'; END IF;
  INSERT INTO clearance.audit_event (workspace_id, actor_id, operation, details)
    VALUES (w, actor, 'workspace.ownership_transferred',
      jsonb_build_object('userId', target_user, 'previousOwnerId', actor));
  RETURN true;
END
$$;
--> statement-breakpoint

REVOKE ALL ON FUNCTION clearance.ai_limits(), clearance.usage_summary(),
  clearance.rename_workspace(text), clearance.transfer_ownership(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION clearance.usage_summary(), clearance.rename_workspace(text),
  clearance.transfer_ownership(text) TO clearance_app;
