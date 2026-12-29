"use client";
import { useSportsToday } from "./use-sports-today";

import Link from "next/link";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpRight,
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  CalendarDays,
  Clock3,
  Image as ImageIcon,
  Menu,
  MessageCircle,
  Moon,
  Search,
  Sun,
  X,
} from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import type {
  InstagramPost,
  SiteData,
  SiteVisualItem,
} from "@/features/public-site/shared/company-model";
import { visualItems } from "@/features/public-site/shared/company-model";
import {
  contactWhatsapp,
  instagramHandle,
  matchesAlbum,
  releaseCountdown,
  sportsEvents,
} from "@/features/public-site/sports/sports-model";
import type { AlbumPlatform, SportsEntry } from "@/features/public-site/sports/sports-model";
import { SportsArtwork } from "@/features/public-site/sports/sports-artwork";
import { FeaturedRaces, RaceCalendar } from "@/features/public-site/sports/sports-calendar";
import { SportsWords, SportsOrbits } from "@/features/public-site/sports/sports-motion";
import { WorkCarousel } from "@/features/public-site/sports/sports-work-carousel";
import { SiteUniverseInvite } from "@/features/public-site/shared/site-universe-invite";
import {
  previewWorkItems,
  workDescription,
} from "@/features/public-site/sports/sports-media-model";
import { calendarExamples } from "@/features/public-site/sports/sports-calendar-model";
import "@/features/public-site/sports/styles/sports-site.css";
import "@/features/public-site/sports/styles/sports-calendar.css";
import "@/features/public-site/sports/styles/sports-polish.css";
import "@/features/public-site/sports/styles/sports-identity.css";
import "@/features/public-site/sports/styles/sports-pages.css";

function Instagram({ size = 20 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      aria-hidden="true"
    >
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.5" cy="6.5" r=".9" fill="currentColor" stroke="none" />
    </svg>
  );
}

const samplePosts: InstagramPost[] = [
  "Bastidores de mais uma cobertura.",
  "Seu esforço. Nosso olhar.",
  "A emoção que a fotografia guarda.",
  "Encontros que o esporte proporciona.",
  "Prontos para a próxima largada.",
  "Mais histórias nas nossas lentes.",
].map((caption, index) => ({
  id: `sample-${index}`,
  caption,
  imageUrl: "/capa-corrida.jpg",
  url: "",
  timestamp: "",
}));

function SafeImage({
  src,
  alt,
  className,
  eager = false,
}: {
  src: string;
  alt: string;
  className?: string;
  eager?: boolean;
}) {
  const [broken, setBroken] = useState(false);
  return broken || !src ? (
    <div className={`sport-image-fallback ${className || ""}`}>
      <Camera size={38} aria-hidden="true" />
      <span>ALPHA SET</span>
    </div>
  ) : (
    <img
      className={className}
      src={src}
      alt={alt}
      loading={eager ? "eager" : "lazy"}
      referrerPolicy="no-referrer"
      onError={() => setBroken(true)}
    />
  );
}

function AlbumRelease({ entry }: { entry: SportsEntry }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    if (entry.availability !== "pending" || !entry.availableAt) return;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [entry.availability, entry.availableAt]);
  const countdown = now === null ? "" : releaseCountdown(entry.availableAt, now);
  return (
    <>
      <div className="sport-album-meta">
        <time dateTime={entry.eventDate}>{entry.eventDate.split("-").reverse().join("/")}</time>
        {!entry.demo && entry.availability === "available" && (
          <span className="sport-album-status available">Publicado</span>
        )}
        {!entry.demo && entry.availability === "pending" && (
          <span className="sport-album-status pending" title="Aguardando publicação na plataforma">
            <Clock3 size={12} />
            Aguardando
          </span>
        )}
      </div>
      {entry.availability === "pending" && entry.availableAt && (
        <p className="sport-album-countdown">
          {countdown ? (
            <>
              Liberação prevista em <strong>{countdown}</strong>
            </>
          ) : (
            "Liberação a confirmar na plataforma"
          )}
        </p>
      )}
    </>
  );
}

function SportsEventCard({
  entry,
  handle,
  index,
  example,
}: {
  entry: SportsEntry;
  handle: string;
  index: number;
  example: () => void;
}) {
  const cover = (
    <div className={`sport-event-cover sport-poster-${index % 6}`}>
      {entry.demo ? (
        <>
          <SafeImage src="/capa-corrida.jpg" alt="" />
          <div className="sport-demo-poster">
            <strong>
              FOTOS
              <br />
              LIBERADAS
            </strong>
            <b>{entry.title}</b>
            <small>PRÉVIA DE EVENTO</small>
          </div>
        </>
      ) : (
        <SafeImage src={entry.coverUrl} alt={entry.title} />
      )}
      {entry.demo && <span className="sport-demo-badge">Demonstração</span>}
    </div>
  );
  return (
    <article className="sport-event-card" data-reveal>
      {entry.demo ? (
        <button
          className="sport-event-image"
          onClick={example}
          aria-label={`Ver exemplo de ${entry.title}`}
        >
          {cover}
        </button>
      ) : entry.availability === "pending" ? (
        <div className="sport-event-image">{cover}</div>
      ) : (
        <a
          className="sport-event-image"
          href={entry.externalUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Ver fotos de ${entry.title}`}
        >
          {cover}
        </a>
      )}
      <div className="sport-event-body">
        <AlbumRelease entry={entry} />
        <h3>{entry.title}</h3>
        <p>{handle}</p>
        <div className="sport-event-bottom">
          {entry.availability === "pending" ? (
            <span className="sport-awaiting">
              <Clock3 size={15} />
              Aguardando publicação
            </span>
          ) : entry.demo ? (
            <button onClick={example}>
              <span>VEJA SUAS FOTOS AQUI</span> <ArrowUpRight size={18} aria-hidden="true" />
            </button>
          ) : (
            <a href={entry.externalUrl} target="_blank" rel="noopener noreferrer">
              <span>VEJA SUAS FOTOS AQUI</span> <ArrowUpRight size={18} aria-hidden="true" />
            </a>
          )}
        </div>
      </div>
    </article>
  );
}

export function SportsSite({
  data,
  today: initialToday,
  page = "home",
  preview = true,
}: {
  data: SiteData;
  today: string;
  page?: "home" | "calendar" | "artwork";
  preview?: boolean;
}) {
  const s = data.settings,
    handle = instagramHandle(s.sportsInstagram);
  const [dark, setDark] = useState(false),
    [drawer, setDrawer] = useState(false),
    [reduceMotion, setReduceMotion] = useState(false);
  const today = useSportsToday(initialToday);
  const [eventDate, setEventDate] = useState(""),
    [platform, setPlatform] = useState<AlbumPlatform>("");
  const [query, setQuery] = useState(""),
    [visible, setVisible] = useState(6),
    [instagramPage, setInstagramPage] = useState(0);
  const [notice, setNotice] = useState(""),
    [subject, setSubject] = useState("");
  const root = useRef<HTMLDivElement>(null);
  const albumSection = useRef<HTMLElement>(null),
    albumControls = useRef<HTMLDivElement>(null),
    albumTitle = useRef<HTMLHeadingElement>(null);
  const listingScroll = useRef<{ action: "more" | "less" | "reset"; top: number } | null>(null);
  function changeAlbums(action: "more" | "less" | "reset") {
    const controls = albumControls.current;
    listingScroll.current = {
      action,
      top: Math.max(
        80,
        Math.min(controls?.getBoundingClientRect().top || 80, window.innerHeight - 120),
      ),
    };
    setVisible((count) =>
      action === "reset" ? 6 : action === "more" ? count + 6 : Math.max(6, count - 6),
    );
  }
  useLayoutEffect(() => {
    const anchor = listingScroll.current,
      controls = albumControls.current;
    if (!anchor || !controls) return;
    listingScroll.current = null;
    const target = anchor.action === "reset" ? albumSection.current : controls;
    if (target)
      window.scrollTo({
        top: Math.max(
          0,
          window.scrollY +
            target.getBoundingClientRect().top -
            (anchor.action === "reset" ? 24 : anchor.top),
        ),
        behavior: reduceMotion || anchor.action !== "more" ? "instant" : "smooth",
      });
    if (anchor.action === "reset") albumTitle.current?.focus({ preventScroll: true });
    else if (!controls.contains(document.activeElement))
      (
        controls.querySelector<HTMLButtonElement>(`[data-list-action="${anchor.action}"]`) ||
        controls.querySelector<HTMLButtonElement>("button")
      )?.focus({ preventScroll: true });
  }, [visible, reduceMotion]);
  const [motionReady, setMotionReady] = useState(false);
  const menuDialog = useRef<HTMLDialogElement>(null),
    infoDialog = useRef<HTMLDialogElement>(null),
    instagramTrack = useRef<HTMLDivElement>(null);
  const configuredWorks = visualItems(s.sportsWorkItems);
  const examples = preview && s.sportsPublished !== "true";
  const works = configuredWorks.length
    ? configuredWorks.slice(0, 15)
    : examples
      ? previewWorkItems(data)
      : data.entries
          .filter((e) => e.published && e.segment === "sports" && e.coverUrl)
          .slice(0, 15)
          .map((e) => ({ title: e.title, imageUrl: e.coverUrl, description: "", url: "" }));
  const manualPosts = visualItems(s.sportsInstagramItems).map((item, index) => ({
    id: `manual-${index}`,
    caption: item.description || item.title,
    imageUrl: item.imageUrl,
    url: item.url,
    timestamp: "",
  }));
  const posts: InstagramPost[] = data.instagram?.posts.length
    ? data.instagram.posts
    : manualPosts.length
      ? manualPosts
      : examples
        ? samplePosts
        : [];
  const illustration = examples && !data.instagram?.posts.length && !manualPosts.length;
  const events = sportsEvents(data.entries, examples && s.sportsDemoEvents !== "false").filter(
    (entry) => matchesAlbum(entry, query, eventDate, platform),
  );
  const publishedCalendar = (data.calendarEvents || []).filter(
    (event) => event.published && event.eventDate >= today,
  );
  const calendarEvents =
    data.calendarEvents === undefined && examples ? calendarExamples(today) : publishedCalendar;
  const homeUrl = preview ? "/site/previa/esporte" : "/esporte";
  const calendarUrl = `${homeUrl}/calendario`;
  const homeAnchor = (anchor: string) => (page === "home" ? anchor : homeUrl + anchor);
  const phone = s.sportsWhatsapp || s.whatsapp;

  useEffect(() => {
    try {
      setDark(localStorage.getItem("alpha-sport-theme") === "dark");
    } catch {}
    const media = matchMedia("(prefers-reduced-motion: reduce)");
    const change = () => setReduceMotion(media.matches);
    change();
    media.addEventListener("change", change);
    return () => media.removeEventListener("change", change);
  }, []);
  useEffect(() => {
    if (!drawer) return;
    menuDialog.current?.showModal();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = overflow;
      menuDialog.current?.close();
    };
  }, [drawer]);
  useEffect(() => {
    if (notice) infoDialog.current?.showModal();
  }, [notice]);

  useEffect(() => {
    setMotionReady(false);
    const el = root.current;
    if (
      !el ||
      reduceMotion ||
      typeof IntersectionObserver === "undefined" ||
      matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;
    const seen = new WeakSet<Element>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries)
          if (entry.isIntersecting) {
            entry.target.classList.add("sport-revealed");
            observer.unobserve(entry.target);
          }
      },
      { threshold: 0.08, rootMargin: "0px 0px -20px 0px" },
    );
    const register = () => {
      el.querySelectorAll<HTMLElement>("[data-reveal]").forEach((item, index) => {
        if (seen.has(item)) return;
        seen.add(item);
        item.style.setProperty("--sport-reveal-delay", `${(index % 4) * 100}ms`);
        observer.observe(item);
      });
    };
    register();
    setMotionReady(true);
    const changes = new MutationObserver(register);
    changes.observe(el, { childList: true, subtree: true });
    return () => {
      observer.disconnect();
      changes.disconnect();
    };
  }, [page, reduceMotion]);

  function toggleTheme() {
    setDark((value) => {
      try {
        localStorage.setItem("alpha-sport-theme", value ? "light" : "dark");
      } catch {}
      return !value;
    });
  }
  function moveInstagram(direction: number) {
    const track = instagramTrack.current;
    if (!track) return;
    const next = Math.max(
      0,
      Math.min(posts.length - 1, instagramPage + direction * (innerWidth > 750 ? 3 : 1)),
    );
    setInstagramPage(next);
    const item = track.children[next] as HTMLElement | undefined;
    if (item)
      track.scrollTo({
        left: item.offsetLeft - (track.children[0] as HTMLElement).offsetLeft,
        behavior: reduceMotion ? "auto" : "smooth",
      });
  }
  function contact(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    window.open(
      contactWhatsapp(phone, String(fields.get("name")), subject, String(fields.get("message"))),
      "_blank",
      "noopener,noreferrer",
    );
  }
  const navigation = (
    <>
      <Link href={homeUrl} onClick={() => setDrawer(false)}>
        Início
      </Link>
      <Link href={homeAnchor("#fotos")} onClick={() => setDrawer(false)}>
        Suas fotos
      </Link>
      <Link href={calendarUrl} onClick={() => setDrawer(false)}>
        Calendário de eventos
      </Link>
      <Link href={`${homeUrl}/eu-vou`} onClick={() => setDrawer(false)}>
        Arte Eu Vou <ArrowUpRight size={17} />
      </Link>
      <Link href={homeAnchor("#contato")} onClick={() => setDrawer(false)}>
        Fale conosco
      </Link>
      <Link href={homeAnchor("#instagram")} onClick={() => setDrawer(false)}>
        Instagram
      </Link>
      <Link href="/site">Voltar ao gestor</Link>
    </>
  );

  return (
    <div
      ref={root}
      className={`sport-preview${motionReady ? " sport-motion-ready" : ""}`}
      data-theme={dark ? "dark" : "light"}
      data-page={page}
    >
      <a
        href={
          page === "calendar"
            ? "#race-calendar-title"
            : page === "artwork"
              ? "#sport-artwork"
              : "#fotos"
        }
        className="sport-skip"
      >
        Pular para os eventos
      </a>
      <header className="sport-header" data-reveal>
        <div>
          <Link href={homeAnchor("#inicio")} aria-label="Alpha Set Esporte, início">
            <img src="/alpha-set.png" alt="Alpha Set" width="145" height="58" />
          </Link>
          <span>FOTOGRAFIA & FILMES ESPORTIVOS</span>
        </div>
        <button
          className="sport-menu-button"
          aria-label="Abrir menu"
          aria-expanded={drawer}
          onClick={() => setDrawer(true)}
        >
          <span>Menu</span>
          <Menu size={21} />
        </button>
      </header>
      <dialog
        ref={menuDialog}
        className="sport-menu-dialog"
        aria-label="Menu Alpha Set Esporte"
        onCancel={() => setDrawer(false)}
        onClick={(event) => {
          if (event.target === event.currentTarget) setDrawer(false);
        }}
      >
        <div>
          <img src="/alpha-set.png" alt="Alpha Set" width="145" height="58" />
          <button onClick={() => setDrawer(false)} aria-label="Fechar menu">
            <X size={25} />
          </button>
        </div>
        <nav>{navigation}</nav>
      </dialog>
      <main className="sport-main" id="inicio">
        {page === "artwork" ? (
          <SportsArtwork events={calendarEvents} homeUrl={homeUrl} />
        ) : page === "calendar" ? (
          <RaceCalendar events={calendarEvents} today={today} phone={phone} homeUrl={homeUrl} />
        ) : (
          <>
            <FeaturedRaces
              events={calendarEvents}
              today={today}
              phone={phone}
              calendarPath={calendarUrl}
            />
            <section
              className="sport-access sport-orbit-section"
              aria-labelledby="sport-access-title"
            >
              <SportsOrbits side="left" follow />
              <div className="sport-access-heading" data-reveal>
                <h2 id="sport-access-title">
                  <SportsWords text="O que você" />{" "}
                  <em>
                    <SportsWords text="procura?" offset={3} />
                  </em>
                </h2>
              </div>
              <div className="sport-access-grid">
                <a href="#fotos" className="sport-access-card photos" data-reveal>
                  <Camera size={27} />
                  <span>
                    <strong>Suas fotos</strong>
                    <small>Encontre seus registros</small>
                  </span>
                  <ArrowUpRight size={22} />
                </a>
                <Link href={calendarUrl} className="sport-access-card calendar" data-reveal>
                  <CalendarDays size={27} />
                  <span>
                    <strong>Calendário de eventos</strong>
                    <small>Planeje sua próxima largada</small>
                  </span>
                  <ArrowUpRight size={22} />
                </Link>
                <Link href={`${homeUrl}/eu-vou`} className="sport-access-card artwork" data-reveal>
                  <ImageIcon size={27} />
                  <span>
                    <strong>Arte Eu Vou</strong>
                    <small>Seu próximo desafio em uma arte</small>
                  </span>
                  <ArrowUpRight size={22} />
                </Link>
                <a href="#contato" className="sport-access-card contact" data-reveal>
                  <MessageCircle size={27} />
                  <span>
                    <strong>Fale conosco</strong>
                    <small>Converse com a Alpha Set</small>
                  </span>
                  <ArrowUpRight size={22} />
                </a>
              </div>
            </section>

            <section
              ref={albumSection}
              className="sport-events sport-orbit-section"
              id="fotos"
              aria-labelledby="sport-events-title"
            >
              <SportsOrbits follow />
              <div className="sport-section-top" data-reveal>
                <div>
                  <span className="sport-section-label">SUA PROVA EM IMAGENS</span>
                  <h2 ref={albumTitle} tabIndex={-1} id="sport-events-title">
                    <SportsWords text="Encontre" />{" "}
                    <em>
                      <SportsWords text="suas fotos." offset={1} />
                    </em>
                  </h2>
                </div>
                <div className="sport-album-filters">
                  <label className="sport-search">
                    <Search size={19} aria-hidden="true" />
                    <span className="sport-sr">Pesquise seu evento esportivo</span>
                    <input
                      type="search"
                      value={query}
                      placeholder="Nome, cidade ou data do evento..."
                      onChange={(event) => {
                        setQuery(event.target.value);
                        setVisible(6);
                      }}
                    />
                  </label>
                  <label className="sport-date-filter">
                    <CalendarDays size={17} />
                    <span>Data do evento</span>
                    <input
                      type="date"
                      aria-label="Filtrar pela data do evento"
                      value={eventDate}
                      onChange={(event) => {
                        setEventDate(event.target.value);
                        setVisible(6);
                      }}
                    />
                  </label>
                  <label className="sport-platform-filter">
                    <span>Plataforma</span>
                    <select
                      aria-label="Filtrar fotos por plataforma"
                      value={platform}
                      onChange={(event) => {
                        setPlatform(event.target.value as AlbumPlatform);
                        setVisible(6);
                      }}
                    >
                      <option value="">Todas as plataformas</option>
                      <option value="Banlek">Banlek</option>
                      <option value="Fotop">Fotop</option>
                    </select>
                  </label>
                  {eventDate && (
                    <button className="sport-date-clear" onClick={() => setEventDate("")}>
                      Limpar data
                    </button>
                  )}
                </div>
              </div>
              <div className="sport-events-grid">
                {events.slice(0, visible).map((entry, index) => (
                  <SportsEventCard
                    key={entry.id + entry.coverUrl}
                    entry={entry}
                    index={index}
                    handle={handle}
                    example={() =>
                      setNotice(
                        "Este evento é uma demonstração da prévia. Os eventos reais cadastrados no gestor levam diretamente ao álbum informado em Veja suas fotos aqui.",
                      )
                    }
                  />
                ))}
              </div>
              {!events.length && (
                <div className="sport-empty">
                  <Camera size={30} />
                  <h3>
                    {query || eventDate || platform
                      ? "Nenhum evento encontrado"
                      : "Novos registros em breve."}
                  </h3>
                  <p>
                    {query || eventDate || platform
                      ? "Tente outro nome, cidade, data ou plataforma."
                      : "Os próximos eventos vão aparecer por aqui."}
                  </p>
                  {(query || eventDate || platform) && (
                    <button
                      onClick={() => {
                        setQuery("");
                        setEventDate("");
                        setPlatform("");
                        setVisible(6);
                      }}
                    >
                      Limpar busca
                    </button>
                  )}
                </div>
              )}
              <p className="sport-gallery-count" role="status" aria-live="polite">
                {events.length > 0 &&
                  `Mostrando ${Math.min(visible, events.length)} de ${events.length} eventos`}
              </p>
              <div ref={albumControls} className="sport-events-controls">
                {visible < events.length && (
                  <button data-list-action="more" onClick={() => changeAlbums("more")}>
                    Mais eventos <ArrowDown size={17} />
                  </button>
                )}
                {visible > 6 && (
                  <button
                    data-list-action="less"
                    className="secondary"
                    onClick={() => changeAlbums("less")}
                  >
                    Menos eventos <ArrowUp size={17} />
                  </button>
                )}
                {visible > 6 && (visible >= 18 || visible >= events.length) && (
                  <button
                    data-list-action="reset"
                    className="sport-reset-events"
                    onClick={() => changeAlbums("reset")}
                  >
                    Recolher para o início <ArrowUp size={17} />
                  </button>
                )}
              </div>
            </section>

            <section className="sport-work sport-orbit-section" id="trabalhos">
              <SportsOrbits side="left" follow />
              <div className="sport-work-copy" data-reveal>
                <span className="sport-work-eyebrow">
                  <i /> ALPHA SET • NOSSO OLHAR
                </span>
                <h2>
                  <SportsWords text={s.sportsWorkTitle} />
                </h2>
                <p>{workDescription(s.sportsWorkDescription)}</p>
                <a
                  className="sport-action-motion"
                  href="#contato"
                  onClick={() => setSubject("Cobertura de evento")}
                >
                  <span>Solicitar cobertura</span>
                  <ArrowUpRight size={18} />
                </a>
              </div>
              <WorkCarousel
                items={works}
                reducedMotion={reduceMotion}
                illustrative={examples && !configuredWorks.length}
              />
            </section>

            <section
              className="sport-instagram sport-orbit-section"
              id="instagram"
              aria-labelledby="sport-instagram-title"
            >
              <SportsOrbits follow />
              <div className="sport-section-top" data-reveal>
                <div>
                  <span className="sport-section-label">
                    <Instagram size={18} /> {handle}
                  </span>
                  <h2 id="sport-instagram-title">
                    <SportsWords text="Últimas do" />
                    <br />
                    <em>
                      <SportsWords text="Instagram." offset={2} />
                    </em>
                  </h2>
                  <p>
                    {data.instagram?.simulated
                      ? "Instagram simulado para visualização neste ambiente de testes."
                      : illustration
                        ? "Uma prévia do que você vai acompanhar no Instagram da Alpha Set."
                        : data.instagram?.posts.length
                          ? data.instagram.status === "connected" &&
                            data.instagram.includesCollaborations
                            ? "As últimas publicações da Alpha Set no Instagram."
                            : "Publicações da Alpha Set no Instagram."
                          : "Publicações selecionadas do Instagram da Alpha Set."}
                  </p>
                </div>
                <div className="sport-carousel-controls">
                  <button
                    aria-label="Publicações anteriores"
                    onClick={() => moveInstagram(-1)}
                    disabled={instagramPage === 0}
                  >
                    <ChevronLeft size={20} />
                  </button>
                  <button
                    aria-label="Próximas publicações"
                    onClick={() => moveInstagram(1)}
                    disabled={instagramPage >= posts.length - 1}
                  >
                    <ChevronRight size={20} />
                  </button>
                </div>
              </div>
              <div className="sport-instagram-track" ref={instagramTrack}>
                {posts.map((post) => (
                  <a
                    key={post.id}
                    href={post.url || s.sportsInstagram}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="sport-instagram-card"
                    data-reveal
                  >
                    <div>
                      <SafeImage src={post.imageUrl} alt={post.caption} />
                      <span>
                        <Instagram size={21} />
                      </span>
                      {illustration && <small>Prévia ilustrativa</small>}
                    </div>
                    <p>{post.caption}</p>
                    <span>
                      Ver publicação no Instagram
                      <ArrowUpRight size={18} />
                    </span>
                  </a>
                ))}
              </div>
              <a
                className="sport-instagram-profile sport-action-motion"
                href={s.sportsInstagram}
                target="_blank"
                rel="noopener noreferrer"
              >
                <span>Acompanhe nosso Instagram</span>
                <ArrowUpRight size={18} />
              </a>
            </section>

            <section className="sport-contact sport-orbit-section" id="contato">
              <SportsOrbits side="left" follow />
              <div className="sport-contact-copy" data-reveal>
                <span className="sport-section-label">FALE COM A EQUIPE</span>
                <h2>
                  <SportsWords text="Vamos registrar" />
                  <br />
                  <em>
                    <SportsWords text="seu próximo desafio?" offset={2} />
                  </em>
                </h2>
                <p>
                  Vai organizar uma corrida, pedal ou campeonato? Conte com a Alpha Set para
                  registrar a energia do seu evento, da preparação à linha de chegada.
                </p>
                <div className="sport-contact-socials">
                  <a
                    className="sport-action-motion"
                    href={s.sportsInstagram}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Instagram oficial da Alpha Set: ${handle}`}
                  >
                    <Instagram size={19} />
                    <span>{handle}</span>
                    <ArrowUpRight size={17} />
                  </a>
                </div>
              </div>
              <form onSubmit={contact} data-reveal>
                <div className="sport-contact-pair">
                  <label>
                    Seu nome *
                    <input
                      name="name"
                      autoComplete="name"
                      required
                      maxLength={100}
                      placeholder="Como podemos te chamar?"
                    />
                  </label>
                  <label>
                    Seu WhatsApp (opcional)
                    <input
                      name="phone"
                      type="tel"
                      autoComplete="tel"
                      maxLength={25}
                      placeholder="(91) 99999-9999"
                    />
                  </label>
                </div>
                <label>
                  Assunto *
                  <select
                    required
                    value={subject}
                    onChange={(event) => setSubject(event.target.value)}
                  >
                    <option value="">Selecione</option>
                    {["Cobertura de evento", "Parceria", "Dúvida", "Outro"].map((value) => (
                      <option key={value}>{value}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Sua mensagem *
                  <textarea
                    name="message"
                    required
                    maxLength={2000}
                    rows={5}
                    placeholder="Conte um pouco sobre seu evento ou ideia..."
                  />
                </label>
                <button type="submit" className="sport-action-motion">
                  <span>Enviar para o WhatsApp</span>
                  <ArrowUpRight size={18} />
                </button>
                <small>
                  Você vai ao WhatsApp para concluir o envio do seu nome, assunto e mensagem.
                </small>
              </form>
            </section>
            <SiteUniverseInvite to="studio" preview={preview} />
          </>
        )}
      </main>
      <footer className="sport-footer">
        <img src="/alpha-set.png" alt="Alpha Set" width="120" height="48" />
        <p>© {new Date().getFullYear()} Alpha Set. Fotografia e filmes esportivos.</p>
        <span>Barcarena e região, Pará.</span>
      </footer>
      <div className="sport-floating-actions">
        <a href="#inicio" aria-label="Voltar ao topo">
          <ArrowUp size={20} />
        </a>
        <button
          onClick={toggleTheme}
          aria-label={dark ? "Ativar tema claro" : "Ativar tema escuro"}
        >
          {dark ? <Sun size={20} /> : <Moon size={20} />}
        </button>
      </div>
      <dialog
        ref={infoDialog}
        className="sport-info-dialog"
        aria-labelledby="sport-info-title"
        onCancel={() => setNotice("")}
        onClick={(event) => {
          if (event.target === event.currentTarget) {
            infoDialog.current?.close();
            setNotice("");
          }
        }}
      >
        <button
          aria-label="Fechar aviso"
          onClick={() => {
            infoDialog.current?.close();
            setNotice("");
          }}
        >
          <X size={23} />
        </button>
        <Camera size={35} />
        <h2 id="sport-info-title">{preview ? "Prévia Alpha Set" : "Alpha Set Esporte"}</h2>
        <p>{notice}</p>
        <button
          className="sport-info-ok"
          onClick={() => {
            infoDialog.current?.close();
            setNotice("");
          }}
        >
          <Check size={17} /> Entendi
        </button>
      </dialog>
    </div>
  );
}
