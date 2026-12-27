"use client";

import Link from "next/link";
import { ArrowDown, ArrowUp, ArrowUpRight, Camera, Check, ChevronLeft, ChevronRight, Image as ImageIcon, Menu, MessageCircle, Moon, Pause, Play, Search, Sun, Ticket, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import type { InstagramPost, SiteData, SiteVisualItem } from "./company-model";
import { visualItems } from "./company-model";
import { contactWhatsapp, instagramHandle, normalizeSearch, sportsEvents } from "./sports-model";
import type { SportsEntry } from "./sports-model";
import "./sports-site.css";

function Instagram({ size = 20 }: { size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.5" cy="6.5" r=".9" fill="currentColor" stroke="none" /></svg>;
}

const sampleBanners: SiteVisualItem[] = [
  { title: "O SEU PRÓXIMO DESAFIO MERECE UM REGISTRO.", description: "Fotografia e filmes esportivos • Alpha Set", imageUrl: "/capa-corrida.jpg", url: "" },
  { title: "DA LARGADA À SUA CONQUISTA.", description: "Encontre o evento. Reviva a emoção.", imageUrl: "/capa-corrida.jpg", url: "" },
  { title: "CADA PASSO CONTA UMA HISTÓRIA.", description: "O esporte acontece. A Alpha Set registra.", imageUrl: "/capa-corrida.jpg", url: "" },
];
const sampleWorks: SiteVisualItem[] = ["A energia da largada", "Histórias de superação", "A emoção da chegada", "O esporte de perto", "Cada conquista importa", "Momentos que ficam"].map(title => ({ title, description: "", imageUrl: "/capa-corrida.jpg", url: "" }));
const samplePosts: InstagramPost[] = ["Bastidores de mais uma cobertura.", "Seu esforço. Nosso olhar.", "A emoção que a fotografia guarda.", "Encontros que o esporte proporciona.", "Prontos para a próxima largada.", "Mais histórias nas nossas lentes."].map((caption, index) => ({ id: `sample-${index}`, caption, imageUrl: "/capa-corrida.jpg", url: "", timestamp: "" }));

function SafeImage({ src, alt, className, eager = false }: { src: string; alt: string; className?: string; eager?: boolean }) {
  const [broken, setBroken] = useState(false);
  return broken || !src ? <div className={`sport-image-fallback ${className || ""}`}><Camera size={38} aria-hidden="true" /><span>ALPHA SET</span></div>
    : <img className={className} src={src} alt={alt} loading={eager ? "eager" : "lazy"} referrerPolicy="no-referrer" onError={() => setBroken(true)} />;
}

function SportsEventCard({ entry, handle, index, example }: { entry: SportsEntry; handle: string; index: number; example: () => void }) {
  const cover = <div className={`sport-event-cover sport-poster-${index % 6}`}>
    {entry.demo ? <><SafeImage src="/capa-corrida.jpg" alt="" /><div className="sport-demo-poster"><span>ALPHA SET • ESPORTE</span><strong>FOTOS<br />LIBERADAS</strong><b>{entry.title}</b><small>PRÉVIA DE EVENTO</small></div></>
      : <SafeImage src={entry.coverUrl} alt={entry.title} />}
    <span className="sport-event-badge">ALPHA SET • EVENTO</span>{entry.demo && <span className="sport-demo-badge">Demonstração</span>}
  </div>;
  return <article className="sport-event-card">
    {entry.demo ? <button className="sport-event-image" onClick={example} aria-label={`Ver exemplo de ${entry.title}`}>{cover}</button>
      : <a className="sport-event-image" href={entry.externalUrl} target="_blank" rel="noopener noreferrer" aria-label={`Ver fotos de ${entry.title}`}>{cover}</a>}
    <div className="sport-event-body"><time dateTime={entry.eventDate}>{entry.eventDate.split("-").reverse().join("/")}</time><h3>{entry.title}</h3><p>Fotografia: {handle}</p>
      <div className="sport-event-bottom">{entry.demo ? <button onClick={example}>Ver fotografias <Camera size={19} aria-hidden="true" /></button> : <a href={entry.externalUrl} target="_blank" rel="noopener noreferrer">Ver fotografias <Camera size={19} aria-hidden="true" /></a>}</div>
    </div>
  </article>;
}

export function SportsSite({ data }: { data: SiteData }) {
  const s = data.settings, handle = instagramHandle(s.sportsInstagram);
  const [dark, setDark] = useState(false), [drawer, setDrawer] = useState(false), [slide, setSlide] = useState(0), [paused, setPaused] = useState(false), [reduceMotion, setReduceMotion] = useState(false);
  const [query, setQuery] = useState(""), [visible, setVisible] = useState(6), [instagramPage, setInstagramPage] = useState(0);
  const [notice, setNotice] = useState(""), [subject, setSubject] = useState("");
  const menuDialog = useRef<HTMLDialogElement>(null), infoDialog = useRef<HTMLDialogElement>(null), instagramTrack = useRef<HTMLDivElement>(null);
  const banners = visualItems(s.sportsBannerItems).length ? visualItems(s.sportsBannerItems) : sampleBanners;
  const works = visualItems(s.sportsWorkItems).length ? visualItems(s.sportsWorkItems) : sampleWorks;
  const manualPosts = visualItems(s.sportsInstagramItems).map((item, index) => ({ id: `manual-${index}`, caption: item.description || item.title, imageUrl: item.imageUrl, url: item.url, timestamp: "" }));
  const posts: InstagramPost[] = data.instagram?.posts.length ? data.instagram.posts : manualPosts.length ? manualPosts : samplePosts;
  const illustration = !data.instagram?.posts.length && !manualPosts.length;
  const events = sportsEvents(data.entries, s.sportsDemoEvents !== "false").filter(entry => normalizeSearch(entry.title + " " + entry.city + " " + entry.category).includes(normalizeSearch(query)));
  const currentBanner = banners[slide % banners.length];
  const phone = s.sportsWhatsapp || s.whatsapp;

  useEffect(() => {
    try { setDark(localStorage.getItem("alpha-sport-theme") === "dark"); } catch {}
    const media = matchMedia("(prefers-reduced-motion: reduce)");
    const change = () => setReduceMotion(media.matches); change(); media.addEventListener("change", change);
    return () => media.removeEventListener("change", change);
  }, []);
  useEffect(() => {
    if (paused || reduceMotion || banners.length < 2) return;
    const timer = setInterval(() => setSlide(value => (value + 1) % banners.length), 6500);
    return () => clearInterval(timer);
  }, [paused, reduceMotion, banners.length]);
  useEffect(() => {
    if (!drawer) return;
    menuDialog.current?.showModal(); const overflow = document.body.style.overflow; document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = overflow; menuDialog.current?.close(); };
  }, [drawer]);
  useEffect(() => { if (notice) infoDialog.current?.showModal(); }, [notice]);

  function toggleTheme() { setDark(value => { try { localStorage.setItem("alpha-sport-theme", value ? "light" : "dark"); } catch {} return !value; }); }
  function feature(url: string, label: string) {
    setDrawer(false);
    if (url) window.open(url, "_blank", "noopener,noreferrer");
    else setNotice(`O acesso a ${label} está preparado. Cadastre o endereço em Gestão do Esporte → Apresentação e links para ativar este botão.`);
  }
  function moveInstagram(direction: number) {
    const track = instagramTrack.current; if (!track) return;
    const next = Math.max(0, Math.min(posts.length - 1, instagramPage + direction * (innerWidth > 750 ? 3 : 1)));
    setInstagramPage(next); const item = track.children[next] as HTMLElement | undefined;
    if (item) track.scrollTo({ left: item.offsetLeft - (track.children[0] as HTMLElement).offsetLeft, behavior: reduceMotion ? "auto" : "smooth" });
  }
  function contact(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); const fields = new FormData(event.currentTarget);
    window.open(contactWhatsapp(phone, String(fields.get("name")), subject, String(fields.get("message"))), "_blank", "noopener,noreferrer");
  }
  const navigation = <><a href="#inicio" onClick={() => setDrawer(false)}>Início</a><a href="#fotos" onClick={() => setDrawer(false)}>Encontre suas fotos</a><button onClick={() => feature(s.sportsRegistrationUrl, "Inscrições")}>Inscrições <ArrowUpRight size={17} /></button><button onClick={() => feature(s.sportsArtworkUrl, "Arte eu vou")}>Arte eu vou <ArrowUpRight size={17} /></button><a href="#trabalhos" onClick={() => setDrawer(false)}>Nossos trabalhos</a><a href="#instagram" onClick={() => setDrawer(false)}>Instagram</a><a href="#contato" onClick={() => setDrawer(false)}>Fale com a equipe</a><Link href="/site">Voltar ao gestor</Link></>;

  return <div className="sport-preview" data-theme={dark ? "dark" : "light"}>
    <a href="#fotos" className="sport-skip">Pular para os eventos</a>
    <header className="sport-header"><div><button className="sport-menu-button" aria-label="Abrir menu" aria-expanded={drawer} onClick={() => setDrawer(true)}><Menu size={21} /></button><a href="#inicio" aria-label="Alpha Set Esporte, início"><img src="/alpha-set.png" alt="Alpha Set" width="145" height="58" /></a></div><span>FOTOGRAFIA & FILMES ESPORTIVOS</span></header>
    <dialog ref={menuDialog} className="sport-menu-dialog" aria-label="Menu Alpha Set Esporte" onCancel={() => setDrawer(false)} onClick={event => { if (event.target === event.currentTarget) setDrawer(false); }}><div><img src="/alpha-set.png" alt="Alpha Set" width="145" height="58" /><button onClick={() => setDrawer(false)} aria-label="Fechar menu"><X size={25} /></button></div><p>ALPHA SET ESPORTE</p><nav>{navigation}</nav></dialog>
    <main className="sport-main" id="inicio">
      <section className={`sport-banner sport-banner-${slide % 3}`} aria-label="Destaques Alpha Set" aria-roledescription="carrossel">
        <SafeImage key={currentBanner.imageUrl} src={currentBanner.imageUrl} alt="" eager />
        <div className="sport-banner-copy"><span>ALPHA SET • FOTOGRAFIA ESPORTIVA</span><h2>{currentBanner.title}</h2><p>{currentBanner.description}</p><a href={currentBanner.url || "#fotos"} target={currentBanner.url ? "_blank" : undefined} rel={currentBanner.url ? "noopener noreferrer" : undefined}>Conheça nossos registros <ArrowUpRight size={19} /></a></div>
        <div className="sport-banner-controls"><div aria-label="Selecionar destaque">{banners.map((_, index) => <button key={index} onClick={() => setSlide(index)} aria-label={`Destaque ${index + 1}`} aria-pressed={slide % banners.length === index} />)}</div><button onClick={() => setPaused(value => !value)} aria-label={paused || reduceMotion ? "Reproduzir destaques" : "Pausar destaques"} disabled={reduceMotion}>{paused || reduceMotion ? <Play size={14} /> : <Pause size={14} />}</button></div>
      </section>

      <section className="sport-hero"><div className="sport-hero-copy"><h1>{s.sportsHeroTitle || "SEU MOMENTO EM FOCO."}</h1><p>{s.sportsHeroDescription}</p><div className="sport-quick-links"><a href="#fotos" className="selected"><Camera size={20} />Suas fotos</a><button onClick={() => feature(s.sportsRegistrationUrl, "Inscrições")}><Ticket size={20} />Inscrições</button><button onClick={() => feature(s.sportsArtworkUrl, "Arte eu vou")}><ImageIcon size={20} />Arte eu vou</button><a href="#trabalhos"><Camera size={20} />Trabalhos</a><a href="#contato"><MessageCircle size={20} />Fale conosco</a></div></div><img className="sport-hero-watermark" src="/alpha-set.png" alt="" aria-hidden="true" /></section>

      <section className="sport-events" id="fotos" aria-labelledby="sport-events-title"><div className="sport-section-top"><div><h2 id="sport-events-title">Momentos que <em>marcam.</em></h2><p>Escolha um evento e reviva cada instante.</p></div><label className="sport-search"><Search size={19} aria-hidden="true" /><span className="sport-sr">Buscar corrida ou evento</span><input type="search" value={query} placeholder="Buscar corrida ou evento..." onChange={event => { setQuery(event.target.value); setVisible(6); }} /></label></div>
        <div className="sport-events-grid">{events.slice(0, visible).map((entry, index) => <SportsEventCard key={entry.id + entry.coverUrl} entry={entry} index={index} handle={handle} example={() => setNotice("Este evento é uma demonstração da prévia. Os eventos reais cadastrados no gestor levam diretamente ao álbum informado em Ver fotografias.")} />)}</div>
        {!events.length && <div className="sport-empty"><Camera size={30} /><h3>{query ? "Nenhum evento encontrado" : "Novos registros em breve."}</h3><p>{query ? "Tente outro nome ou cidade." : "Os próximos eventos vão aparecer por aqui."}</p>{query && <button onClick={() => setQuery("")}>Limpar busca</button>}</div>}
        <div className="sport-events-controls">{visible < events.length && <button onClick={() => setVisible(count => count + 6)}>Mais eventos <ArrowDown size={17} /></button>}{visible > 6 && <button className="secondary" onClick={() => setVisible(count => Math.max(6, count - 6))}>Menos eventos <ArrowUp size={17} /></button>}</div>
      </section>

      <section className="sport-work" id="trabalhos"><div className="sport-work-mosaic" aria-hidden="true">{works.slice(0, 8).map((work, index) => <SafeImage key={index + work.imageUrl} src={work.imageUrl} alt="" />)}</div><div className="sport-work-copy"><span className="sport-work-eyebrow"><i /> ALPHA SET • NOSSOS REGISTROS</span><h2>{s.sportsWorkTitle}</h2><p>{s.sportsWorkDescription}</p><a href="#contato" onClick={() => setSubject("Cobertura de evento")}>Solicitar cobertura <ArrowUpRight size={18} /></a></div></section>

      <section className="sport-instagram" id="instagram" aria-labelledby="sport-instagram-title"><div className="sport-section-top"><div><span className="sport-section-label"><Instagram size={18} /> {handle}</span><h2 id="sport-instagram-title">O esporte acontece.<br /><em>A gente compartilha.</em></h2><p>{illustration ? "Uma prévia do que você vai acompanhar no Instagram da Alpha Set." : data.instagram?.posts.length ? data.instagram.status === "connected" && data.instagram.includesCollaborations ? "As últimas publicações e colaborações da Alpha Set no Instagram." : "Publicações da Alpha Set no Instagram." : "Publicações selecionadas do Instagram da Alpha Set."}</p></div><div className="sport-carousel-controls"><button aria-label="Publicações anteriores" onClick={() => moveInstagram(-1)} disabled={instagramPage === 0}><ChevronLeft size={20} /></button><button aria-label="Próximas publicações" onClick={() => moveInstagram(1)} disabled={instagramPage >= posts.length - 1}><ChevronRight size={20} /></button></div></div>
        <div className="sport-instagram-track" ref={instagramTrack}>{posts.map((post, index) => <a key={post.id} href={post.url || s.sportsInstagram} target="_blank" rel="noopener noreferrer" className="sport-instagram-card"><div><SafeImage src={post.imageUrl} alt={post.caption} /><span><Instagram size={21} /></span>{illustration && <small>Prévia ilustrativa</small>}</div><p>{post.caption}</p><span>{post.author ? `@${post.author}${post.collaboration ? " + Alpha Set" : ""}` : handle}<ArrowUpRight size={18} /></span></a>)}</div>
        <a className="sport-instagram-profile" href={s.sportsInstagram} target="_blank" rel="noopener noreferrer">Acompanhe no Instagram <ArrowUpRight size={18} /></a>
      </section>

      <section className="sport-contact" id="contato"><div><span className="sport-section-label">FALE COM A EQUIPE</span><h2>Vamos registrar<br /><em>sua próxima história?</em></h2><p>Vai organizar uma corrida, campeonato ou evento? Conte pra Alpha Set e vamos conversar sobre a cobertura.</p><a href={s.sportsInstagram} target="_blank" rel="noopener noreferrer"><Instagram size={19} /> {handle}<ArrowUpRight size={17} /></a></div><form onSubmit={contact}><div className="sport-contact-pair"><label>Seu nome *<input name="name" autoComplete="name" required maxLength={100} placeholder="Como podemos te chamar?" /></label><label>Seu WhatsApp (opcional)<input name="phone" type="tel" autoComplete="tel" maxLength={25} placeholder="(91) 99999-9999" /></label></div><label>Assunto *<select required value={subject} onChange={event => setSubject(event.target.value)}><option value="">Selecione</option>{["Cobertura de evento", "Parceria", "Dúvida", "Outro"].map(value => <option key={value}>{value}</option>)}</select></label><label>Sua mensagem *<textarea name="message" required maxLength={2000} rows={5} placeholder="Conte um pouco sobre seu evento ou ideia..." /></label><button type="submit">Continuar no WhatsApp <ArrowUpRight size={18} /></button><small>Você vai ao WhatsApp para concluir o envio do seu nome, assunto e mensagem.</small></form></section>
    </main>
    <footer className="sport-footer"><img src="/alpha-set.png" alt="Alpha Set" width="120" height="48" /><p>© {new Date().getFullYear()} Alpha Set. Fotografia e filmes esportivos.</p><span>Barcarena e região, Pará.</span></footer>
    <div className="sport-floating-actions"><a href="#inicio" aria-label="Voltar ao topo"><ArrowUp size={20} /></a><button onClick={toggleTheme} aria-label={dark ? "Ativar tema claro" : "Ativar tema escuro"}>{dark ? <Sun size={20} /> : <Moon size={20} />}</button></div>
    <dialog ref={infoDialog} className="sport-info-dialog" aria-labelledby="sport-info-title" onCancel={() => setNotice("")} onClick={event => { if (event.target === event.currentTarget) { infoDialog.current?.close(); setNotice(""); } }}><button aria-label="Fechar aviso" onClick={() => { infoDialog.current?.close(); setNotice(""); }}><X size={23} /></button><Camera size={35} /><h2 id="sport-info-title">Prévia Alpha Set</h2><p>{notice}</p><button className="sport-info-ok" onClick={() => { infoDialog.current?.close(); setNotice(""); }}><Check size={17} /> Entendi</button></dialog>
  </div>;
}
