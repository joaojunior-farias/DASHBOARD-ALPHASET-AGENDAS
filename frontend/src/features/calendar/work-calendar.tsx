"use client";

import { ArrowLeft, ArrowRight, Check, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import {
  calendarDays,
  calendarStatusId,
  datesInGrid,
  eventTimeLabel,
  weeklyLabel,
  type CalendarEvent,
} from "@/features/calendar/calendar-model";
import { ModalityPicker } from "@/features/calendar/modality-picker";
import { ClientPicker } from "@/features/calendar/client-picker";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { DistanceFields, EventForm, readDistances } from "@/features/agenda/agenda";
import { apiRequest, RequestError } from "@/lib/api-client";
import { useSubmit } from "@/hooks/use-submit";
import { Dialog } from "@/components/ui/dashboard-ui";
import {
  describeDate,
  isPastEvent,
  monthLabel,
  shiftMonth,
  suggestedPeriod,
  type EventDetails,
  type Sport,
} from "@/features/agenda/agenda-model";
import { useToday } from "@/hooks/use-today";

const colorLabels = {
  gray: "Cinza",
  blue: "Azul",
  orange: "Laranja",
  green: "Verde",
  purple: "Roxo",
  red: "Vermelho",
} as const;
type StatusColor = keyof typeof colorLabels;
const optionGroups = [
  { kind: "category", title: "Categorias", action: "Criar categoria" },
  { kind: "modality", title: "Modalidades", action: "Criar modalidade" },
  { kind: "status", title: "Status", action: "Criar status" },
  { kind: "work_type", title: "Tipos de trabalho", action: "Criar tipo de trabalho" },
] as const;
type OptionGroup = (typeof optionGroups)[number];
type CalendarOption = {
  id: string;
  kind: OptionGroup["kind"];
  name: string;
  code: string | null;
  parentId: string | null;
  color: StatusColor | null;
  cardSport: Sport | null;
};
type Editor = { kind: "editor"; id: string; date: string; event?: CalendarEvent };
type Panel =
  | Editor
  | { kind: "day"; date: string }
  | { kind: "card"; event: CalendarEvent }
  | { kind: "remove"; event: CalendarEvent };
type CalendarData = { options: CalendarOption[]; events: CalendarEvent[] };

export function WorkCalendar({ settings, statusId }: { settings: boolean; statusId?: string }) {
  const currentDate = useToday();
  const [month, setMonth] = useState(() => currentDate.slice(0, 7));
  const [loaded, setLoaded] = useState<(CalendarData & { month: string }) | null>(null);
  const [reload, setReload] = useState(0);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [panel, setPanel] = useState<Panel | null>(null);

  useEffect(() => {
    let active = true;
    void apiRequest<CalendarData>(undefined, `/api/calendario?mes=${month}`)
      .then((data) => {
        if (!active) return;
        setLoaded({ ...data, month });
        setError("");
      })
      .catch((cause: unknown) => {
        if (!active) return;
        if (cause instanceof RequestError && cause.status === 401)
          window.location.assign("/entrar");
        else
          setError(
            cause instanceof RequestError ? cause.message : "Falha ao carregar o calendário.",
          );
      });
    return () => {
      active = false;
    };
  }, [month, reload]);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(""), 4200);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const options = loaded?.options ?? [];
  const byId = new Map(options.map((option) => [option.id, option]));
  const statusOptions = loaded?.options.filter((option) => option.kind === "status");
  const activeStatus = statusOptions?.find((option) => option.id === statusId);
  const completedId = statusOptions?.find((option) => option.code === "completed")?.id;
  const monthEvents =
    loaded?.month === month
      ? loaded.events
          .map((event) => ({
            ...event,
            statusId: calendarStatusId(event, currentDate, completedId),
          }))
          .filter((event) => !statusId || event.statusId === statusId)
      : [];
  const byDate = calendarDays(month, monthEvents);

  function eventColor(event: CalendarEvent) {
    return isPastEvent(event, currentDate) ? "gray" : (byId.get(event.statusId)?.color ?? "gray");
  }

  function eventStatus(event: CalendarEvent) {
    const status = byId.get(event.statusId)?.name ?? "";
    return isPastEvent(event, currentDate) ? "Concluído" : status;
  }

  function selectMonth(value: string) {
    setError("");
    setMonth(value);
  }

  function newEvent(date: string) {
    setPanel({ kind: "editor", id: crypto.randomUUID(), date });
  }

  function openEvent(event: CalendarEvent) {
    setPanel({ kind: "editor", id: event.id, date: event.date, event });
  }

  async function saveEvent(editor: Editor, details: Record<string, unknown>, makeCard: boolean) {
    const { event, createdCount } = await apiRequest<{
      event: CalendarEvent;
      createdCount?: number;
    }>(
      {
        ...details,
        action: editor.event ? "update" : "create",
        id: editor.id,
        version: editor.event?.version,
      },
      "/api/calendario",
    ).catch((cause: unknown) => {
      if (cause instanceof RequestError && cause.status === 409) setReload((value) => value + 1);
      throw cause;
    });
    const eventMonth = event.date.slice(0, 7);
    setLoaded(
      (current) =>
        current && {
          ...current,
          events: [
            ...current.events.filter((item) => item.id !== event.id),
            ...(eventMonth <= current.month && event.endDate.slice(0, 7) >= current.month
              ? [event]
              : []),
          ].sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time)),
        },
    );
    if (!makeCard && (eventMonth > month || event.endDate.slice(0, 7) < month))
      selectMonth(eventMonth);
    setReload((value) => value + 1);
    setNotice(
      createdCount && createdCount > 1
        ? `${createdCount} ocorrências criadas no calendário.`
        : "Evento salvo no calendário.",
    );
    if (makeCard && event.cardId) {
      setPanel(null);
      setNotice("O evento já possui um card.");
    } else setPanel(makeCard ? { kind: "card", event } : null);
  }

  async function createOption(values: Record<string, unknown>) {
    const { option } = await apiRequest<{ option: CalendarOption }>(
      { ...values, action: "option" },
      "/api/calendario",
    );
    setLoaded(
      (current) =>
        current && {
          ...current,
          options: [...current.options, option].sort((a, b) =>
            a.name.localeCompare(b.name, "pt-BR"),
          ),
        },
    );
    setNotice("Opção cadastrada.");
    return option;
  }

  async function removeEvent(event: CalendarEvent) {
    await apiRequest(
      { action: "remove", id: event.id, version: event.version },
      "/api/calendario",
    ).catch((cause: unknown) => {
      if (cause instanceof RequestError && [404, 409].includes(cause.status))
        setReload((value) => value + 1);
      throw cause;
    });
    setLoaded(
      (current) =>
        current && { ...current, events: current.events.filter((item) => item.id !== event.id) },
    );
    setPanel(null);
    setReload((value) => value + 1);
    setNotice("Evento excluído do calendário.");
  }

  async function saveCard(event: CalendarEvent, values: EventDetails) {
    const { event: card } = await apiRequest<{ event: { id: string } }>({
      ...values,
      action: "create-calendar-card",
      calendarEventId: event.id,
    });
    setLoaded(
      (current) =>
        current && {
          ...current,
          events: current.events.map((item) =>
            item.id === event.id ? { ...item, cardId: card.id } : item,
          ),
        },
    );
    setPanel(null);
    setNotice("Card criado como rascunho.");
    setReload((value) => value + 1);
  }

  return (
    <DashboardShell
      area={settings ? "settings" : "calendar"}
      statusId={statusId}
      statuses={statusOptions}
    >
      <main className="main work-calendar">
        <h1>{settings ? "Configurações do calendário" : "Calendário de trabalho"}</h1>
        {error && (
          <p className="form-error" role="alert">
            {error}{" "}
            <button className="text-button" onClick={() => setReload((value) => value + 1)}>
              Tentar novamente
            </button>
          </p>
        )}
        {settings ? (
          loaded && (
            <div className="calendar-settings">
              {optionGroups.map((group) => (
                <CatalogGroup
                  key={group.kind}
                  group={group}
                  options={options}
                  save={createOption}
                />
              ))}
            </div>
          )
        ) : (
          <section aria-labelledby="calendar-month">
            <div className="calendar-toolbar">
              <div className="calendar-month-heading">
                <h2 id="calendar-month">{monthLabel(month)}</h2>
                {activeStatus && (
                  <span className="calendar-tag" data-color={activeStatus.color}>
                    {activeStatus.name}
                  </span>
                )}
              </div>
              <div className="month-actions">
                <button
                  className="button outline"
                  aria-label="Mês anterior"
                  disabled={month === "2000-01"}
                  onClick={() => selectMonth(shiftMonth(month, -1))}
                >
                  <ArrowLeft size={17} />
                </button>
                <button
                  className="button outline"
                  onClick={() => selectMonth(currentDate.slice(0, 7))}
                >
                  Hoje
                </button>
                <button
                  className="button outline"
                  aria-label="Próximo mês"
                  disabled={month === "2099-12"}
                  onClick={() => selectMonth(shiftMonth(month, 1))}
                >
                  <ArrowRight size={17} />
                </button>
                <button
                  className="button primary"
                  disabled={!loaded}
                  onClick={() =>
                    newEvent(currentDate.startsWith(month) ? currentDate : `${month}-01`)
                  }
                >
                  <Plus size={17} /> Novo evento
                </button>
              </div>
            </div>
            {loaded?.month !== month && !error && (
              <p className="dialog-subtitle" role="status">
                Carregando calendário…
              </p>
            )}
            <div className="calendar-grid">
              {["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"].map((name) => (
                <span className="calendar-weekday" key={name} aria-hidden="true">
                  {name}
                </span>
              ))}
              {datesInGrid(month).map((date) => {
                const items = byDate.get(date) ?? [];
                const withinMonth = date.startsWith(month);
                return (
                  <div
                    className={`calendar-day${withinMonth ? "" : " outside"}${items.length ? " booked" : ""}`}
                    key={date}
                  >
                    <button
                      type="button"
                      className="calendar-date"
                      aria-current={date === currentDate ? "date" : undefined}
                      aria-label={`${describeDate(date).dayMonth}, ${items.length} ${items.length === 1 ? "evento" : "eventos"}`}
                      disabled={!withinMonth || loaded?.month !== month}
                      onClick={() =>
                        items.length ? setPanel({ kind: "day", date }) : newEvent(date)
                      }
                    >
                      <span>{Number(date.slice(-2))}</span>
                      {items.length > 0 && (
                        <span className="calendar-markers" aria-hidden="true">
                          {items.slice(0, 3).map((event) => (
                            <span key={event.id} data-color={eventColor(event)} />
                          ))}
                        </span>
                      )}
                    </button>
                    {items.length > 0 && (
                      <div className="calendar-slots">
                        {items.slice(0, 3).map((event) => (
                          <button
                            className="calendar-slot"
                            data-color={eventColor(event)}
                            data-continuation={date > event.date || undefined}
                            key={event.id}
                            title={`${eventTimeLabel(event, date)} · ${event.name} · ${eventStatus(event)}`}
                            aria-label={`${eventTimeLabel(event, date)}, ${event.name}, ${eventStatus(event)}`}
                            onClick={() => openEvent(event)}
                          >
                            <span className="calendar-slot-time">
                              {eventTimeLabel(event, date)}
                            </span>{" "}
                            <span>{event.name}</span>
                          </button>
                        ))}
                        {items.length > 3 && (
                          <button
                            className="calendar-more"
                            onClick={() => setPanel({ kind: "day", date })}
                          >
                            + {items.length - 3} eventos
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
            {options.length > 0 && (
              <details className="calendar-status-legend">
                <summary>Legenda de status</summary>
                <div className="calendar-legend">
                  {options
                    .filter((option) => option.kind === "status")
                    .map((option) => (
                      <span key={option.id} className="calendar-tag" data-color={option.color}>
                        {option.name}
                      </span>
                    ))}
                  <span className="calendar-tag" data-color="gray">
                    Eventos concluídos
                  </span>
                </div>
              </details>
            )}
          </section>
        )}
        <footer className="footer">
          <b>Alpha Set</b> · Calendário de trabalho
        </footer>
      </main>
      {panel && (
        <Dialog key={panel.kind} close={() => setPanel(null)}>
          {panel.kind === "day" && (
            <>
              <h2 id="dialog-title">Eventos de {describeDate(panel.date).dayMonth}</h2>
              <div className="calendar-day-list">
                {(byDate.get(panel.date) ?? []).map((event) => (
                  <button
                    className="calendar-slot"
                    key={event.id}
                    data-color={eventColor(event)}
                    onClick={() => openEvent(event)}
                  >
                    <span className="calendar-slot-time">{eventTimeLabel(event, panel.date)}</span>
                    <span>{event.name}</span>
                    <small>{eventStatus(event)}</small>
                  </button>
                ))}
              </div>
              <div className="dialog-actions">
                <button className="button primary" onClick={() => newEvent(panel.date)}>
                  <Plus size={17} /> Novo evento
                </button>
              </div>
            </>
          )}
          {panel.kind === "editor" && (
            <CalendarEditor
              key={panel.id}
              editor={panel}
              options={options}
              statusId={activeStatus?.id}
              past={Boolean(panel.event && isPastEvent(panel.event, currentDate))}
              remove={() => panel.event && setPanel({ kind: "remove", event: panel.event })}
              save={(values, card) => saveEvent(panel, values, card)}
            />
          )}
          {panel.kind === "remove" && (
            <ConfirmCalendarRemove
              event={panel.event}
              remove={() => removeEvent(panel.event)}
              cancel={() => openEvent(panel.event)}
            />
          )}
          {panel.kind === "card" && (
            <EventForm
              month={month}
              save={(values) => saveCard(panel.event, values)}
              defaults={{
                name: panel.event.name,
                date: panel.event.date,
                time: panel.event.allDay ? undefined : panel.event.time,
                period: panel.event.allDay ? "Manhã" : suggestedPeriod(panel.event.time),
                location: panel.event.location,
                distancesKm: panel.event.distancesKm,
                sport: byId.get(panel.event.modalityId ?? "")?.cardSport ?? "Outro",
              }}
            />
          )}
        </Dialog>
      )}
      {notice && (
        <div className="toast" role="status">
          <Check size={18} />
          {notice}
        </div>
      )}
    </DashboardShell>
  );
}

function CalendarEditor({
  editor,
  options,
  statusId,
  past,
  remove,
  save,
}: {
  editor: Editor;
  statusId?: string;
  options: CalendarOption[];
  past: boolean;
  remove: () => void;
  save: (values: Record<string, unknown>, card: boolean) => Promise<void>;
}) {
  const existing = editor.event;
  const [date, setDate] = useState(editor.date);
  const [endDate, setEndDate] = useState(existing?.endDate ?? editor.date);
  const [allDay, setAllDay] = useState(existing?.allDay ?? false);
  const [time, setTime] = useState(existing?.allDay ? "" : (existing?.time ?? ""));
  const [endTime, setEndTime] = useState(existing?.endTime ?? "");
  const [recurrence, setRecurrence] = useState("none");
  const [clientBusy, setClientBusy] = useState(false);
  const [categoryId, setCategoryId] = useState(existing?.categoryId ?? "");
  const [modalityId, setModalityId] = useState(existing?.modalityId ?? "");
  const { busy, error, submit } = useSubmit();
  const sports = options.some((option) => option.id === categoryId && option.code === "sports");
  const categories = options.filter((option) => option.kind === "category");
  const modalities = options.filter((option) => option.parentId === categoryId);
  const statuses = options.filter((option) => option.kind === "status");
  const workTypes = options.filter((option) => option.kind === "work_type");
  return (
    <form
      method="post"
      onSubmit={(event) => {
        if (clientBusy) {
          event.preventDefault();
          return;
        }
        const intent = (event.nativeEvent as SubmitEvent).submitter?.getAttribute("value");
        void submit(event, (fields) =>
          save(
            {
              name: fields.get("name"),
              clientId: fields.get("clientId") || null,
              clientName: fields.get("clientName"),
              date,
              endDate,
              allDay,
              time: fields.get("time"),
              endTime: fields.get("endTime"),
              recurrence: fields.get("recurrence") ?? "none",
              location: fields.get("location"),
              categoryId,
              modalityId: modalityId || null,
              statusId: fields.get("statusId"),
              workTypeId: fields.get("workTypeId"),
              distancesKm: readDistances(fields),
            },
            intent === "card",
          ),
        );
      }}
    >
      <h2 id="dialog-title">
        {existing ? "Editar evento do calendário" : "Novo evento no calendário"}
      </h2>
      {past && (
        <p className="dialog-subtitle">Evento concluído. No calendário, ele aparece em cinza.</p>
      )}
      <div className="form-fields">
        {existing && (
          <p className="dialog-subtitle">
            {describeDate(existing.date).dayMonth} de {existing.date.slice(0, 4)}
            {existing.endDate &&
              existing.endDate !== existing.date &&
              ` até ${describeDate(existing.endDate).dayMonth} de ${existing.endDate.slice(0, 4)}`}
          </p>
        )}
        <label>
          Nome do evento
          <input
            autoFocus
            name="name"
            required
            minLength={2}
            maxLength={100}
            defaultValue={existing?.name}
          />
        </label>
        <ClientPicker
          initialId={existing?.clientId}
          initialName={existing?.clientName}
          onBusyChange={setClientBusy}
        />
        <div className="field-row">
          <label>
            Data de início
            <input
              name="date"
              type="date"
              required
              min="2000-01-01"
              max="2099-12-31"
              value={date}
              onChange={(event) => {
                const next = event.currentTarget.value;
                if (endDate === date || endDate < next) setEndDate(next);
                setDate(next);
              }}
            />
          </label>
          <label>
            Data de fim
            <input
              name="endDate"
              type="date"
              required
              min={date || "2000-01-01"}
              max="2099-12-31"
              value={endDate}
              onChange={(event) => setEndDate(event.currentTarget.value)}
            />
          </label>
        </div>
        <label className="calendar-check">
          <input
            name="allDay"
            type="checkbox"
            checked={allDay}
            onChange={(event) => setAllDay(event.currentTarget.checked)}
          />{" "}
          Dia inteiro
        </label>
        {!allDay && (
          <div className="field-row">
            <label>
              Horário de início
              <input
                name="time"
                type="time"
                required
                value={time}
                onChange={(event) => setTime(event.currentTarget.value)}
              />
            </label>
            <label>
              Horário de fim <span className="field-optional">opcional</span>
              <input
                name="endTime"
                type="time"
                value={endTime}
                onChange={(event) => setEndTime(event.currentTarget.value)}
              />
            </label>
          </div>
        )}
        {!existing && (
          <label>
            Repetição
            <select
              name="recurrence"
              value={recurrence}
              onChange={(event) => setRecurrence(event.currentTarget.value)}
            >
              <option value="none">Não repetir</option>
              <option value="weekly-month">{weeklyLabel(date)}</option>
            </select>
          </label>
        )}
        {!existing && recurrence !== "none" && (
          <p className="dialog-subtitle">
            A repetição inclui todas as datas deste dia da semana no mês, inclusive as anteriores à
            data escolhida. Cada ocorrência poderá ser editada individualmente.
          </p>
        )}
        {existing?.seriesId && (
          <p className="dialog-subtitle">
            Esta ocorrência faz parte de uma repetição semanal. As alterações serão aplicadas a esta
            ocorrência.
          </p>
        )}
        <label>
          Local
          <input name="location" maxLength={160} defaultValue={existing?.location} />
        </label>
        <div className="field-row">
          <label>
            Categoria
            <select
              name="categoryId"
              required
              value={categoryId}
              onChange={(event) => {
                setCategoryId(event.currentTarget.value);
                setModalityId("");
              }}
            >
              <option value="" disabled>
                Selecione
              </option>
              {categories.map(({ id, name }) => (
                <option value={id} key={id}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          <ModalityPicker
            key={categoryId}
            options={modalities}
            value={modalityId}
            onChange={setModalityId}
          />
        </div>
        <div className="field-row">
          <label>
            Status
            <select
              name="statusId"
              required
              defaultValue={
                existing?.statusId ??
                statusId ??
                statuses.find((option) => option.code === "quote")?.id
              }
            >
              {statuses.map(({ id, name }) => (
                <option value={id} key={id}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Tipo de trabalho
            <select
              name="workTypeId"
              required
              defaultValue={
                existing?.workTypeId ?? workTypes.find((option) => option.code === "photo")?.id
              }
            >
              {workTypes.map(({ id, name }) => (
                <option value={id} key={id}>
                  {name}
                </option>
              ))}
            </select>
          </label>
        </div>
        {sports && <DistanceFields initial={existing?.distancesKm} />}
      </div>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <div className="dialog-actions">
        {existing && (
          <button
            className="button danger-light"
            type="button"
            disabled={busy || clientBusy}
            onClick={remove}
          >
            <Trash2 size={17} /> Excluir evento
          </button>
        )}
        {existing?.cardId && (
          <Link className="button outline" href={`/?evento=${existing.cardId}`}>
            Abrir card <ArrowRight size={17} />
          </Link>
        )}
        <button className="button primary" type="submit" disabled={busy || clientBusy}>
          {busy ? "Salvando…" : "Salvar evento"} <Check size={17} />
        </button>
        {sports && !existing?.cardId && (
          <button
            className="button outline"
            type="submit"
            value="card"
            disabled={busy || clientBusy}
          >
            Salvar e criar card
          </button>
        )}
      </div>
    </form>
  );
}

function ConfirmCalendarRemove({
  event,
  remove,
  cancel,
}: {
  event: CalendarEvent;
  remove: () => Promise<void>;
  cancel: () => void;
}) {
  const { busy, error, submit } = useSubmit();
  return (
    <form method="post" onSubmit={(submission) => void submit(submission, remove)}>
      <h2 id="dialog-title">Excluir evento?</h2>
      <p className="dialog-subtitle">
        {event.name} será excluído do calendário. Esta ação não pode ser desfeita.
      </p>
      <p className="dialog-subtitle">
        Se houver um card vinculado na agenda da equipe, ele, suas respostas e sua escala também
        serão excluídos.
      </p>
      {event.seriesId && (
        <p className="dialog-subtitle">
          Somente esta ocorrência será excluída. As outras datas da repetição serão mantidas.
        </p>
      )}
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <div className="dialog-actions">
        <button type="button" className="button outline" disabled={busy} onClick={cancel}>
          Voltar
        </button>
        <button type="submit" className="button danger" disabled={busy}>
          <Trash2 size={17} /> {busy ? "Excluindo…" : "Excluir evento"}
        </button>
      </div>
    </form>
  );
}

function CatalogGroup({
  group,
  options,
  save,
}: {
  group: OptionGroup;
  options: CalendarOption[];
  save: (values: Record<string, unknown>) => Promise<CalendarOption>;
}) {
  const [adding, setAdding] = useState(false);
  const [selectedId, setSelectedId] = useState("");
  const { busy, error, submit } = useSubmit();
  const entries = options.filter((option) => option.kind === group.kind);
  const categories = options.filter((option) => option.kind === "category");
  const color = entries.find((option) => option.id === selectedId)?.color;
  return (
    <section className="calendar-catalog">
      <div className="calendar-catalog-heading">
        <h2>{group.title}</h2>
        {!adding && (
          <button className="button outline" onClick={() => setAdding(true)}>
            <Plus size={16} /> {group.action}
          </button>
        )}
      </div>
      {adding && (
        <form
          method="post"
          onSubmit={(event) =>
            void submit(event, async (fields) => {
              const option = await save({
                kind: group.kind,
                name: fields.get("name"),
                parentId: fields.get("parentId"),
                color: fields.get("color"),
              });
              setSelectedId(option.id);
              setAdding(false);
            })
          }
        >
          <div className="form-fields">
            <label>
              Nome
              <input name="name" autoFocus required minLength={2} maxLength={60} />
            </label>
            {group.kind === "modality" && (
              <label>
                Categoria
                <select name="parentId" defaultValue="" required>
                  <option value="" disabled>
                    Selecione
                  </option>
                  {categories.map(({ id, name }) => (
                    <option value={id} key={id}>
                      {name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {group.kind === "status" && (
              <label>
                Cor
                <select name="color" required>
                  {Object.entries(colorLabels).map(([id, name]) => (
                    <option key={id} value={id}>
                      {name}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          <div className="dialog-actions">
            <button
              className="button outline"
              type="button"
              disabled={busy}
              onClick={() => setAdding(false)}
            >
              Cancelar
            </button>
            <button className="button primary" disabled={busy}>
              {busy ? "Salvando…" : group.action}
            </button>
          </div>
        </form>
      )}
      <div className="calendar-catalog-select">
        {group.kind === "modality" ? (
          <ModalityPicker
            label="Modalidades cadastradas"
            value={selectedId}
            onChange={setSelectedId}
            options={entries.map((entry) => ({
              ...entry,
              detail: categories.find((category) => category.id === entry.parentId)?.name,
            }))}
          />
        ) : (
          <select
            aria-label={`Opções de ${group.title.toLowerCase()}`}
            value={selectedId}
            onChange={(event) => setSelectedId(event.currentTarget.value)}
          >
            <option value="" disabled>
              Ver opções cadastradas
            </option>
            {entries.map(({ id, name }) => (
              <option value={id} key={id}>
                {name}
              </option>
            ))}
          </select>
        )}
        {color && (
          <span
            className="calendar-color-dot"
            data-color={color}
            role="img"
            aria-label={colorLabels[color]}
          />
        )}
      </div>
    </section>
  );
}
