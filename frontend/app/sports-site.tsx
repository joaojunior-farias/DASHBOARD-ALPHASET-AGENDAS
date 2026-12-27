"use client";

import Link from "next/link";
import { ArrowDown, ArrowUp, ArrowUpRight, Camera, Check, ChevronLeft, ChevronRight, CalendarDays, Image as ImageIcon, Menu, MessageCircle, Moon, Search, Sun, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import type { InstagramPost, SiteData, SiteVisualItem } from "./company-model";
import { visualItems } from "./company-model";
import { contactWhatsapp, instagramHandle, normalizeSearch, sportsEvents } from "./sports-model";
import type { SportsEntry } from "./sports-model";
import { FeaturedRaces, RaceCalendar, calendarUrl } from "./sports-calendar";
import { calendarExamples } from "./sports-calendar-model";
import "./sports-site.css";
import "./sports-calendar.css";

function Instagram({ size = 20 }: { size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.5" cy="6.5" r=".9" fill="currentColor" stroke="none" /></svg>;
}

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

export function SportsSite({ data, today, page = "home" }: { data: SiteData; today: string; page?: "home" | "calendar" }) {
  const s = data.settings, handle = instagramHandle(s.sportsInstagram);
  const [dark, setDark] = useState(false), [drawer, setDrawer] = useState(false), [reduceMotion, setReduceMotion] = useState(false);
  const [query, setQuery] = useState(""), [visible, setVisible] = useState(6), [instagramPage, setInstagramPage] = useState(0);
  const [notice, setNotice] = useState(""), [subject, setSubject] = useState("");
  const menuDialog = useRef<HTMLDialogElement>(null), infoDialog = useRef<HTMLDialogElement>(null), instagramTrack = useRef<HTMLDivElement>(null);
  const works = visualItems(s.sportsWorkItems).length ? visualItems(s.sportsWorkItems) : sampleWorks;
  const manualPosts = visualItems(s.sportsInstagramItems).map((item, index) => ({ id: `manual-${index}`, caption: item.description || item.title, imageUrl: item.imageUrl, url: item.url, timestamp: "" }));
  const posts: InstagramPost[] = data.instagram?.posts.length ? data.instagram.posts : manualPosts.length ? manualPosts : samplePosts;
  const illustration = !data.instagram?.posts.length && !manualPosts.length;
  const events = sportsEvents(data.entries, s.sportsDemoEvents !== "false").filter(entry => normalizeSearch(entry.title + " " + entry.city + " " + entry.category).includes(normalizeSearch(query)));
  const publishedCalendar = (data.calendarEvents || []).filter(event => event.published);
  const calendarEvents = publishedCalendar.length ? publishedCalendar : calendarExamples(today);
  const homeUrl = "/site/previa/esporte";
  const homeAnchor = (anchor: string) => page === "home" ? anchor : homeUrl + anchor;
  const phone = s.sportsWhatsapp || s.whatsapp;

  useEffect(() => {
    try { setDark(localStorage.getItem("alpha-sport-theme") === "dark"); } catch {}
    const media = matchMedia("(prefers-reduced-motion: reduce)");
    const change = () => setReduceMotion(media.matches); change(); media.addEventListener("change", change);
    return () => media.removeEventListener("change", change);
  }, []);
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
  const navigation = <><Link href={homeUrl} onClick={() => setDrawer(false)}>Início</Link><Link href={homeAnchor("#fotos")} onClick={() => setDrawer(false)}>Suas fotos</Link><Link href={calendarUrl} onClick={() => setDrawer(false)}>Calendário de eventos</Link><button onClick={() => feature(s.sportsArtworkUrl, "Arte Eu Vou")}>Arte Eu Vou <ArrowUpRight size={17}/></button><Link href={homeAnchor("#contato")} onClick={() => setDrawer(false)}>Fale conosco</Link><Link href={homeAnchor("#instagram")} onClick={() => setDrawer(false)}>Instagram</Link><Link href="/site">Voltar ao gestor</Link></>;

  return <div className="sport-preview" data-theme={dark ? "dark" : "light"}>
    <a href={page === "calendar" ? "#race-calendar-title" : "#fotos"} className="sport-skip">Pular para os eventos</a>
    <header className="sport-header"><div><Link href={homeAnchor("#inicio")} aria-label="Alpha Set Esporte, início"><img src="/alpha-set.png" alt="Alpha Set" width="145" height="58" /></Link><span>FOTOGRAFIA & FILMES ESPORTIVOS</span></div><button className="sport-menu-button" aria-label="Abrir menu" aria-expanded={drawer} onClick={() => setDrawer(true)}><span>Menu</span><Menu size={21}/></button></header>
    <dialog ref={menuDialog} className="sport-menu-dialog" aria-label="Menu Alpha Set Esporte" onCancel={() => setDrawer(false)} onClick={event => { if (event.target === event.currentTarget) setDrawer(false); }}><div><img src="/alpha-set.png" alt="Alpha Set" width="145" height="58" /><button onClick={() => setDrawer(false)} aria-label="Fechar menu"><X size={25} /></button></div><p>ALPHA SET ESPORTE</p><nav>{navigation}</nav></dialog>
    <main className="sport-main" id="inicio">
      {page === "calendar" ? <RaceCalendar events={calendarEvents} today={today} phone={phone}/> : <>
      <FeaturedRaces events={calendarEvents} today={today} phone={phone}/>
      <section className="sport-access" aria-labelledby="sport-access-title"><div className="sport-access-heading"><span className="sport-section-label">ALPHA SET ESPORTE</span><h2 id="sport-access-title">O que você <em>procura?</em></h2></div><div className="sport-access-grid"><a href="#fotos" className="sport-access-card photos"><Camera size={27}/><span><strong>Suas fotos</strong><small>Encontre seus registros</small></span><ArrowUpRight size={22}/></a><Link href={calendarUrl} className="sport-access-card calendar"><CalendarDays size={27}/><span><strong>Calendário de eventos</strong><small>Planeje sua próxima largada</small></span><ArrowUpRight size={22}/></Link><button className="sport-access-card artwork" onClick={()=>feature(s.sportsArtworkUrl,"Arte Eu Vou")}><ImageIcon size={27}/><span><strong>Arte Eu Vou</strong><small>Seu próximo desafio em uma arte</small></span><ArrowUpRight size={22}/></button><a href="#contato" className="sport-access-card contact"><MessageCircle size={27}/><span><strong>Fale conosco</strong><small>Converse com a Alpha Set</small></span><ArrowUpRight size={22}/></a></div></section>

      <section className="sport-events" id="fotos" aria-labelledby="sport-events-title"><div className="sport-section-top"><div><span className="sport-section-label">FOTOGRAFIAS DE EVENTOS</span><h2 id="sport-events-title">Momentos que <em>marcam.</em></h2><p>Escolha um evento e reviva cada instante.</p></div><label className="sport-search"><Search size={19} aria-hidden="true" /><span className="sport-sr">Buscar corrida ou evento</span><input type="search" value={query} placeholder="Buscar corrida ou evento..." onChange={event => { setQuery(event.target.value); setVisible(6); }} /></label></div>
        <div className="sport-events-grid">{events.slice(0, visible).map((entry, index) => <SportsEventCard key={entry.id + entry.coverUrl} entry={entry} index={index} handle={handle} example={() => setNotice("Este evento é uma demonstração da prévia. Os eventos reais cadastrados no gestor levam diretamente ao álbum informado em Ver fotografias.")} />)}</div>
        {!events.length && <div className="sport-empty"><Camera size={30} /><h3>{query ? "Nenhum evento encontrado" : "Novos registros em breve."}</h3><p>{query ? "Tente outro nome ou cidade." : "Os próximos eventos vão aparecer por aqui."}</p>{query && <button onClick={() => setQuery("")}>Limpar busca</button>}</div>}
        <div className="sport-events-controls">{visible < events.length && <button onClick={() => setVisible(count => count + 6)}>Mais eventos <ArrowDown size={17} /></button>}{visible > 6 && <button className="secondary" onClick={() => setVisible(count => Math.max(6, count - 6))}>Menos eventos <ArrowUp size={17} /></button>}</div>
      </section>

      <section className="sport-work" id="trabalhos"><div className="sport-work-copy"><span className="sport-work-eyebrow"><i/> ALPHA SET • NOSSO OLHAR</span><h2>{s.sportsWorkTitle}</h2><p>{s.sportsWorkDescription}</p><a href="#contato" onClick={()=>setSubject("Cobertura de evento")}>Solicitar cobertura <ArrowUpRight size={18}/></a></div><div className="sport-work-photo"><SafeImage key={works[0]?.imageUrl} src={works[0]?.imageUrl || "/capa-corrida.jpg"} alt={works[0]?.title || "Cobertura esportiva Alpha Set"}/><span>É sobre viver.<br/><strong>E guardar cada conquista.</strong></span></div></section>

      <section className="sport-instagram" id="instagram" aria-labelledby="sport-instagram-title"><div className="sport-section-top"><div><span className="sport-section-label"><Instagram size={18} /> {handle}</span><h2 id="sport-instagram-title">No ritmo<br/><em>da Alpha.</em></h2><p>{illustration ? "Uma prévia do que você vai acompanhar no Instagram da Alpha Set." : data.instagram?.posts.length ? data.instagram.status === "connected" && data.instagram.includesCollaborations ? "As últimas publicações e colaborações da Alpha Set no Instagram." : "Publicações da Alpha Set no Instagram." : "Publicações selecionadas do Instagram da Alpha Set."}</p></div><div className="sport-carousel-controls"><button aria-label="Publicações anteriores" onClick={() => moveInstagram(-1)} disabled={instagramPage === 0}><ChevronLeft size={20} /></button><button aria-label="Próximas publicações" onClick={() => moveInstagram(1)} disabled={instagramPage >= posts.length - 1}><ChevronRight size={20} /></button></div></div>
        <div className="sport-instagram-track" ref={instagramTrack}>{posts.map((post, index) => <a key={post.id} href={post.url || s.sportsInstagram} target="_blank" rel="noopener noreferrer" className="sport-instagram-card"><div><SafeImage src={post.imageUrl} alt={post.caption} /><span><Instagram size={21} /></span>{illustration && <small>Prévia ilustrativa</small>}</div><p>{post.caption}</p><span>{post.author ? `@${post.author}${post.collaboration ? " + Alpha Set" : ""}` : handle}<ArrowUpRight size={18} /></span></a>)}</div>
        <a className="sport-instagram-profile" href={s.sportsInstagram} target="_blank" rel="noopener noreferrer">Acompanhe no Instagram <ArrowUpRight size={18} /></a>
      </section>

      <section className="sport-contact" id="contato"><div><span className="sport-section-label">FALE COM A EQUIPE</span><h2>Vamos registrar<br /><em>sua próxima história?</em></h2><p>Vai organizar uma corrida, campeonato ou evento? Conte pra Alpha Set e vamos conversar sobre a cobertura.</p><a href={s.sportsInstagram} target="_blank" rel="noopener noreferrer"><Instagram size={19} /> {handle}<ArrowUpRight size={17} /></a></div><form onSubmit={contact}><div className="sport-contact-pair"><label>Seu nome *<input name="name" autoComplete="name" required maxLength={100} placeholder="Como podemos te chamar?" /></label><label>Seu WhatsApp (opcional)<input name="phone" type="tel" autoComplete="tel" maxLength={25} placeholder="(91) 99999-9999" /></label></div><label>Assunto *<select required value={subject} onChange={event => setSubject(event.target.value)}><option value="">Selecione</option>{["Cobertura de evento", "Parceria", "Dúvida", "Outro"].map(value => <option key={value}>{value}</option>)}</select></label><label>Sua mensagem *<textarea name="message" required maxLength={2000} rows={5} placeholder="Conte um pouco sobre seu evento ou ideia..." /></label><button type="submit">Continuar no WhatsApp <ArrowUpRight size={18} /></button><small>Você vai ao WhatsApp para concluir o envio do seu nome, assunto e mensagem.</small></form></section>
      </>}
    </main>
    <footer className="sport-footer"><img src="/alpha-set.png" alt="Alpha Set" width="120" height="48" /><p>© {new Date().getFullYear()} Alpha Set. Fotografia e filmes esportivos.</p><span>Barcarena e região, Pará.</span></footer>
    <div className="sport-floating-actions"><a href="#inicio" aria-label="Voltar ao topo"><ArrowUp size={20} /></a><button onClick={toggleTheme} aria-label={dark ? "Ativar tema claro" : "Ativar tema escuro"}>{dark ? <Sun size={20} /> : <Moon size={20} />}</button></div>
    <dialog ref={infoDialog} className="sport-info-dialog" aria-labelledby="sport-info-title" onCancel={() => setNotice("")} onClick={event => { if (event.target === event.currentTarget) { infoDialog.current?.close(); setNotice(""); } }}><button aria-label="Fechar aviso" onClick={() => { infoDialog.current?.close(); setNotice(""); }}><X size={23} /></button><Camera size={35} /><h2 id="sport-info-title">Prévia Alpha Set</h2><p>{notice}</p><button className="sport-info-ok" onClick={() => { infoDialog.current?.close(); setNotice(""); }}><Check size={17} /> Entendi</button></dialog>
  </div>;
}
