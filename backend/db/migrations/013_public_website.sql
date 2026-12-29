CREATE TABLE site_assets (
  id uuid PRIMARY KEY,
  mime text NOT NULL CHECK (mime IN ('image/webp', 'image/jpeg', 'image/png')),
  content bytea NOT NULL CHECK (octet_length(content) BETWEEN 12 AND 2097152),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE site_entries (
  id uuid PRIMARY KEY,
  segment text NOT NULL CHECK (segment IN ('sports', 'studio')),
  title text NOT NULL,
  event_date date NOT NULL,
  city text NOT NULL DEFAULT '',
  category text NOT NULL DEFAULT '',
  external_url text NOT NULL,
  cover_asset_id uuid REFERENCES site_assets(id),
  cover_remote_url text NOT NULL DEFAULT '',
  published boolean NOT NULL DEFAULT false,
  featured boolean NOT NULL DEFAULT false,
  sort_order integer NOT NULL DEFAULT 0,
  version integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX site_entries_public ON site_entries(published, segment, event_date DESC);
CREATE TABLE site_configuration (
  id text PRIMARY KEY CHECK (id = 'main'),
  content jsonb NOT NULL,
  version integer NOT NULL DEFAULT 1
);
