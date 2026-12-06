ALTER TABLE photographers ADD COLUMN only_selected_events boolean NOT NULL DEFAULT false;
ALTER TABLE events
  ADD COLUMN audience text NOT NULL DEFAULT 'team' CHECK (audience IN ('team', 'selected')),
  ADD COLUMN audience_version integer NOT NULL DEFAULT 1;

CREATE TABLE event_recipients (
  event_id uuid NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  photographer_id uuid NOT NULL REFERENCES photographers(id) ON DELETE CASCADE,
  PRIMARY KEY (event_id, photographer_id)
);
CREATE INDEX event_recipients_photographer ON event_recipients(photographer_id, event_id);

UPDATE calendar_options SET code = 'completed'
WHERE kind = 'status' AND name = 'Concluído' AND code IS NULL
  AND NOT EXISTS (SELECT 1 FROM calendar_options WHERE code = 'completed');
INSERT INTO calendar_options(kind, name, code, color)
SELECT 'status', 'Concluído', 'completed', 'purple'
WHERE NOT EXISTS (SELECT 1 FROM calendar_options WHERE code = 'completed');
