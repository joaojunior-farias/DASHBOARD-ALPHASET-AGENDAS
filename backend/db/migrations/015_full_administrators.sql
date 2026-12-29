ALTER TABLE dashboard_users DROP CONSTRAINT dashboard_permissions_known;
ALTER TABLE dashboard_users ADD CONSTRAINT dashboard_permissions_known
  CHECK (permissions <@ ARRAY['agenda','clients','site','admin']::text[]);
