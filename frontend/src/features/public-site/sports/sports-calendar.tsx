"use client";
import Link from "next/link";
import { SportsWords, SportsOrbits } from "@/features/public-site/sports/sports-motion";
import {
  ArrowDown,
  ArrowLeft,
  ArrowUpRight,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock3,
  MapPin,
  Pause,
  Play,
  Route,
  Ticket,
  UsersRound,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { SiteCalendarEvent } from "@/features/public-site/shared/company-model";
import {
  calendarEventPath,
  racesByDate,
  calendarWhatsapp,
  dateLabel,
  kitPriceLabel,
  registrationLabel,
  isThisWeek,
  monthLabel,
  monthRaces,
  shiftMonth,
  upcomingRaces,
} from "@/features/public-site/sports/sports-calendar-model";
import { RaceEventShare } from "./sports-event-share";
import { RacePoster } from "./sports-poster";
const calendarUrl = "/site/previa/esporte/calendario";
export { calendarUrl };

function RaceCover({ event }: { event: SiteCalendarEvent }) {
  const [failed, setFailed] = useState(false);
  return (
    <div className={`race-cover ${event.demo ? "race-cover-example" : ""}`}>
      {event.coverUrl && !failed ? (
        <img
          src={event.coverUrl}
          alt={event.demo ? "" : `Cartaz de ${event.title}`}
          loading="lazy"
          onError={() => setFailed(true)}
          referrerPolicy="no-referrer"
        />
      ) : (
        <div className="race-no-cover">
          <CalendarDays size={38} />
          <span>ALPHA SET</span>
        </div>
      )}
      {event.demo && (
        <div className="race-demo-art">
          <strong>{event.title}</strong>
          <span>{dateLabel(event.eventDate)}</span>
        </div>
      )}
      {event.demo && <small className="race-example-label">Demonstração</small>}
      {event.coverUrl && !failed && !event.demo && <RacePoster event={event} />}
    </div>
  );
}
function Registration({ event, phone }: { event: SiteCalendarEvent; phone: string }) {
  const href = calendarWhatsapp(event.whatsapp || phone, event);
  if (!href)
    return (
      <span className="race-registration race-registration-inactive">
        {registrationLabel(event)}
      </span>
    );
  return (
    <a className="race-registration" href={href} target="_blank" rel="noopener noreferrer">
      Inscrever-se <ArrowUpRight size={17} />
    </a>
  );
}
export function RaceCard({
  event,
  phone,
  featured = false,
  today = "",
  calendarPath = calendarUrl,
  mobileHidden = false,
}: {
  event: SiteCalendarEvent;
  phone: string;
  featured?: boolean;
  today?: string;
  calendarPath?: string;
  mobileHidden?: boolean;
}) {
  return (
    <article
      data-reveal
      id={featured ? undefined : `evento-${event.id}`}
      tabIndex={featured ? undefined : -1}
      className={`race-card${featured ? " race-featured-card" : ""}${mobileHidden ? " race-mobile-hidden" : ""}`}
    >
      <RaceCover key={event.coverUrl} event={event} />
      <div className="race-card-body">
        <div className="race-card-heading">
          {featured && (
            <span className="race-timing">
              {isThisWeek(event.eventDate, today) ? "NESTA SEMANA" : "PRÓXIMAS LARGADAS"}
            </span>
          )}
          <span className="race-modality">{event.modality}</span>
          <h3>{event.title}</h3>
          <div className="race-date">
            <CalendarDays size={20} />
            <time dateTime={event.eventDate}>{dateLabel(event.eventDate)}</time>
          </div>
        </div>
        <dl className="race-details">
          {event.gatheringTime && (
            <div>
              <dt>
                <Clock3 size={15} />
                Concentração
              </dt>
              <dd>{event.gatheringTime}</dd>
            </div>
          )}
          <div>
            <dt>
              <Clock3 size={15} />
              Largada
            </dt>
            <dd>{event.startTime}</dd>
          </div>
          <div className="race-location">
            <dt>
              <MapPin size={15} />
              Local
            </dt>
            <dd>
              {event.location}
              {event.city && <span className="race-city">{event.city}</span>}
            </dd>
          </div>
          {event.distances && (
            <div>
              <dt>
                <Route size={15} />
                Percursos
              </dt>
              <dd>{event.distances}</dd>
            </div>
          )}
          {kitPriceLabel(event.kitPriceCents) && (
            <div className="race-kit">
              <dt>
                <Ticket size={16} />
                Valor do kit
              </dt>
              <dd>{kitPriceLabel(event.kitPriceCents)}</dd>
            </div>
          )}
          {event.organizer && (
            <div className="race-organizer">
              <dt>
                <UsersRound size={16} />
                Organizador
              </dt>
              <dd>{event.organizer}</dd>
            </div>
          )}
        </dl>
        {featured && (
          <div className="race-mobile-summary">
            {event.distances && (
              <p>
                <Route size={14} />
                {event.distances}
              </p>
            )}
            <Link className="race-learn-more" href={calendarEventPath(calendarPath, event.id)}>
              Saiba mais <ArrowUpRight size={16} />
            </Link>
          </div>
        )}
        <div className="race-actions">
          <Registration event={event} phone={phone} />
          <RaceEventShare event={event} calendarPath={calendarPath} />
        </div>
      </div>
    </article>
  );
}
export function FeaturedRaces({
  events,
  today,
  phone,
  calendarPath = calendarUrl,
}: {
  events: SiteCalendarEvent[];
  today: string;
  phone: string;
  calendarPath?: string;
}) {
  const upcoming = upcomingRaces(events, today),
    track = useRef<HTMLDivElement>(null);
  const [page, setPage] = useState(0),
    [paused, setPaused] = useState(false),
    [hovering, setHovering] = useState(false),
    [reduced, setReduced] = useState(true),
    [mobile, setMobile] = useState(false);
  useEffect(() => {
    const motion = matchMedia("(prefers-reduced-motion: reduce)"),
      width = matchMedia("(max-width: 760px)");
    const change = () => {
      setReduced(motion.matches);
      setMobile(width.matches);
    };
    change();
    motion.addEventListener("change", change);
    width.addEventListener("change", change);
    return () => {
      motion.removeEventListener("change", change);
      width.removeEventListener("change", change);
    };
  }, []);
  const step = 2,
    pages = Math.ceil(upcoming.length / step);
  function go(next: number) {
    const index = Math.max(0, Math.min(pages - 1, next));
    setPage(index);
    const element = track.current?.children[index * step] as HTMLElement | undefined;
    if (element)
      track.current?.scrollTo({
        left: element.offsetLeft - (track.current.children[0] as HTMLElement).offsetLeft,
        behavior: reduced ? "auto" : "smooth",
      });
  }
  useEffect(() => {
    setPage(0);
    track.current?.scrollTo({ left: 0, behavior: "instant" });
  }, [mobile]);
  useEffect(() => {
    if (paused || hovering || reduced || pages < 2) return;
    const timer = setInterval(() => go((page + 1) % pages), 6500);
    return () => clearInterval(timer);
  }, [page, pages, paused, hovering, reduced, mobile]);
  return (
    <section
      className="race-featured"
      aria-label="Eventos em destaque"
      onMouseEnter={() => setHovering(true)}
      onMouseLeave={() => setHovering(false)}
      onFocusCapture={() => setHovering(true)}
      onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setHovering(false);
      }}
    >
      <SportsOrbits />
      <div className="race-featured-heading" data-reveal>
        <div>
          <span className="sport-section-label">O ESPORTE TEM ENCONTRO MARCADO</span>
          <h1>
            <SportsWords text="Eventos em" />{" "}
            <em>
              <SportsWords text="destaque." offset={2} />
            </em>
          </h1>
        </div>
        <div className="race-featured-controls">
          <Link href={calendarPath}>
            Ver calendário <ArrowUpRight size={16} />
          </Link>
          {pages > 1 && (
            <>
              <button
                onClick={() => go(page === 0 ? pages - 1 : page - 1)}
                aria-label="Eventos em destaque anteriores"
              >
                <ChevronLeft size={20} />
              </button>
              <button
                onClick={() => go((page + 1) % pages)}
                aria-label="Próximos eventos em destaque"
              >
                <ChevronRight size={20} />
              </button>
              <button
                onClick={() => setPaused(!paused)}
                disabled={reduced}
                aria-label={
                  paused || reduced
                    ? "Reproduzir destaques de eventos"
                    : "Pausar destaques de eventos"
                }
              >
                {paused || reduced ? <Play size={16} /> : <Pause size={16} />}
              </button>
            </>
          )}
        </div>
      </div>
      {upcoming.length ? (
        <div
          className="race-featured-track"
          ref={track}
          onScroll={() => {
            const item = track.current?.children[0] as HTMLElement | undefined;
            if (item && track.current)
              setPage(
                Math.min(
                  pages - 1,
                  Math.round(
                    track.current.scrollLeft / ((item.offsetWidth + (mobile ? 12 : 20)) * step),
                  ),
                ),
              );
          }}
        >
          {upcoming.map((event) => (
            <RaceCard
              key={event.id}
              event={event}
              phone={phone}
              featured
              today={today}
              calendarPath={calendarPath}
            />
          ))}
        </div>
      ) : (
        <div className="race-empty" data-reveal>
          <CalendarDays size={28} />
          <h2>Novas largadas em breve.</h2>
          <p>Os próximos eventos cadastrados vão aparecer aqui.</p>
          <Link className="sport-calendar-cta" href={calendarPath}>
            Explorar calendário <ArrowUpRight size={16} />
          </Link>
        </div>
      )}
      {pages > 1 && (
        <p className="race-slide-count" aria-live="off">
          {Math.min(page + 1, pages)} / {pages}
        </p>
      )}
    </section>
  );
}
export function RaceCalendar({
  events,
  today,
  phone,
  homeUrl = "/site/previa/esporte",
}: {
  events: SiteCalendarEvent[];
  today: string;
  phone: string;
  homeUrl?: string;
}) {
  const [month, setMonth] = useState(today.slice(0, 7)),
    rows = monthRaces(events, month, today),
    title = monthLabel(month);
  const [visibleByDate, setVisibleByDate] = useState<Record<string, number>>({}),
    [selectedId, setSelectedId] = useState("");
  const openedTarget = useRef(false);
  // Um destaque pode apontar para outro mês ou para um evento após os três iniciais.
  useEffect(() => {
    if (openedTarget.current) return;
    const id = new URLSearchParams(window.location.search).get("evento");
    const selected = events.find(
      (event) => event.id === id && event.published && event.eventDate >= today,
    );
    if (!selected) return;
    openedTarget.current = true;
    setMonth(selected.eventDate.slice(0, 7));
    const day = monthRaces(events, selected.eventDate.slice(0, 7), today).filter(
      (event) => event.eventDate === selected.eventDate,
    );
    setVisibleByDate({
      [selected.eventDate]: Math.ceil((day.findIndex((event) => event.id === id) + 1) / 3) * 3,
    });
    setSelectedId(selected.id);
  }, [events, today]);
  useEffect(() => {
    if (!selectedId || !rows.some((event) => event.id === selectedId)) return;
    const frame = requestAnimationFrame(() => {
      const card = document.getElementById(`evento-${selectedId}`);
      card?.scrollIntoView({ block: "start" });
      card?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [month, selectedId]);
  return (
    <section className="race-calendar sport-orbit-section" aria-labelledby="race-calendar-title">
      <SportsOrbits follow />
      <Link className="race-back" href={homeUrl}>
        <ArrowLeft size={17} />
        Voltar ao Esporte
      </Link>
      <div className="race-calendar-intro" data-reveal>
        <span className="sport-section-label">ALPHA SET • AGENDA ESPORTIVA</span>
        <h1 id="race-calendar-title">
          <SportsWords text="Seu próximo" />{" "}
          <em>
            <SportsWords text="desafio." offset={2} />
          </em>
        </h1>
        <p>Escolha o mês, conheça os eventos e fale com a gente sobre sua inscrição.</p>
      </div>
      <div className="race-month-navigation" data-reveal>
        <button
          disabled={month === "2000-01"}
          onClick={() => setMonth(shiftMonth(month, -1))}
          aria-label="Mês anterior"
        >
          <ChevronLeft size={21} />
          <span>Mês anterior</span>
        </button>
        <div>
          <CalendarDays size={22} />
          <h2 aria-live="polite">{title}</h2>
        </div>
        <button
          disabled={month === "2099-12"}
          onClick={() => setMonth(shiftMonth(month, 1))}
          aria-label="Próximo mês"
        >
          <span>Próximo mês</span>
          <ChevronRight size={21} />
        </button>
      </div>
      <p className="race-month-count">
        {rows.length} {rows.length === 1 ? "evento neste mês" : "eventos neste mês"}
        {month !== today.slice(0, 7) && (
          <button onClick={() => setMonth(today.slice(0, 7))}>Voltar ao mês atual</button>
        )}
      </p>
      {rows.length ? (
        <div className="race-month-grid">
          {racesByDate(rows).map(({ date, races }) => {
            const visible = visibleByDate[date] || 3;
            return (
              <div className="race-day-group" key={date}>
                <h2 className="race-day-title">
                  <time dateTime={date}>{dateLabel(date)}</time>
                </h2>
                {races.map((event, index) => (
                  <RaceCard
                    key={event.id}
                    event={event}
                    phone={phone}
                    mobileHidden={index >= visible}
                    calendarPath={`${homeUrl}/calendario`}
                  />
                ))}
                {races.length > visible && (
                  <button
                    className="race-more-events"
                    onClick={() =>
                      setVisibleByDate((values) => ({ ...values, [date]: visible + 3 }))
                    }
                  >
                    Mais eventos <span>({races.length - visible})</span>
                    <ArrowDown size={17} />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="race-empty" data-reveal>
          <CalendarDays size={34} />
          <h2>Nenhum evento em {title}.</h2>
          <p>Explore os outros meses para encontrar a sua próxima largada.</p>
        </div>
      )}
      <p className="race-whatsapp-note">
        Inscrições pelo WhatsApp do organizador, quando estiverem abertas.
      </p>
    </section>
  );
}
