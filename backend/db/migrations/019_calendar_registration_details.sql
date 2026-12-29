-- Campos opcionais preservam os eventos existentes; inscrições continuam abertas por padrão.
ALTER TABLE site_calendar_events
  ADD COLUMN kit_price_cents integer CHECK (kit_price_cents BETWEEN 0 AND 99999999),
  ADD COLUMN organizer text NOT NULL DEFAULT '',
  ADD COLUMN registration_status text NOT NULL DEFAULT 'open'
    CHECK (registration_status IN ('open', 'soon'));

ALTER TABLE site_calendar_events DROP CONSTRAINT site_calendar_events_whatsapp_check;
ALTER TABLE site_calendar_events ADD CONSTRAINT site_calendar_events_whatsapp_check
  CHECK (whatsapp ~ '^[0-9]{10,15}$' OR (registration_status = 'soon' AND whatsapp = ''));
