ALTER TABLE dashboard_users ADD COLUMN permissions text[] NOT NULL DEFAULT ARRAY['agenda','clients']::text[];
ALTER TABLE dashboard_users ADD CONSTRAINT dashboard_permissions_known CHECK (permissions <@ ARRAY['agenda','clients','site']::text[]);
CREATE TABLE dashboard_sessions (
 token_hash text PRIMARY KEY, role text NOT NULL CHECK(role IN ('master','operator')), subject text NOT NULL,
 credential_version integer NOT NULL DEFAULT 1, credential_stamp text NOT NULL,
 expires_at timestamptz NOT NULL, last_seen_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX dashboard_sessions_subject ON dashboard_sessions(subject);
CREATE INDEX dashboard_sessions_expiry ON dashboard_sessions(expires_at);
CREATE TABLE registration_invites (
 token_hash text PRIMARY KEY, expires_at timestamptz NOT NULL, used_at timestamptz,
 email text NOT NULL DEFAULT '', only_selected_events boolean NOT NULL DEFAULT false
);
CREATE TABLE auth_limits (key text PRIMARY KEY, count integer NOT NULL, expires_at timestamptz NOT NULL);
CREATE INDEX auth_limits_expiry ON auth_limits(expires_at);
CREATE TABLE security_audit (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), action text NOT NULL, actor text NOT NULL,
 target text NOT NULL DEFAULT '', created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX security_audit_date ON security_audit(created_at DESC);
CREATE TABLE admin_factors (
 subject text PRIMARY KEY, secret_ciphertext text NOT NULL, recovery_hashes text[] NOT NULL,
 last_counter integer NOT NULL DEFAULT 0
);
CREATE TABLE admin_challenges (
 token_hash text PRIMARY KEY, subject text NOT NULL UNIQUE, payload jsonb NOT NULL, expires_at timestamptz NOT NULL
);
-- Existing administrative cookies are intentionally invalidated. Existing photographers remain registered.
DELETE FROM settings WHERE key = 'team-invite';
