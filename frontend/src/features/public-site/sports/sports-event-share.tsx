"use client";
import { Share2 } from "lucide-react";
import { useState } from "react";
import type { SiteCalendarEvent } from "../shared/company-model";
import { calendarEventPath, dateLabel } from "./sports-calendar-model";
import { shareEventLink } from "./sports-sharing-model";

export function RaceEventShare({
  event,
  calendarPath,
}: {
  event: SiteCalendarEvent;
  calendarPath: string;
}) {
  const [busy, setBusy] = useState(false),
    [message, setMessage] = useState(""),
    [manualLink, setManualLink] = useState("");
  async function copy() {
    if (!manualLink || busy) return;
    setBusy(true);
    try {
      if (!navigator.clipboard?.writeText) throw new Error("clipboard unavailable");
      await navigator.clipboard.writeText(manualLink);
      setMessage("Link do evento copiado.");
    } catch {
      setMessage("Selecione e copie o link abaixo para compartilhar este evento.");
    } finally {
      setBusy(false);
    }
  }
  async function share() {
    if (busy) return;
    const url = new URL(calendarEventPath(calendarPath, event.id), window.location.origin).href;
    setBusy(true);
    setMessage("");
    setManualLink("");
    try {
      const result = await shareEventLink(
        { title: event.title, text: `${event.title} • ${dateLabel(event.eventDate)}`, url },
        navigator,
      );
      if (result === "copy") {
        setManualLink(url);
        setMessage("Copie o link para compartilhar este evento.");
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button
        type="button"
        className="race-share-event"
        disabled={busy}
        onClick={() => void share()}
      >
        <Share2 size={16} />
        {busy ? "Abrindo…" : "Compartilhar"}
      </button>
      {message && (
        <div className="race-share-feedback">
          <p role="status">{message}</p>
          {manualLink && (
            <button type="button" disabled={busy} onClick={() => void copy()}>
              Copiar link
            </button>
          )}
          {manualLink && (
            <input
              aria-label="Link deste evento"
              readOnly
              value={manualLink}
              onFocus={(event) => event.currentTarget.select()}
            />
          )}
        </div>
      )}
    </>
  );
}
