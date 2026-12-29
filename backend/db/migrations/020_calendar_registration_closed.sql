-- Encerrar inscrições não encerra o evento nem bloqueia as artes Eu Vou.
ALTER TABLE site_calendar_events DROP CONSTRAINT site_calendar_events_registration_status_check;
ALTER TABLE site_calendar_events ADD CONSTRAINT site_calendar_events_registration_status_check
  CHECK (registration_status IN ('open', 'soon', 'closed'));
ALTER TABLE site_calendar_events DROP CONSTRAINT site_calendar_events_whatsapp_check;
ALTER TABLE site_calendar_events ADD CONSTRAINT site_calendar_events_whatsapp_check
  CHECK (whatsapp ~ '^[0-9]{10,15}$' OR (registration_status IN ('soon', 'closed') AND whatsapp = ''));
