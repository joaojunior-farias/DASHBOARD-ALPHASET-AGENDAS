"use client";
import Link from "next/link";
import { SiteUniverseInvite } from "@/features/public-site/shared/site-universe-invite";
import {
  ArrowDown,
  ArrowUpRight,
  Camera,
  Check,
  ExternalLink,
  Menu,
  Search,
  Share2,
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { SiteData, SiteEntry } from "@/features/public-site/shared/company-model";
import "@/features/public-site/studio/styles/company.css";

function Cover({ entry }: { entry: SiteEntry }) {
  const [broken, setBroken] = useState(false);
  return (
    <div className="company-cover">
      {entry.coverUrl && !broken ? (
        <img
          src={entry.coverUrl}
          alt={entry.title}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setBroken(true)}
        />
      ) : (
        <div className="company-cover-empty">
          <Camera size={40} strokeWidth={1} />
          <span>ALPHA SET</span>
          <strong>{entry.title}</strong>
        </div>
      )}
      <span className="company-platform">{entry.platform}</span>
      {entry.featured && <span className="company-featured">Destaque</span>}
    </div>
  );
}
function EventCard({ entry }: { entry: SiteEntry }) {
  const [shared, setShared] = useState(false);
  async function share() {
    try {
      if (navigator.share) await navigator.share({ title: entry.title, url: entry.externalUrl });
      else {
        await navigator.clipboard.writeText(entry.externalUrl);
        setShared(true);
        setTimeout(() => setShared(false), 2500);
      }
    } catch {
      /* Closing the native share dialog is harmless. */
    }
  }
  return (
    <article className="company-card">
      <a
        className="company-card-image"
        href={entry.externalUrl}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`Ver fotos de ${entry.title}`}
      >
        <Cover entry={entry} />
      </a>
      <div className="company-card-content">
        <div className="company-card-meta">
          <time dateTime={entry.eventDate}>{entry.eventDate.split("-").reverse().join(".")}</time>
          <span>{entry.city}</span>
        </div>
        <h3>
          <a href={entry.externalUrl} target="_blank" rel="noopener noreferrer">
            {entry.title}
          </a>
        </h3>
        <p>
          {entry.category ||
            (entry.segment === "sports" ? "Cobertura esportiva" : "Studio e eventos")}
        </p>
        <div className="company-card-bottom">
          <a href={entry.externalUrl} target="_blank" rel="noopener noreferrer">
            Ver fotografias <ArrowUpRight size={19} />
          </a>
          <button
            onClick={() => void share()}
            aria-label={shared ? "Link copiado" : `Compartilhar ${entry.title}`}
          >
            {shared ? <Check size={19} /> : <Share2 size={18} />}
          </button>
        </div>
      </div>
    </article>
  );
}
export function CompanySite({
  data,
  section,
  preview = false,
}: {
  data: SiteData;
  section: "sports" | "studio";
  preview?: boolean;
}) {
  const s = data.settings;
  const home = preview ? "/site" : "/";
  const sportsPath = preview ? "/site/previa/esporte" : "/esporte";
  const studioPath = preview ? "/site/previa/studio" : "/studio";
  const [drawer, setDrawer] = useState(false),
    [query, setQuery] = useState(""),
    [filter, setFilter] = useState("Todos"),
    [page, setPage] = useState(1);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (drawer) {
      dialog.current?.showModal();
      const original = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      return () => {
        document.body.style.overflow = original;
        dialog.current?.close();
      };
    }
  }, [drawer]);
  const whatsapp = `https://wa.me/${s.whatsapp}`;
  const normalize = (v: string) => v.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  const entries = data.entries.filter(
    (e) =>
      e.segment === section &&
      (filter === "Todos" || e.platform === filter) &&
      normalize(e.title + " " + e.city + " " + e.category).includes(normalize(query)),
  );
  const pages = Math.max(1, Math.ceil(entries.length / 9)),
    current = Math.min(page, pages);
  const heading = section === "sports" ? s.sportsTitle : s.studioTitle;
  const description = section === "sports" ? s.sportsDescription : s.studioDescription;
  const menu = (
    <>
      <Link href={home}>{preview ? "Voltar ao painel" : "Escolher área"}</Link>
      <Link href={sportsPath} aria-current={section === "sports" ? "page" : undefined}>
        Esporte
      </Link>
      <Link href={studioPath} aria-current={section === "studio" ? "page" : undefined}>
        Studio e Eventos
      </Link>
      <Link href="#sobre">Quem somos</Link>
    </>
  );
  return (
    <div className="company-site">
      <a className="company-skip" href="#conteudo">
        Pular para o conteúdo
      </a>
      <header className="company-header">
        <Link href={home} aria-label={preview ? "Alpha Set, painel do site" : "Alpha Set, início"}>
          <img src="/alpha-set.png" alt="Alpha Set" width="180" height="72" />
        </Link>
        <nav aria-label="Navegação principal">{menu}</nav>
        <div className="company-header-actions">
          <a className="company-contact" href={whatsapp} target="_blank" rel="noopener noreferrer">
            Vamos conversar <ArrowUpRight size={17} />
          </a>
          <button
            className="company-menu-button"
            onClick={() => setDrawer(true)}
            aria-label="Abrir menu"
            aria-expanded={drawer}
          >
            <Menu size={24} />
          </button>
        </div>
      </header>
      <dialog
        ref={dialog}
        className="company-drawer"
        aria-labelledby="company-menu-title"
        onCancel={() => setDrawer(false)}
        onClick={(e) => {
          if (e.target === e.currentTarget) setDrawer(false);
        }}
      >
        <div className="company-drawer-inner">
          <div className="company-drawer-top">
            <strong id="company-menu-title">
              ALPHA<span>SET</span>
            </strong>
            <button aria-label="Fechar menu" onClick={() => setDrawer(false)}>
              <X size={26} />
            </button>
          </div>
          <span className="company-eyebrow">Escolha seu caminho</span>
          <nav onClick={() => setDrawer(false)} aria-label="Menu lateral">
            {menu}
            <a href={whatsapp} target="_blank" rel="noopener noreferrer">
              Fale com a equipe <ArrowUpRight size={22} />
            </a>
          </nav>
          <div className="company-drawer-footer">
            <p>Fotografia. Filmes. Histórias.</p>
            <a href={s.sportsInstagram} target="_blank" rel="noopener noreferrer">
              Esporte <Camera size={18} />
            </a>
            <a href={s.studioInstagram} target="_blank" rel="noopener noreferrer">
              Studio <Camera size={18} />
            </a>
          </div>
        </div>
      </dialog>
      <main id="conteudo">
        <section className={`company-hero company-hero-${section}`}>
          <div className="company-hero-content">
            <div className="company-eyebrow">
              <span />
              {section === "sports"
                ? "Alpha Set • Fotografia esportiva"
                : "Alpha Set • Studio e Eventos"}
            </div>
            <h1>{heading}</h1>
            <p>{description}</p>
            <div className="company-hero-actions">
              <a
                className="company-btn company-btn-orange"
                href={section === "studio" ? s.portfolioUrl : "#galerias"}
                target={section === "studio" ? "_blank" : undefined}
                rel={section === "studio" ? "noopener noreferrer" : undefined}
              >
                {section === "studio" ? "Conheça o portfólio" : "Encontre suas fotos"}
                <ArrowUpRight size={20} />
              </a>
              <a
                className="company-btn company-btn-light"
                href={whatsapp}
                target="_blank"
                rel="noopener noreferrer"
              >
                Fale com a gente
              </a>
            </div>
          </div>
          <div className="company-hero-art" aria-hidden="true">
            <div className="company-orbit orbit-one" />
            <div className="company-orbit orbit-two" />
            <div className="company-orbit orbit-three" />
            <span className="company-hero-symbol">α</span>
            <span className="company-art-caption">
              CADA MOMENTO
              <br />
              UM NOVO OLHAR.
            </span>
          </div>
          <a className="company-scroll" href="#galerias" aria-label="Ir para galerias">
            <ArrowDown size={18} />
          </a>
        </section>
        <div className="company-ticker" aria-hidden="true">
          <span>ESPORTE</span>
          <i>✳</i>
          <span>STUDIO</span>
          <i>✳</i>
          <span>EVENTOS</span>
          <i>✳</i>
          <span>HISTÓRIAS REAIS</span>
        </div>
        <section className="company-galleries" id="galerias">
          <div className="company-section-top">
            <div>
              <span className="company-eyebrow">Nossas coberturas</span>
              <h2>
                {section === "studio" ? (
                  <>
                    Histórias em <em>imagens.</em>
                  </>
                ) : (
                  <>
                    Você viveu.
                    <br className="company-mobile-break" /> A gente <em>registrou.</em>
                  </>
                )}
              </h2>
              <p>Escolha uma galeria para ver suas fotografias.</p>
            </div>
            <label className="company-search">
              <Search size={21} />
              <span className="company-sr">Buscar evento ou cidade</span>
              <input
                placeholder="Buscar evento ou cidade..."
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setPage(1);
                }}
              />
            </label>
          </div>
          <div className="company-filters" aria-label="Filtrar galerias">
            {(section === "sports" ? ["Todos", "Banlek", "Fotop"] : ["Todos"]).map((f) => (
              <button
                key={f}
                aria-pressed={filter === f}
                onClick={() => {
                  setFilter(f);
                  setPage(1);
                }}
              >
                {f}
              </button>
            ))}
            <span aria-live="polite">
              {entries.length} {entries.length === 1 ? "galeria" : "galerias"}
            </span>
          </div>
          {entries.length ? (
            <>
              <div className="company-grid">
                {entries.slice((current - 1) * 9, current * 9).map((entry) => (
                  <EventCard key={entry.id + entry.coverUrl} entry={entry} />
                ))}
              </div>
              {pages > 1 && (
                <nav className="company-pagination" aria-label="Páginas de galerias">
                  <button disabled={current === 1} onClick={() => setPage(current - 1)}>
                    Anterior
                  </button>
                  <span>
                    Página {current} de {pages}
                  </span>
                  <button disabled={current === pages} onClick={() => setPage(current + 1)}>
                    Próxima
                  </button>
                </nav>
              )}
            </>
          ) : (
            <div className="company-empty">
              <Camera size={32} strokeWidth={1.4} />
              <h3>
                {query || filter !== "Todos"
                  ? "Nenhuma galeria encontrada"
                  : "As histórias continuam por aqui."}
              </h3>
              <p>
                {query || filter !== "Todos"
                  ? "Tente outro nome, cidade ou filtro."
                  : "Enquanto preparamos novas galerias, explore nosso trabalho nas plataformas abaixo."}
              </p>
              {(query || filter !== "Todos") && (
                <button
                  onClick={() => {
                    setQuery("");
                    setFilter("Todos");
                  }}
                >
                  Limpar busca
                </button>
              )}
            </div>
          )}
          <div className="company-platform-links">
            <span>Explore também</span>
            {section !== "studio" && (
              <>
                <a href={s.banlekUrl} target="_blank" rel="noopener noreferrer">
                  Alpha Set na Banlek <ExternalLink size={16} />
                </a>
                <a href={s.fotopUrl} target="_blank" rel="noopener noreferrer">
                  Alpha Set na Fotop <ExternalLink size={16} />
                </a>
              </>
            )}
            {section !== "sports" && (
              <a href={s.portfolioUrl} target="_blank" rel="noopener noreferrer">
                Portfólio Studio <ExternalLink size={16} />
              </a>
            )}
          </div>
        </section>
        <section className="company-about" id="sobre">
          <div>
            <span className="company-eyebrow">Por trás das lentes</span>
            <h2>
              Somos
              <br />
              <span>Alpha Set.</span>
            </h2>
          </div>
          <div>
            <p>{s.about}</p>
            <a
              href={whatsapp}
              className="company-text-link"
              target="_blank"
              rel="noopener noreferrer"
            >
              Conte sua ideia pra gente <ArrowUpRight size={23} />
            </a>
          </div>
        </section>
        <section className="company-cta">
          <span className="company-eyebrow">Vamos criar juntos?</span>
          <h2>
            Seu próximo momento
            <br />
            merece um <em>bom registro.</em>
          </h2>
          <a
            className="company-btn company-btn-orange"
            href={whatsapp}
            target="_blank"
            rel="noopener noreferrer"
          >
            Converse com a Alpha Set <ArrowUpRight size={21} />
          </a>
        </section>
        <SiteUniverseInvite to={section === "studio" ? "sports" : "studio"} preview={preview} />
      </main>
      <footer className="company-footer">
        <Link href={home} className="company-footer-wordmark">
          ALPHA<span>SET</span>
        </Link>
        <p>
          Fotografia e filmes.
          <br />
          Barcarena e região, Pará.
        </p>
        <div>
          <a href={s.sportsInstagram} target="_blank" rel="noopener noreferrer">
            <Camera size={17} /> Esporte
          </a>
          <a href={s.studioInstagram} target="_blank" rel="noopener noreferrer">
            <Camera size={17} /> Studio e Eventos
          </a>
        </div>
        <small>© {new Date().getFullYear()} Alpha Set.</small>
      </footer>
    </div>
  );
}
