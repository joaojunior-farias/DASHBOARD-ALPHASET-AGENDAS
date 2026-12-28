ALTER TABLE site_entries ADD COLUMN availability text NOT NULL DEFAULT 'unknown' CHECK (availability IN ('available','pending','unknown'));
ALTER TABLE site_entries ADD COLUMN available_at timestamptz;
