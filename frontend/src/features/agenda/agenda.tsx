"use client";

import {
  ArrowRight,
  Bike,
  CalendarDays,
  Check,
  Clock3,
  Footprints,
  Link2,
  MapPin,
  Mountain,
  Pencil,
  Plus,
  Route,
  Shield,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { apiRequest, RequestError } from "@/lib/api-client";
import { useSubmit } from "@/hooks/use-submit";
import {
  Dialog,
  LogoutButton,
  PasswordChangeFields,
  readNewPassword,
  TeamMark,
} from "@/components/ui/dashboard-ui";
import { ClosedTeam } from "@/features/agenda/closed-team";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { useToday } from "@/hooks/use-today";
import { EventAudience, type AudienceChoice } from "@/features/agenda/event-audience";
import { useEffect, useRef, useState } from "react";
import {
  type AdminAgenda,
  type AdminEvent,
  type AdminReply,
  type AgendaEvent,
  type EventDetails,
  type PhotographerAgenda,
  type PhotographerEvent,
  type Reply,
  type Sport,
  adminEventState,
  describeDate,
  inAdminView,
  isPastEvent,
  monthLabel,
  PERIODS,
  shiftMonth,
  SPORTS,
  suggestedPeriod,
  today,
} from "@/features/agenda/agenda-model";

type Mode = "admin" | "photographer";
type PhotoView = "pending" | "history";
type AnswerFilter = "all" | "confirmed" | "declined" | "available" | "unavailable";
type RegistrationDecision = { replyId: string; selection: "confirmed" | "declined" };
type RegistrationView = "available" | "unavailable";
type PublicationAction = "publish" | "unpublish" | "close" | "reopen";
type Panel =
  | { kind: "event"; event?: AdminEvent }
  | { kind: "replies"; eventId: string }
  | { kind: "registrations"; eventId: string; view: RegistrationView }
  | { kind: "audience"; eventId: string; publish: boolean }
  | { kind: "reply"; event: PhotographerEvent; available?: boolean }
  | { kind: "invite" }
  | { kind: "remove"; event: AdminEvent; fromReplies?: boolean };

const sportIcons = { Bike, Corrida: Footprints, Trilha: Mountain, Outro: CalendarDays };
const sportStyles = { Bike: "bike", Corrida: "run", Trilha: "trail", Outro: "other" };
const distancePattern = "[0-9]+([.,][0-9]+)?([eE][+\\-]?[0-9]+)?";
const selectionMessages = {
  pending: "Aguardando aprovação",
  confirmed: "Você foi confirmado para participar deste evento.",
  declined: "Você não está confirmado para participar deste evento.",
};
const selectionLabels = {
  pending: "Aguardando aprovação",
  confirmed: "Confirmado",
  declined: "Não confirmado",
};
export const eventsPerPage = 9;

function SportTag({ sport }: { sport: Sport }) {
  const Icon = sportIcons[sport];
  return (
    <span className={"sport-tag " + sportStyles[sport]}>
      <Icon size={15} />
      {sport}
    </span>
  );
}

function formatDistance(km: number) {
  return String(km).replace(".", ",");
}

export function readDistances(values: FormData) {
  return values
    .getAll("distanceKm")
    .map(String)
    .filter(Boolean)
    .map((text) => Number(text.replace(",", ".")));
}

function EventMetadata({ event, showYear = false }: { event: AgendaEvent; showYear?: boolean }) {
  return (
    <div className="event-meta">
      <span>
        <CalendarDays size={16} />
        {describeDate(event.date).dayMonth}
        {showYear && ` de ${event.date.slice(0, 4)}`}
      </span>
      {event.meetingTime && (
        <span>
          <Clock3 size={16} />
          Concentração {event.meetingTime}
        </span>
      )}
      <span>
        <Clock3 size={16} />
        Largada {event.time} · {event.period}
      </span>
      {Boolean(event.distancesKm?.length) && (
        <span className="event-distances">
          <Route size={16} />
          {event.distancesKm.map((km) => `${formatDistance(km)} km`).join(" · ")}
        </span>
      )}
      {event.location && (
        <span className="event-location">
          <MapPin size={16} />
          {event.location}
        </span>
      )}
    </div>
  );
}

function EventCard({
  event,
  currentDate,
  showYear,
  onReplies,
  onRegistrations,
  onAudience,
  onEdit,
  onRemove,
  onPublish,
  onReply,
}: {
  event: AdminEvent | PhotographerEvent;
  currentDate: string;
  showYear: boolean;
  onReplies: (eventId: string) => void;
  onRegistrations: (eventId: string, view: RegistrationView) => void;
  onAudience: (eventId: string) => void;
  onEdit: (event: AdminEvent) => void;
  onRemove: (event: AdminEvent) => void;
  onPublish: (eventId: string, action: PublicationAction) => Promise<void>;
  onReply: (event: PhotographerEvent, available?: boolean) => void;
}) {
  const { weekday } = describeDate(event.date);
  const admin = "replies" in event;
  const available = admin ? event.replies.filter((reply) => reply.available).length : 0;
  const unavailable = admin
    ? event.replies.filter((reply) => !reply.available && !reply.assignedByAdmin).length
    : 0;
  const confirmed = admin
    ? event.replies.filter((reply) => reply.selection === "confirmed").length
    : 0;
  const selection = admin ? null : event.reply?.selection;
  const published = event.published !== false;
  const closed = admin && event.closed;
  const past = admin && adminEventState(event, currentDate) === "completed";
  const hasBeenPublished = admin && (published || event.hasBeenPublished || closed);
  const cardColor = past ? "event-completed" : closed ? "event-closed" : selection;
  return (
    <article className={cardColor ? `event-card ${cardColor}` : "event-card"}>
      <div className="card-top">
        <div className="date-block">
          <strong>{event.date.slice(-2)}</strong>
          <span>{weekday.replace("-feira", "").slice(0, 3)}.</span>
        </div>
        <SportTag sport={event.sport} />
      </div>
      <h3>{event.name}</h3>
      <EventMetadata event={event} showYear={showYear} />
      {admin ? (
        <div className="card-bottom">
          <PublicationForm
            published={published}
            closed={closed}
            past={past}
            hasBeenPublished={hasBeenPublished}
            save={(action) => onPublish(event.id, action)}
          />
          {hasBeenPublished && (
            <div className="card-counts">
              <button
                type="button"
                className="count registered"
                aria-label={`Ver ${available} inscritos em ${event.name}`}
                onClick={() => onRegistrations(event.id, "available")}
              >
                <Users size={15} /> {available} <span>inscritos</span>
              </button>
              <span className="count available">
                <Check size={15} /> {confirmed + (event.manual?.length ?? 0)}{" "}
                <span>{closed ? "escalados" : "confirmados"}</span>
              </span>
              <button
                type="button"
                className="count unavailable"
                aria-label={`Ver ${unavailable} indisponíveis em ${event.name}`}
                onClick={() => onRegistrations(event.id, "unavailable")}
              >
                <X size={15} /> {unavailable} <span>indisponíveis</span>
              </button>
            </div>
          )}
          <div className="event-admin-actions">
            {!past && (
              <button className="button outline full" onClick={() => onAudience(event.id)}>
                <Users size={16} /> Quem pode ver
              </button>
            )}
            {hasBeenPublished && (
              <button className="button outline full" onClick={() => onReplies(event.id)}>
                {closed ? "Montar escala" : "Selecionar fotógrafos"} <ArrowRight size={17} />
              </button>
            )}
            <button
              className="button outline"
              aria-label="Editar evento"
              onClick={() => onEdit(event)}
            >
              <Pencil size={16} />
              Editar
            </button>
            <button
              className="button outline danger-light"
              aria-label="Excluir evento"
              onClick={() => onRemove(event)}
            >
              <Trash2 size={16} />
              Excluir
            </button>
          </div>
        </div>
      ) : (
        <div className="card-bottom">
          {event.reply && !event.reply.assignedByAdmin && (
            <p className={event.reply.available ? "sent" : "sent sent-unavailable"} role="status">
              {event.reply.available ? <Check size={16} /> : <X size={16} />}
              {event.reply.available ? "Disponível" : "Indisponível"}
            </p>
          )}
          {(event.reply?.available || event.reply?.assignedByAdmin) && (
            <p className={`selection-status ${selection ?? "pending"}`} role="status">
              {selectionMessages[selection ?? "pending"]}
            </p>
          )}
          {!published && (
            <p className="closed-status">
              Inscrições encerradas{event.needsReconfirmation && " · Data alterada"}
            </p>
          )}
          {published && event.needsReconfirmation && (
            <>
              <p className="date-alert">
                <CalendarDays size={16} /> A data mudou. Responda para a nova data.
              </p>
              <button className="button primary full" onClick={() => onReply(event)}>
                Reconfirmar disponibilidade <ArrowRight size={17} />
              </button>
            </>
          )}
          {published && event.reply && (
            <button className="button outline" onClick={() => onReply(event)}>
              <Pencil size={16} />
              Alterar resposta
            </button>
          )}
          {published && !event.reply && !event.needsReconfirmation && (
            <div className="response-buttons">
              <button className="button yes" onClick={() => onReply(event, true)}>
                <Check size={16} />
                Estou disponível
              </button>
              <button className="button outline no" onClick={() => onReply(event, false)}>
                <X size={16} />
                Não estou disponível
              </button>
            </div>
          )}
        </div>
      )}
    </article>
  );
}

export function Agenda({
  mode,
  initialEventId,
  initialPanel,
  closedOnly = false,
  completedOnly = false,
}: {
  mode: Mode;
  initialEventId?: string;
  initialPanel?: "event" | "invite";
  closedOnly?: boolean;
  completedOnly?: boolean;
}) {
  const admin = mode === "admin";
  const currentDate = useToday();
  const [adminView, setAdminView] = useState<"active" | "closed" | "completed">(
    closedOnly ? "closed" : completedOnly ? "completed" : "active",
  );
  const [adminData, setAdminData] = useState<AdminAgenda | null>(null);
  const [photoEvents, setPhotoEvents] = useState<PhotographerEvent[] | null>(null);
  const [photoView, setPhotoView] = useState<PhotoView>("pending");
  const [answerFilter, setAnswerFilter] = useState<AnswerFilter>("all");
  const [creatingAccount, setCreatingAccount] = useState(false);
  const [inviteError, setInviteError] = useState("");
  const [month, setMonth] = useState(() => today().slice(0, 7));
  const [pagePosition, setPagePosition] = useState<number | string>(1);
  const [loadError, setLoadError] = useState<RequestError | null>(null);
  const [reload, setReload] = useState(0);
  const [panel, setPanel] = useState<Panel | null>(null);
  const [notice, setNotice] = useState("");
  const [mutation, setMutation] = useState(0);
  const version = useRef(0);
  const initialCard = useRef(initialEventId);
  const openPanel = useRef(initialPanel);
  const listHeading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    let active = true;
    let sequence = 0;
    async function load() {
      const started = ++sequence;
      const currentVersion = version.current;
      const isCurrent = () => active && started === sequence && currentVersion === version.current;
      try {
        if (mode === "admin") {
          const data = await apiRequest<AdminAgenda>();
          if (isCurrent()) {
            setAdminData(data);
            const card = data.events.find((event) => event.id === initialCard.current);
            initialCard.current = undefined;
            if (card) {
              setAdminView(adminEventState(card, today()));
              setMonth(card.date.slice(0, 7));
              setPagePosition(card.id);
            }
            if (openPanel.current) {
              setPanel({ kind: openPanel.current });
              openPanel.current = undefined;
            }
          }
        } else {
          const token = new URLSearchParams(window.location.hash.slice(1)).get("convite");
          if (token) {
            try {
              await apiRequest({ action: "convite", token }, "/api/fotografos");
              if (isCurrent()) setInviteError("");
            } catch (cause) {
              if (!(cause instanceof RequestError) || cause.status !== 403) throw cause;
              if (isCurrent()) setInviteError(cause.message);
            }
            if (isCurrent())
              window.history.replaceState(
                null,
                "",
                window.location.pathname + window.location.search,
              );
          }
          const data = await apiRequest<PhotographerAgenda>();
          if (isCurrent()) setPhotoEvents(data.events);
        }
        if (isCurrent()) setLoadError(null);
      } catch (cause) {
        if (isCurrent()) {
          const error =
            cause instanceof RequestError
              ? cause
              : new RequestError("Falha ao carregar a agenda.", 0);
          if (error.status === 401 || error.status === 403) {
            setAdminData(null);
            setPhotoEvents(null);
            setPanel(null);
          }
          setLoadError(error);
        }
      }
    }
    void load();
    const refresh = () => {
      if (document.visibilityState === "visible") void load();
    };
    window.addEventListener("focus", refresh);
    const interval = setInterval(refresh, 30_000);
    return () => {
      active = false;
      window.removeEventListener("focus", refresh);
      clearInterval(interval);
    };
  }, [mode, reload, mutation]);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(""), 4200);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const history = !admin && photoView === "history";
  const currentPhotoEvents = photoEvents?.filter((event) => !isPastEvent(event, currentDate));
  const pendingEvents = currentPhotoEvents?.filter((event) => event.published && !event.reply);
  const events = admin
    ? adminData?.events.filter((event) => inAdminView(event, adminView, currentDate))
    : pendingEvents;
  const historyEntries =
    currentPhotoEvents?.filter((event) => event.reply || !event.published).reverse() ?? [];
  const entries = history
    ? historyEntries.filter(({ reply }) => {
        if (answerFilter === "all") return true;
        if (answerFilter === "confirmed" || answerFilter === "declined")
          return reply?.selection === answerFilter;
        return Boolean(
          reply && !reply.assignedByAdmin && reply.available === (answerFilter === "available"),
        );
      })
    : (events?.filter((event) => event.date.startsWith(month)) ?? []);
  const pageCount = Math.max(1, Math.ceil(entries.length / eventsPerPage));
  const requestedPage =
    typeof pagePosition === "number"
      ? pagePosition
      : Math.floor(entries.findIndex((event) => event.id === pagePosition) / eventsPerPage) + 1;
  const page = Math.max(1, Math.min(requestedPage, pageCount));
  const pageStart = (page - 1) * eventsPerPage;
  const visibleEntries = entries.slice(pageStart, pageStart + eventsPerPage);
  const nextEvent = events?.find((event) => event.date.slice(0, 7) > month);
  const before = events?.findLast((event) => event.date.slice(0, 7) < month);
  const alternateMonth = (nextEvent ?? before)?.date.slice(0, 7);
  const currentMonth = currentDate.slice(0, 7);
  const photoMonths = [
    ...new Set([
      currentMonth,
      shiftMonth(currentMonth, 1),
      month,
      ...(pendingEvents ?? []).map((event) => event.date.slice(0, 7)),
    ]),
  ].sort();
  const selected =
    panel?.kind === "replies" || panel?.kind === "registrations" || panel?.kind === "audience"
      ? adminData?.events.find((event) => event.id === panel.eventId)
      : undefined;
  const invite = adminData?.invite.split("#", 1)[0] ?? "";
  const reconfirmationsElsewhere =
    pendingEvents?.filter((event) => event.needsReconfirmation && !event.date.startsWith(month)) ??
    [];
  const replyEvent =
    panel?.kind === "reply"
      ? currentPhotoEvents?.find((event) => event.id === panel.event.id)
      : undefined;
  const canStart = Boolean(events);
  const showSignIn = admin && loadError?.status === 401;
  const showTeamAccess = !admin && loadError?.status === 401;

  function showMonth(value: string) {
    if (value === month) return;
    setMonth(value);
    setPagePosition(1);
  }

  function showPhotoView(value: PhotoView) {
    if (value === photoView) return;
    setPhotoView(value);
    setPagePosition(1);
  }

  function changePage(value: number) {
    setPagePosition(value);
    listHeading.current?.focus({ preventScroll: true });
    listHeading.current?.scrollIntoView({ block: "start" });
  }

  function finish(message: string, closePanel = true) {
    version.current += 1;
    setMutation(version.current);
    if (closePanel) setPanel(null);
    setNotice(message);
  }

  async function saveEvent(values: EventDetails, existing?: AdminEvent) {
    const { event } = await apiRequest<{
      event: Omit<AdminEvent, "replies" | "manual" | "selectionVersion">;
    }>({
      action: existing ? "update" : "create-draft",
      eventId: existing?.id,
      dateRevision: existing?.dateRevision,
      ...values,
    }).catch(refreshOnConflict);
    const dateChanged = existing !== undefined && existing.dateRevision !== event.dateRevision;
    setAdminData((data) => {
      if (!data) return data;
      const previous = data.events.find(
        (item) => item.id === event.id && item.dateRevision === event.dateRevision,
      );
      return {
        ...data,
        events: [
          ...data.events.filter((item) => item.id !== event.id),
          {
            ...event,
            replies: previous?.replies ?? [],
            manual: previous?.manual ?? [],
            selectionVersion: previous?.selectionVersion,
          },
        ].sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time)),
      };
    });
    setMonth(event.date.slice(0, 7));
    setAdminView(adminEventState(event, currentDate));
    setPagePosition(event.id);
    if (dateChanged && event.published !== false)
      finish("Data alterada. A equipe precisa responder novamente.");
    else finish(existing ? "Evento atualizado." : "Rascunho salvo.");
  }

  function refreshOnConflict(cause: unknown): never {
    if (cause instanceof RequestError && [401, 404, 409].includes(cause.status)) {
      setReload((count) => count + 1);
    }
    throw cause;
  }

  async function saveReply(event: PhotographerEvent, available: boolean) {
    const { reply } = await apiRequest<{ reply: Reply }>({
      action: "reply",
      eventId: event.id,
      dateRevision: event.dateRevision,
      available,
    }).catch(refreshOnConflict);
    setPhotoEvents(
      (events) =>
        events?.map((item) =>
          item.id === event.id && item.dateRevision === event.dateRevision
            ? { ...item, reply, needsReconfirmation: false }
            : item,
        ) ?? null,
    );
    setMonth(event.date.slice(0, 7));
    setPhotoView("history");
    setAnswerFilter("all");
    setPagePosition(event.id);
    finish("Disponibilidade enviada para a Alpha Set.");
  }

  async function saveSelection(event: AdminEvent, choice: string[] | RegistrationDecision) {
    const bulk = Array.isArray(choice);
    const { replies, selectionVersion } = await apiRequest<{
      replies: AdminReply[];
      selectionVersion: string;
    }>({
      ...(bulk
        ? { action: "select-team", confirmedIds: choice }
        : { action: "review-reply", ...choice }),
      eventId: event.id,
      dateRevision: event.dateRevision,
      version: event.selectionVersion,
    }).catch(refreshOnConflict);
    const decisions = new Map(replies.map((reply) => [reply.id, reply.selection]));
    setAdminData(
      (data) =>
        data && {
          ...data,
          events: data.events.map((item) =>
            item.id === event.id && item.dateRevision === event.dateRevision
              ? {
                  ...item,
                  selectionVersion,
                  replies: item.replies.map((reply) =>
                    decisions.has(reply.id)
                      ? { ...reply, selection: decisions.get(reply.id) ?? null }
                      : reply,
                  ),
                }
              : item,
          ),
        },
    );
    finish(
      bulk
        ? "Seleção salva."
        : choice.selection === "confirmed"
          ? "Fotógrafo aprovado para o evento."
          : "Fotógrafo não confirmado para o evento.",
      bulk,
    );
  }

  async function removeEvent(id: string) {
    await apiRequest({ action: "remove", eventId: id });
    setAdminData(
      (data) => data && { ...data, events: data.events.filter((event) => event.id !== id) },
    );
    finish("Evento excluído.");
  }

  async function publishEvent(id: string, action: PublicationAction) {
    if (action === "publish") {
      setPanel({ kind: "audience", eventId: id, publish: true });
      return;
    }
    const { event: state } = await apiRequest<{ event: { published: boolean; closed: boolean } }>({
      action,
      eventId: id,
    }).catch(refreshOnConflict);
    setAdminData(
      (data) =>
        data && {
          ...data,
          events: data.events.map((event) =>
            event.id === id
              ? { ...event, ...state, hasBeenPublished: state.published || event.hasBeenPublished }
              : event,
          ),
        },
    );
    const messages = {
      publish: "Evento publicado na agenda da equipe.",
      unpublish: "Evento despublicado.",
      close: "Card encerrado.",
      reopen: "Card reaberto como despublicado.",
    };
    if (action === "close") setPanel({ kind: "replies", eventId: id });
    finish(messages[action], false);
  }

  async function saveAudience(event: AdminEvent, choice: AudienceChoice, publish: boolean) {
    const { event: state } = await apiRequest<{
      event: Pick<
        AdminEvent,
        "audience" | "audienceVersion" | "recipientIds" | "published" | "closed"
      >;
    }>({
      ...choice,
      eventId: event.id,
      action: publish ? "publish" : "audience",
    }).catch(refreshOnConflict);
    setAdminData(
      (data) =>
        data && {
          ...data,
          events: data.events.map((item) =>
            item.id === event.id
              ? { ...item, ...state, hasBeenPublished: state.published || item.hasBeenPublished }
              : item,
          ),
        },
    );
    finish(
      publish ? "Evento publicado para o público selecionado." : "Público do evento atualizado.",
    );
  }

  async function saveRoster(event: AdminEvent, values: Record<string, unknown>) {
    await apiRequest({ ...values, eventId: event.id, dateRevision: event.dateRevision }).catch(
      refreshOnConflict,
    );
    const updated = await apiRequest<AdminAgenda>();
    version.current += 1;
    setAdminData(updated);
    setMutation(version.current);
    setNotice("Escala atualizada.");
  }

  const content = (
    <main className="main">
      <section className={`hero${admin ? " hero-dashboard" : ""}`} aria-labelledby="page-title">
        <div className="hero-content">
          <span className="hero-label">
            <CalendarDays size={16} />
            {admin ? "GESTÃO DE EVENTOS" : "AGENDA DA EQUIPE"}
          </span>
          <h1 id="page-title">
            {admin && adminView === "closed"
              ? "Eventos encerrados"
              : admin && adminView === "completed"
                ? "Eventos concluídos"
                : admin
                  ? "Painel de eventos"
                  : "Agenda Alpha Set"}
          </h1>
          <p>
            {admin
              ? "Cadastre eventos e acompanhe a disponibilidade da equipe."
              : "Veja os próximos eventos e informe sua disponibilidade."}
          </p>
        </div>
      </section>

      {!admin && canStart && (
        <div className="agenda-views" role="group" aria-label="Seções da agenda">
          <button
            className="button outline"
            aria-pressed={!history}
            onClick={() => showPhotoView("pending")}
          >
            <CalendarDays size={17} /> Para responder
          </button>
          <button
            className="button outline"
            aria-pressed={history}
            onClick={() => showPhotoView("history")}
          >
            <Check size={17} /> Minhas respostas
          </button>
        </div>
      )}

      {!history && reconfirmationsElsewhere.length > 0 && (
        <section className="reconfirm-section" aria-labelledby="reconfirm-title">
          <h2 id="reconfirm-title">Eventos com nova data</h2>
          <ul>
            {reconfirmationsElsewhere.map((event) => (
              <li key={event.id}>
                <span>
                  <strong>{event.name}</strong>
                  <small>
                    {describeDate(event.date).dayMonth} de {event.date.slice(0, 4)}
                  </small>
                </span>
                <button
                  className="button outline"
                  onClick={() => {
                    setMonth(event.date.slice(0, 7));
                    setPagePosition(event.id);
                    setPanel({ kind: "reply", event });
                  }}
                >
                  Reconfirmar
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {canStart ? (
        <section
          className="month-section"
          aria-label={history ? "Histórico de respostas" : "Eventos por mês"}
        >
          <div className="month-header">
            <div className="month-heading">
              <h2 ref={listHeading} tabIndex={-1}>
                {history ? "Histórico" : monthLabel(month)}
              </h2>
              <span className="event-total">
                {entries.length} {entries.length === 1 ? "evento" : "eventos"}
              </span>
            </div>
            <div className="month-actions">
              {history ? (
                <label className="answer-filter">
                  Filtrar respostas
                  <select
                    value={answerFilter}
                    onChange={(event) => {
                      setAnswerFilter(event.currentTarget.value as AnswerFilter);
                      setPagePosition(1);
                    }}
                  >
                    <option value="all">Todas</option>
                    <option value="confirmed">Confirmados</option>
                    <option value="declined">Não confirmados</option>
                    <option value="available">Disponível</option>
                    <option value="unavailable">Indisponível</option>
                  </select>
                </label>
              ) : (
                <div className="month-nav" role="group" aria-label="Navegação mensal">
                  {admin ? (
                    <>
                      <button
                        className="button outline"
                        onClick={() => showMonth(shiftMonth(month, -1))}
                      >
                        Mês anterior
                      </button>
                      <button
                        className="button outline"
                        onClick={() => showMonth(shiftMonth(month, 1))}
                      >
                        Próximo mês
                      </button>
                    </>
                  ) : (
                    photoMonths.map((option) => (
                      <button
                        key={option}
                        className="button outline month-choice"
                        aria-pressed={option === month}
                        onClick={() => showMonth(option)}
                      >
                        {monthLabel(option, option.slice(0, 4) !== currentMonth.slice(0, 4))}
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>
          </div>
          {loadError && (
            <p className="form-error" role="alert">
              {loadError.message}{" "}
              <button className="text-button" onClick={() => setReload(reload + 1)}>
                Atualizar
              </button>
            </p>
          )}
          {entries.length ? (
            <>
              <div className="event-grid">
                {visibleEntries.map((event) => (
                  <EventCard
                    key={event.id}
                    event={event}
                    currentDate={currentDate}
                    showYear={history}
                    onReplies={(eventId) => setPanel({ kind: "replies", eventId })}
                    onRegistrations={(eventId, view) =>
                      setPanel({ kind: "registrations", eventId, view })
                    }
                    onAudience={(eventId) =>
                      setPanel({ kind: "audience", eventId, publish: false })
                    }
                    onEdit={(event) => setPanel({ kind: "event", event })}
                    onRemove={(event) => setPanel({ kind: "remove", event })}
                    onPublish={publishEvent}
                    onReply={(event, available) => setPanel({ kind: "reply", event, available })}
                  />
                ))}
              </div>
              {pageCount > 1 && (
                <nav className="event-pagination" aria-label="Paginação de eventos">
                  <button
                    className="button outline"
                    type="button"
                    disabled={page === 1}
                    onClick={() => changePage(page - 1)}
                  >
                    Anterior
                  </button>
                  <span role="status">
                    Página {page} de {pageCount}
                  </span>
                  <button
                    className="button outline"
                    type="button"
                    disabled={page === pageCount}
                    onClick={() => changePage(page + 1)}
                  >
                    Próxima
                  </button>
                </nav>
              )}
            </>
          ) : (
            <div className="empty">
              <div className="empty-icon">
                <CalendarDays size={26} />
              </div>
              <h3>
                {history
                  ? "Nenhuma resposta neste filtro"
                  : admin && adminView === "closed"
                    ? "Nenhum evento encerrado neste mês"
                    : admin && adminView === "completed"
                      ? "Nenhum evento concluído neste mês"
                      : admin
                        ? "Nenhum evento neste mês"
                        : "Nenhum evento para responder neste mês"}
              </h3>
              {admin && alternateMonth && (
                <button className="button outline" onClick={() => showMonth(alternateMonth)}>
                  {monthLabel(alternateMonth)} <ArrowRight size={17} />
                </button>
              )}
            </div>
          )}
        </section>
      ) : showTeamAccess ? (
        <section className="login-card team-access" aria-labelledby="team-access-title">
          <h2 id="team-access-title">{creatingAccount ? "Criar conta" : "Entrar na agenda"}</h2>
          {creatingAccount && (
            <p className="dialog-subtitle">
              Para criar sua conta, abra o convite individual enviado pela Alpha Set. O convite é
              válido por 48 horas e vinculado ao seu e-mail.
            </p>
          )}
          {inviteError && (
            <p className="form-error" role="alert">
              {inviteError}
            </p>
          )}
          <TeamAccessForm
            key={creatingAccount ? "register" : "login"}
            creating={creatingAccount}
            signedIn={() => {
              version.current += 1;
              setCreatingAccount(false);
              setInviteError("");
              setLoadError(null);
              setReload((value) => value + 1);
            }}
          />
          <button
            className="text-button team-access-switch"
            onClick={() => setCreatingAccount(!creatingAccount)}
          >
            {creatingAccount ? "Já tenho conta" : "Criar conta"}
          </button>
        </section>
      ) : (
        <section className="empty gate" aria-live="polite">
          <div className="empty-icon">
            {admin ? <Shield size={25} /> : <CalendarDays size={25} />}
          </div>
          <h2>
            {showSignIn
              ? "Acesse o painel"
              : loadError
                ? "Agenda indisponível"
                : "Carregando a agenda"}
          </h2>
          {loadError && <p>{loadError.message}</p>}
          {showSignIn && (
            <a className="button primary" href="/entrar">
              Entrar no painel <ArrowRight size={18} />
            </a>
          )}
          {loadError && !showSignIn && (
            <button
              className="button outline"
              onClick={() => {
                setLoadError(null);
                setReload(reload + 1);
              }}
            >
              Tentar novamente
            </button>
          )}
        </section>
      )}

      <footer className="footer">
        <span>
          <b>Alpha Set</b> · Fotografia esportiva
        </span>
      </footer>
    </main>
  );

  return (
    <div className="site">
      {admin ? (
        <DashboardShell
          area={
            adminView === "closed" ? "closed" : adminView === "completed" ? "completed" : "team"
          }
          createCard={
            adminView === "active" && canStart ? () => setPanel({ kind: "event" }) : undefined
          }
          showAgendaLink={canStart ? () => setPanel({ kind: "invite" }) : undefined}
        >
          {content}
        </DashboardShell>
      ) : (
        <>
          <header className="topbar">
            <div className="topbar-inner">
              <TeamMark />
              <div className="top-actions">
                <span className="role">
                  <Users size={16} /> Equipe
                </span>
                {canStart && <LogoutButton photographer />}
              </div>
            </div>
          </header>
          {content}
        </>
      )}
      {panel && (
        <Dialog key={panel.kind} close={() => setPanel(null)}>
          {panel.kind === "event" && (
            <EventForm
              existing={panel.event}
              month={month}
              save={(values) => saveEvent(values, panel.event)}
            />
          )}
          {panel.kind === "audience" && selected && (
            <EventAudience
              key={`${selected.id}:${selected.audienceVersion}`}
              event={selected}
              publish={panel.publish}
              save={(choice) => saveAudience(selected, choice, panel.publish)}
            />
          )}
          {panel.kind === "replies" && selected && (
            <div>
              <SportTag sport={selected.sport} />
              <h2 id="dialog-title">{selected.name}</h2>
              <EventMetadata event={selected} />
              <div className="reply-groups">
                {selected.closed ? (
                  <ClosedTeam
                    key={selected.id}
                    event={selected}
                    save={(values) => saveRoster(selected, values)}
                  />
                ) : (
                  <>
                    <TeamSelection key={selected.id} event={selected} save={saveSelection} />
                    <UnavailableReplies
                      replies={selected.replies.filter(
                        (reply) => !reply.available && !reply.assignedByAdmin,
                      )}
                    />
                  </>
                )}
              </div>
              <div className="dialog-actions spread">
                <button
                  className="button danger-light"
                  onClick={() => setPanel({ kind: "remove", event: selected, fromReplies: true })}
                >
                  Excluir evento
                </button>
                <button
                  className="button outline"
                  onClick={() => setPanel({ kind: "event", event: selected })}
                >
                  Editar evento
                </button>
              </div>
            </div>
          )}
          {panel.kind === "registrations" && selected && (
            <div>
              <h2 id="dialog-title">
                {panel.view === "available" ? "Inscritos" : "Indisponíveis"}
              </h2>
              <p className="dialog-subtitle">{selected.name}</p>
              <EventMetadata event={selected} />
              <RegistrationList event={selected} view={panel.view} review={saveSelection} />
            </div>
          )}
          {(panel.kind === "replies" ||
            panel.kind === "registrations" ||
            panel.kind === "audience") &&
            !selected && <h2 id="dialog-title">Evento removido</h2>}
          {panel.kind === "reply" &&
            (replyEvent?.published ? (
              <ResponseForm
                key={replyEvent.dateRevision}
                event={replyEvent}
                available={
                  replyEvent.dateRevision === panel.event.dateRevision ? panel.available : undefined
                }
                save={(available) => saveReply(replyEvent, available)}
                cancel={() => setPanel(null)}
              />
            ) : (
              <h2 id="dialog-title">Inscrições indisponíveis</h2>
            ))}
          {panel.kind === "invite" && <InviteForm invite={invite} />}
          {panel.kind === "remove" && (
            <ConfirmRemove
              event={panel.event}
              remove={() => removeEvent(panel.event.id)}
              cancel={() =>
                setPanel(panel.fromReplies ? { kind: "replies", eventId: panel.event.id } : null)
              }
            />
          )}
        </Dialog>
      )}
      {notice && (
        <div className="toast" role="status">
          <Check size={19} />
          {notice}
        </div>
      )}
    </div>
  );
}

export function CreateUserForm({
  save,
}: {
  save: (username: string, password: string, fullAdmin: boolean) => Promise<void>;
}) {
  const { busy, error, submit } = useSubmit();
  return (
    <form
      method="post"
      onSubmit={(event) =>
        void submit(event, (values) =>
          save(
            String(values.get("username")),
            String(values.get("password")),
            values.get("fullAdmin") === "on",
          ),
        )
      }
    >
      <h2 id="dialog-title">Criar usuário</h2>
      <p className="dialog-subtitle">
        Cada pessoa usa sua própria conta e cadastra o próprio autenticador no primeiro acesso.
      </p>
      <div className="form-fields">
        <label>
          Usuário
          <input
            autoFocus
            name="username"
            autoComplete="off"
            autoCapitalize="none"
            required
            minLength={2}
            maxLength={80}
          />
        </label>
        <label>
          Senha
          <input
            name="password"
            type="password"
            autoComplete="new-password"
            required
            minLength={12}
            maxLength={256}
          />
        </label>
        <label className="audience-toggle">
          <input name="fullAdmin" type="checkbox" /> Administrador completo
        </label>
        <p className="dialog-subtitle">
          Administrador completo pode gerenciar todas as áreas, incluindo usuários e segurança. Sem
          essa opção, a conta começa com Agenda e Clientes.
        </p>
      </div>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <div className="dialog-actions">
        <button className="button primary" disabled={busy}>
          {busy ? "Criando…" : "Criar usuário"} <Check size={18} />
        </button>
      </div>
    </form>
  );
}

function PublicationForm({
  published,
  closed,
  past,
  hasBeenPublished,
  save,
}: {
  published: boolean;
  closed: boolean;
  past: boolean;
  hasBeenPublished: boolean;
  save: (action: PublicationAction) => Promise<void>;
}) {
  const { busy, error, submit } = useSubmit();
  if (past)
    return (
      <div className="publish-event">
        <span className="event-total">Concluído</span>
      </div>
    );
  const action = closed ? "reopen" : published ? "unpublish" : "publish";
  const label = closed ? "Reabrir" : published ? "Despublicar" : "Publicar";
  return (
    <form
      className="publish-event"
      method="post"
      onSubmit={(event) => {
        const close =
          (event.nativeEvent as SubmitEvent).submitter?.getAttribute("value") === "close";
        void submit(event, () => save(close ? "close" : action));
      }}
    >
      <div className="publish-event-actions">
        <span className="event-total">
          {closed
            ? "Encerrado"
            : published
              ? "Publicado"
              : hasBeenPublished
                ? "Despublicado"
                : "Rascunho"}
        </span>
        <div className="publication-buttons">
          <button
            className={action === "publish" ? "button primary" : "button outline"}
            disabled={busy}
          >
            {busy ? "Salvando…" : label}
          </button>
          {!closed && (
            <button className="button outline" value="close" disabled={busy}>
              Encerrar
            </button>
          )}
        </div>
      </div>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
    </form>
  );
}

function TeamAccessForm({ creating, signedIn }: { creating: boolean; signedIn: () => void }) {
  const [temporary, setTemporary] = useState<{
    email: FormDataEntryValue | null;
    password: FormDataEntryValue | null;
  } | null>(null);
  const { busy, error, submit } = useSubmit();
  return (
    <form
      method="post"
      onSubmit={(event) =>
        void submit(event, async (fields) => {
          const credentials = { email: fields.get("email"), password: fields.get("password") };
          try {
            await apiRequest(
              temporary
                ? { ...temporary, action: "trocar-senha", newPassword: readNewPassword(fields) }
                : {
                    ...credentials,
                    action: creating ? "cadastro" : "entrar",
                    name: fields.get("name"),
                  },
              "/api/fotografos",
            );
          } catch (cause) {
            if (!creating && !temporary && cause instanceof RequestError && cause.status === 428) {
              setTemporary(credentials);
              return;
            }
            throw cause;
          }
          setTemporary(null);
          signedIn();
        })
      }
    >
      {temporary ? (
        <PasswordChangeFields />
      ) : (
        <div className="form-fields">
          {creating && (
            <label>
              Nome completo
              <input name="name" autoComplete="name" required minLength={2} maxLength={80} />
            </label>
          )}
          <label>
            E-mail
            <input
              name="email"
              type="email"
              autoComplete="username"
              autoCapitalize="none"
              required
              maxLength={254}
            />
          </label>
          <label>
            Senha
            <input
              name="password"
              type="password"
              autoComplete={creating ? "new-password" : "current-password"}
              required
              minLength={creating ? 12 : undefined}
              maxLength={256}
            />
          </label>
          {creating && <small className="password-hint">Use pelo menos 12 caracteres.</small>}
        </div>
      )}
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <div className="dialog-actions">
        {temporary && (
          <button
            className="button outline"
            type="button"
            disabled={busy}
            onClick={() => setTemporary(null)}
          >
            Voltar
          </button>
        )}
        <button className="button primary" disabled={busy}>
          {busy
            ? "Aguarde…"
            : temporary
              ? "Salvar senha e entrar"
              : creating
                ? "Criar conta"
                : "Entrar"}
        </button>
      </div>
    </form>
  );
}

export function DistanceFields({ initial }: { initial?: number[] }) {
  const [distances, setDistances] = useState(() => {
    const values = initial?.length ? initial.map(formatDistance) : [""];
    return values.map((text, id) => ({ id, text }));
  });
  const nextDistanceId = useRef(distances.length);
  return (
    <fieldset className="distance-fields">
      <legend>Quilometragens</legend>
      {distances.map(({ id, text }, index) => (
        <div className="distance-row" key={id}>
          <input
            name="distanceKm"
            aria-label={`Distância ${index + 1} em km`}
            type="text"
            inputMode="decimal"
            pattern={distancePattern}
            placeholder="Ex. 5"
            value={text}
            onInput={(event) => {
              const value = event.currentTarget.value;
              setDistances((current) =>
                current.map((distance) => (distance.id === id ? { id, text: value } : distance)),
              );
            }}
          />
          <span>km</span>
          <button
            className="button icon outline"
            type="button"
            aria-label={`Remover distância ${index + 1}`}
            onClick={() =>
              setDistances((current) => current.filter((distance) => distance.id !== id))
            }
          >
            <X size={17} />
          </button>
        </div>
      ))}
      <button
        className="button outline"
        type="button"
        onClick={() => {
          const id = nextDistanceId.current++;
          setDistances((current) => [...current, { id, text: "" }]);
        }}
      >
        <Plus size={17} />
        Adicionar distância
      </button>
    </fieldset>
  );
}

export function EventForm({
  existing,
  defaults,
  month,
  save,
}: {
  existing?: AdminEvent;
  defaults?: Partial<EventDetails>;
  month: string;
  save: (values: EventDetails) => Promise<void>;
}) {
  const initialValues = existing ?? defaults;
  const [period, setPeriod] = useState<EventDetails["period"]>(initialValues?.period ?? "Manhã");
  const { busy, error, submit } = useSubmit();
  const currentDate = today();
  const initialDate =
    initialValues?.date ?? (currentDate.startsWith(month) ? currentDate : month + "-01");
  const [date, setDate] = useState(initialDate);
  return (
    <form
      method="post"
      onSubmit={(event) =>
        void submit(event, (values) =>
          save({
            name: String(values.get("name")),
            date: String(values.get("date")),
            time: String(values.get("time")),
            meetingTime: String(values.get("meetingTime") ?? "") || null,
            distancesKm: readDistances(values),
            period,
            sport: values.get("sport") as Sport,
            location: String(values.get("location")),
          }),
        )
      }
    >
      <h2 id="dialog-title">
        {existing ? "Editar evento" : defaults ? "Criar card para a equipe" : "Novo evento"}
      </h2>
      <div className="form-fields">
        <label>
          Nome do evento
          <input
            autoFocus
            name="name"
            required
            minLength={2}
            maxLength={100}
            placeholder="Ex. Corrida no parque"
            defaultValue={initialValues?.name}
          />
        </label>
        <label>
          Localização
          <input
            name="location"
            required
            minLength={2}
            maxLength={160}
            placeholder="Ex. Praia do Caripi, Barcarena"
            defaultValue={initialValues?.location ?? ""}
          />
        </label>
        <label>
          Data
          <input
            name="date"
            type="date"
            required
            min="2000-01-01"
            max="2099-12-31"
            defaultValue={initialDate}
            onInput={(event) => setDate(event.currentTarget.value)}
          />
        </label>
        <div className="field-row event-times">
          <label>
            Horário de concentração
            <input name="meetingTime" type="time" defaultValue={initialValues?.meetingTime ?? ""} />
          </label>
          <label>
            Horário de largada
            <input
              name="time"
              type="time"
              required
              defaultValue={initialValues?.time}
              onInput={(event) => {
                if (!existing && event.currentTarget.value)
                  setPeriod(suggestedPeriod(event.currentTarget.value));
              }}
            />
          </label>
        </div>
        <div className="field-row">
          <label>
            Período
            <select
              name="period"
              value={period}
              onChange={(event) => setPeriod(event.currentTarget.value as EventDetails["period"])}
            >
              {PERIODS.map((value) => (
                <option key={value}>{value}</option>
              ))}
            </select>
          </label>
          <label>
            Modalidade
            <select name="sport" required defaultValue={initialValues?.sport ?? ""}>
              <option value="" disabled>
                Selecione
              </option>
              {SPORTS.map((value) => (
                <option key={value}>{value}</option>
              ))}
            </select>
          </label>
        </div>
        <DistanceFields initial={initialValues?.distancesKm} />
      </div>
      {existing && (existing.published || existing.closed) && date && date !== existing.date && (
        <p className="date-alert" role="status">
          <CalendarDays size={16} />{" "}
          {existing.closed
            ? "A escala anterior ficará vinculada à data antiga. Monte a escala da nova data após salvar."
            : "Ao salvar a nova data, as respostas serão zeradas e a equipe precisará responder novamente."}
        </p>
      )}
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <div className="dialog-actions">
        <button className="button primary" disabled={busy}>
          {busy ? "Salvando…" : existing ? "Salvar alterações" : "Salvar rascunho"}{" "}
          <Check size={18} />
        </button>
      </div>
    </form>
  );
}

function ResponseForm({
  event,
  available,
  save,
  cancel,
}: {
  event: PhotographerEvent;
  available?: boolean;
  save: (available: boolean) => Promise<void>;
  cancel: () => void;
}) {
  const { busy, error, submit } = useSubmit();
  const question =
    available === undefined
      ? "Confirme sua disponibilidade para este evento."
      : available
        ? "Confirma que está disponível para este evento?"
        : "Confirma que não está disponível para este evento?";
  return (
    <form
      method="post"
      onSubmit={(submission) =>
        void submit(submission, (values) => {
          const chosen = values.get("available");
          if (available === undefined && chosen !== "yes" && chosen !== "no") {
            throw new RequestError("Escolha uma opção de disponibilidade.", 400);
          }
          return save(available ?? chosen === "yes");
        })
      }
    >
      {available !== undefined && (
        <span className={"count " + (available ? "available" : "unavailable")}>
          {available ? <Check size={16} /> : <X size={16} />}
          {available ? "Estou disponível" : "Não estou disponível"}
        </span>
      )}
      <h2 id="dialog-title">{event.name}</h2>
      <EventMetadata event={event} showYear />
      <p className="dialog-subtitle">{question}</p>
      {available === undefined && (
        <fieldset className="reconfirm-options">
          <legend>
            {event.needsReconfirmation ? "Disponibilidade para a nova data" : "Sua resposta"}
          </legend>
          <label>
            <input
              type="radio"
              name="available"
              value="yes"
              defaultChecked={event.reply?.available === true}
              required
            />{" "}
            Estou disponível
          </label>
          <label>
            <input
              type="radio"
              name="available"
              value="no"
              defaultChecked={event.reply?.available === false && !event.reply.assignedByAdmin}
              required
            />{" "}
            Não estou disponível
          </label>
        </fieldset>
      )}
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <div className="dialog-actions">
        <button type="button" className="button outline" disabled={busy} onClick={cancel}>
          Cancelar
        </button>
        <button className="button primary" disabled={busy}>
          {busy ? "Enviando…" : "Confirmar"} <Check size={18} />
        </button>
      </div>
    </form>
  );
}

function TeamSelection({
  event,
  save,
}: {
  event: AdminEvent;
  save: (event: AdminEvent, confirmedIds: string[]) => Promise<void>;
}) {
  const [snapshot] = useState(event);
  const { busy, error, submit } = useSubmit();
  const candidates = snapshot.replies.filter((reply) => reply.available || reply.assignedByAdmin);
  if (!candidates.length)
    return <p className="dialog-subtitle">Nenhum fotógrafo inscrito neste evento.</p>;
  return (
    <form
      className="team-selection"
      method="post"
      onSubmit={(submission) =>
        void submit(submission, (fields) =>
          save(snapshot, fields.getAll("confirmedId").map(String)),
        )
      }
    >
      <fieldset disabled={busy || !snapshot.selectionVersion}>
        <legend>Selecionar fotógrafos</legend>
        <p className="dialog-subtitle">
          Marque quem vai participar. Ao salvar, quem ficar desmarcado verá que não foi confirmado.
        </p>
        {candidates.map((reply) => (
          <label className="selection-candidate" key={reply.id}>
            <input
              type="checkbox"
              name="confirmedId"
              value={reply.id}
              defaultChecked={reply.selection === "confirmed"}
            />
            <span>
              {reply.name}
              <small>{selectionLabels[reply.selection ?? "pending"]}</small>
            </span>
          </label>
        ))}
        <div className="dialog-actions">
          <button className="button primary">
            {busy ? "Salvando…" : "Salvar seleção"} <Check size={17} />
          </button>
        </div>
      </fieldset>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
    </form>
  );
}

function RegistrationList({
  event,
  view,
  review,
}: {
  event: AdminEvent;
  view: RegistrationView;
  review: (event: AdminEvent, decision: RegistrationDecision) => Promise<void>;
}) {
  const { busy, error, submit } = useSubmit();
  const replies = event.replies.filter((reply) =>
    view === "available" ? reply.available : !reply.available && !reply.assignedByAdmin,
  );
  if (!replies.length)
    return (
      <p className="registration-empty" role="status">
        {view === "available"
          ? "Nenhum fotógrafo inscrito neste evento."
          : "Nenhum fotógrafo informou indisponibilidade neste evento."}
      </p>
    );
  return (
    <form
      className="registration-list"
      method="post"
      onSubmit={(submission) => {
        const button = (submission.nativeEvent as SubmitEvent)
          .submitter as HTMLButtonElement | null;
        const selection = button?.dataset.selection;
        if (!button || (selection !== "confirmed" && selection !== "declined")) {
          submission.preventDefault();
          return;
        }
        void submit(submission, () => review(event, { replyId: button.value, selection }));
      }}
    >
      <ul>
        {replies.map((reply) => (
          <li key={reply.id}>
            <div className="registration-name">
              <strong>{reply.name}</strong>
              {view === "available" && (
                <span className={`registration-status ${reply.selection ?? "pending"}`}>
                  {reply.selection === "confirmed"
                    ? "Aprovado"
                    : reply.selection === "declined"
                      ? "Reprovado"
                      : "Aguardando aprovação"}
                </span>
              )}
            </div>
            {view === "available" && (
              <div className="registration-actions">
                <button
                  className="button outline approve"
                  type="submit"
                  value={reply.id}
                  data-selection="confirmed"
                  aria-label={`Aprovar ${reply.name}`}
                  disabled={busy || !event.selectionVersion || reply.selection === "confirmed"}
                >
                  <Check size={18} /> Aprovar
                </button>
                <button
                  className="button outline danger-light"
                  type="submit"
                  value={reply.id}
                  data-selection="declined"
                  aria-label={`Reprovar ${reply.name}`}
                  disabled={busy || !event.selectionVersion || reply.selection === "declined"}
                >
                  <X size={18} /> Reprovar
                </button>
              </div>
            )}
          </li>
        ))}
      </ul>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      {busy && (
        <p className="dialog-subtitle" role="status">
          Salvando decisão…
        </p>
      )}
    </form>
  );
}

function UnavailableReplies({ replies }: { replies: AdminReply[] }) {
  if (!replies.length) return null;
  return (
    <section className="reply-group">
      <h3>
        <X size={17} />
        Indisponíveis <span>{replies.length}</span>
      </h3>
      <ul>
        {replies.map((reply) => (
          <li key={reply.id}>{reply.name}</li>
        ))}
      </ul>
    </section>
  );
}

function InviteForm({ invite }: { invite: string }) {
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  async function copy() {
    try {
      await navigator.clipboard.writeText(invite);
      setCopied(true);
      setCopyError(false);
    } catch {
      field.current?.select();
      setCopyError(true);
    }
  }
  return (
    <div>
      <h2 id="dialog-title">Link da agenda</h2>
      <div className="form-fields">
        <label>
          Link da agenda{" "}
          <input
            ref={field}
            readOnly
            value={invite}
            onFocus={(event) => event.currentTarget.select()}
          />
        </label>
      </div>
      {copyError && (
        <p className="form-error" role="alert">
          Selecione e copie o link acima.
        </p>
      )}
      <div className="dialog-actions">
        <button className="button primary" onClick={() => void copy()}>
          {copied ? <Check size={18} /> : <Link2 size={18} />}
          {copied ? "Link copiado" : "Copiar link"}
        </button>
      </div>
    </div>
  );
}

function ConfirmRemove({
  event,
  remove,
  cancel,
}: {
  event: AdminEvent;
  remove: () => Promise<void>;
  cancel: () => void;
}) {
  const { busy, error, submit } = useSubmit();
  return (
    <form method="post" onSubmit={(submission) => void submit(submission, remove)}>
      <h2 id="dialog-title">Excluir evento?</h2>
      <p className="dialog-subtitle">
        O evento <strong>{event.name}</strong> e suas respostas serão excluídos da agenda.
      </p>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <div className="dialog-actions">
        <button type="button" className="button outline" onClick={cancel}>
          Cancelar
        </button>
        <button className="button danger" disabled={busy}>
          {busy ? "Excluindo…" : "Excluir evento"}
        </button>
      </div>
    </form>
  );
}
