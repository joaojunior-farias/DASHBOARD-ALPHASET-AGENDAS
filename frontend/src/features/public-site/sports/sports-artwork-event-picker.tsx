"use client";
import { ChevronDown, X } from "lucide-react";
import { useId, useRef, useState } from "react";
import type { SiteCalendarEvent } from "@/features/public-site/shared/company-model";
import { dateLabel } from "./sports-calendar-model";

const searchable = (value: string) =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("pt-BR");

/** O seletor compartilhado entre celular e computador mostra quatro opções por vez e mantém todos os eventos pesquisáveis. */
export function ArtworkEventPicker({
  events,
  selected,
  onSelect,
}: {
  events: SiteCalendarEvent[];
  selected: SiteCalendarEvent;
  onSelect: (id: string) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null),
    titleId = useId();
  const [query, setQuery] = useState(""),
    [limit, setLimit] = useState(4);
  const results = events.filter((event) =>
    searchable(`${event.title} ${dateLabel(event.eventDate)}`).includes(searchable(query.trim())),
  );
  return (
    <div className="sport-artwork-event-picker">
      <span className="sport-artwork-event-label">Evento</span>
      <button
        className="sport-artwork-event-button"
        aria-label="Selecionar evento"
        aria-haspopup="dialog"
        onClick={() => {
          setQuery("");
          setLimit(4);
          dialog.current?.showModal();
        }}
      >
        <span>
          <strong>{selected.title}</strong>
          <time dateTime={selected.eventDate}>{dateLabel(selected.eventDate)}</time>
        </span>
        <ChevronDown size={18} />
      </button>
      <dialog
        ref={dialog}
        className="sport-artwork-event-dialog"
        aria-labelledby={titleId}
        onClick={(event) => {
          if (event.target === event.currentTarget) dialog.current?.close();
        }}
      >
        <header>
          <h2 id={titleId}>Selecione o evento</h2>
          <button aria-label="Fechar seleção de evento" onClick={() => dialog.current?.close()}>
            <X size={20} />
          </button>
        </header>
        <label>
          Buscar evento
          <input
            type="search"
            value={query}
            placeholder="Nome ou data do evento"
            onChange={(event) => {
              setQuery(event.target.value);
              setLimit(4);
            }}
          />
        </label>
        <div className="sport-artwork-event-options">
          {results.slice(0, limit).map((event) => (
            <button
              key={event.id}
              aria-pressed={event.id === selected.id}
              onClick={() => {
                onSelect(event.id);
                dialog.current?.close();
              }}
            >
              <strong>{event.title}</strong>
              <time dateTime={event.eventDate}>{dateLabel(event.eventDate)}</time>
            </button>
          ))}
          {!results.length && <p role="status">Nenhum evento encontrado.</p>}
        </div>
        {results.length > limit && (
          <button className="sport-artwork-event-more" onClick={() => setLimit(limit + 4)}>
            Mais eventos ({results.length - limit})
          </button>
        )}
      </dialog>
    </div>
  );
}
