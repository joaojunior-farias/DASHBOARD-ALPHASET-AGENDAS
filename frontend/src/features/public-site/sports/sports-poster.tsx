"use client";
import { useEffect, useId, useRef, useState } from "react";
import { Download, Expand, X } from "lucide-react";
import { RaceRegistration } from "./sports-registration";
import type { SiteCalendarEvent } from "../shared/company-model";
export function RacePoster({ event, phone }: { event: SiteCalendarEvent; phone: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="race-view-poster" onClick={() => setOpen(true)}>
        <Expand size={16} />
        Ver cartaz
      </button>
      {open && <PosterDialog event={event} phone={phone} close={() => setOpen(false)} />}
    </>
  );
}
function PosterDialog({
  event,
  phone,
  close,
}: {
  event: SiteCalendarEvent;
  phone: string;
  close: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null),
    titleId = useId();
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  useEffect(() => {
    const node = dialog.current;
    node?.showModal();
    return () => node?.close();
  }, []);
  async function download() {
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/site/cartaz?id=${encodeURIComponent(event.id)}`);
      if (!response.ok) throw new Error("Não foi possível baixar o cartaz. Tente novamente.");
      const blob = await response.blob(),
        url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download =
        response.headers.get("content-disposition")?.match(/filename="([^"]+)"/)?.[1] ||
        "cartaz-evento.jpg";
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Não foi possível baixar o cartaz.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <dialog
      ref={dialog}
      className="race-poster-dialog"
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div className="race-poster-content">
        <header>
          <h2 id={titleId}>{event.title}</h2>
          <button type="button" aria-label="Fechar cartaz" onClick={close} autoFocus>
            <X size={24} />
          </button>
        </header>
        <img
          src={event.coverUrl}
          alt={`Cartaz completo de ${event.title}`}
          referrerPolicy="no-referrer"
        />
        <footer>
          <button
            type="button"
            className="race-poster-download"
            disabled={busy}
            onClick={() => void download()}
          >
            <Download size={18} />
            {busy ? "Baixando…" : "Baixar cartaz"}
          </button>
          <RaceRegistration event={event} phone={phone} />
          {error && <p role="alert">{error}</p>}
        </footer>
      </div>
    </dialog>
  );
}
