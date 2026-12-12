-- The demo app role is a separate, read-only runtime role. The existing RLS
-- policies target the customer app role, so the demo role needs its own read
-- policies on the synthetic tables it can reach. The customer database does
-- not have the demo role, so this block is a no-op there.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'clearance_demo_app') THEN
    EXECUTE 'CREATE POLICY workspace_demo_read ON clearance.workspace FOR SELECT TO clearance_demo_app USING (id = clearance.workspace_id() AND clearance.workspace_role() IS NOT NULL)';
    EXECUTE 'CREATE POLICY team_demo_read ON clearance.team FOR SELECT TO clearance_demo_app USING (workspace_id = clearance.workspace_id() AND clearance.workspace_role() IS NOT NULL AND (clearance.can_manage() OR EXISTS (SELECT 1 FROM clearance.team_member tm WHERE tm.workspace_id = team.workspace_id AND tm.team_id = team.id AND tm.user_id = clearance.actor_id())))';
    EXECUTE 'CREATE POLICY team_member_demo_read ON clearance.team_member FOR SELECT TO clearance_demo_app USING (workspace_id = clearance.workspace_id() AND clearance.workspace_role() IS NOT NULL AND (clearance.can_manage() OR user_id = clearance.actor_id()))';
    EXECUTE 'CREATE POLICY document_demo_read ON clearance.document FOR SELECT TO clearance_demo_app USING (clearance.can_read_publication(workspace_id, id) OR clearance.can_edit_document(workspace_id, id))';
    EXECUTE 'CREATE POLICY version_demo_read ON clearance.document_version FOR SELECT TO clearance_demo_app USING (clearance.can_read_publication(workspace_id, document_id, id) OR clearance.can_edit_document(workspace_id, document_id))';
    EXECUTE 'CREATE POLICY publication_demo_read ON clearance.document_publication FOR SELECT TO clearance_demo_app USING (clearance.can_read_publication(workspace_id, document_id, version_id))';
    EXECUTE 'CREATE POLICY passage_demo_read ON clearance.document_passage FOR SELECT TO clearance_demo_app USING (clearance.can_read_publication(workspace_id, document_id, version_id))';
    EXECUTE 'CREATE POLICY draft_demo_read ON clearance.document_draft FOR SELECT TO clearance_demo_app USING (clearance.can_edit_document(workspace_id, document_id))';
  END IF;
END
$$;
