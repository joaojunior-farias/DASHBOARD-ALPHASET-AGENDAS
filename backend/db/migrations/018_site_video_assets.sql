CREATE TABLE site_video_assets (
  id uuid PRIMARY KEY,
  mime text NOT NULL CHECK (mime IN ('video/mp4', 'video/webm')),
  content bytea NOT NULL CHECK (octet_length(content) BETWEEN 32 AND 100000000),
  created_at timestamptz NOT NULL DEFAULT now()
);
-- Keep seek requests from decompressing an entire video to read a small range.
ALTER TABLE site_video_assets ALTER COLUMN content SET STORAGE EXTERNAL;
