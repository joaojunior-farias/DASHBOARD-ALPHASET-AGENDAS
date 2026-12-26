"use client";
import Link from "next/link";
import { ExternalLink, ImagePlus, Link2, Pencil, Plus, Search, Trash2, Upload } from "lucide-react";
import { useEffect, useState } from "react";
import { DashboardShell } from "../dashboard-shell";
import { apiRequest, Dialog, RequestError, useSubmit } from "../agenda-ui";
import type { SiteData, SiteEntry, SiteSettings } from "../company-model";
import { homePresentation } from "../company-model";
import "./site-manager.css";

const settingsFields: [keyof SiteSettings, string, boolean?][] = [
  ["headline", "Título da página inicial"], ["introduction", "Apresentação", true], ["about", "Quem somos", true],
  ["sportsTitle", "Título de Esporte"], ["sportsDescription", "Descrição de Esporte", true],
  ["studioTitle", "Título de Studio e Eventos"], ["studioDescription", "Descrição de Studio e Eventos", true],
  ["whatsapp", "WhatsApp (DDI + DDD + número, apenas dígitos)"], ["portfolioUrl", "Link do portfólio"],
  ["banlekUrl", "Loja na Banlek"], ["fotopUrl", "Loja na Fotop"], ["sportsInstagram", "Instagram de Esporte"], ["studioInstagram", "Instagram do Studio"],
];
export function SiteManager() {
  const [data, setData] = useState<SiteData | null>(null), [error, setError] = useState(""), [tab, setTab] = useState("galleries");
  const [editor, setEditor] = useState<SiteEntry | "new" | null>(null), [removing, setRemoving] = useState<SiteEntry | null>(null), [query, setQuery] = useState(""), [page, setPage] = useState(1);
  async function reload() { setData(await apiRequest<SiteData>(undefined, "/api/site")); setError(""); }
  useEffect(() => { void reload().catch(e => setError(e.message)); }, []);
  const entries = data?.entries.filter(e => (e.title + " " + e.city).toLocaleLowerCase("pt-BR").includes(query.toLocaleLowerCase("pt-BR"))) ?? [];
  const pages = Math.max(1, Math.ceil(entries.length / 9)), current = Math.min(page, pages);
  return <DashboardShell area="site"><main className="main site-manager"><header className="site-manager-heading"><div><span className="eyebrow">Site público</span><h1>Site da Alpha Set</h1><p>Apresente a empresa e publique as galerias que seus clientes vão encontrar.</p></div>{data && <a className="button outline" href={data.siteUrl} target="_blank" rel="noopener noreferrer"><ExternalLink size={16} /> Abrir site</a>}</header>
    <section className="site-preview-links" aria-labelledby="site-preview-title"><div><h2 id="site-preview-title">Prévias de trabalho</h2><p>Esporte e Studio mostram uma tela de site em construção ao público. Use estas prévias para acompanhar as páginas completas em desenvolvimento.</p></div><div><Link className="button outline" href="/site/previa/esporte" target="_blank" rel="noopener noreferrer">Prévia Esporte <ExternalLink size={16} /></Link><Link className="button outline" href="/site/previa/studio" target="_blank" rel="noopener noreferrer">Prévia Studio <ExternalLink size={16} /></Link></div></section>
    <nav className="site-tabs" aria-label="Conteúdo do site"><button className={tab === "galleries" ? "selected" : ""} onClick={() => setTab("galleries")}>Galerias e eventos</button><button className={tab === "settings" ? "selected" : ""} onClick={() => setTab("settings")}>Apresentação e links</button></nav>
    {error && <p className="error" role="alert">{error} <button className="button outline" onClick={() => void reload().catch(e => setError(e.message))}>Tentar novamente</button></p>}{!data && !error && <p role="status">Carregando o site...</p>}
    {data && (tab === "settings" ? <SettingsForm data={data} reload={reload} /> : <><div className="site-manager-toolbar"><label><Search size={17} /><input placeholder="Buscar galeria ou cidade" value={query} onChange={e => { setQuery(e.target.value); setPage(1); }} /></label><button className="button primary" onClick={() => setEditor("new")}><Plus size={17} /> Nova galeria</button></div><p className="site-manager-note">A publicação aqui é independente dos cards da equipe. Galerias de eventos passados continuam disponíveis até você despublicar.</p>
    {entries.length ? <><div className="site-admin-grid">{entries.slice((current - 1) * 9, current * 9).map(entry => <article key={entry.id} className="site-admin-card"><div className="site-admin-cover">{entry.coverUrl ? <img src={entry.coverUrl} alt="" loading="lazy" referrerPolicy="no-referrer" /> : <ImagePlus size={30} />}<span className={entry.published ? "site-published" : "site-draft"}>{entry.published ? "Publicado" : "Rascunho"}</span></div><div><small>{entry.segment === "sports" ? "Esporte" : "Studio e Eventos"} · {entry.platform} · {entry.eventDate.split("-").reverse().join("/")}</small><h2>{entry.title}</h2><p>{entry.city || "Sem cidade"}{entry.featured ? " · Destaque" : ""}</p><div className="site-admin-actions"><button className="button outline" onClick={() => setEditor(entry)}><Pencil size={15} /> Editar</button><a className="button outline" href={entry.externalUrl} target="_blank" rel="noopener noreferrer" aria-label={`Abrir galeria ${entry.title}`}><ExternalLink size={15} /></a><button className="button outline" aria-label={`Excluir ${entry.title}`} onClick={() => setRemoving(entry)}><Trash2 size={15} /></button></div></div></article>)}</div><div className="site-admin-pagination"><button className="button outline" disabled={current === 1} onClick={() => setPage(current - 1)}>Anterior</button><span>{current} / {pages}</span><button className="button outline" disabled={current === pages} onClick={() => setPage(current + 1)}>Próxima</button></div></> : <div className="site-manager-empty"><ImagePlus size={30} /><h2>{query ? "Nenhuma galeria encontrada" : "Sua primeira galeria começa aqui"}</h2><p>Adicione o link de um evento, uma capa e publique no site.</p><button className="button primary" onClick={() => setEditor("new")}>Cadastrar galeria</button></div>}</>)}
    {editor && <Dialog close={() => setEditor(null)}><EntryForm entry={editor === "new" ? null : editor} save={async input => { await apiRequest(input, "/api/site"); await reload(); setEditor(null); }} /></Dialog>}
    {removing && <Dialog close={() => setRemoving(null)}><RemoveForm entry={removing} remove={async () => { await apiRequest({ action: "remove", id: removing.id, version: removing.version }, "/api/site"); await reload(); setRemoving(null); }} /></Dialog>}
  </main></DashboardShell>;
}
function SettingsForm({ data, reload }: { data: SiteData; reload: () => Promise<void> }) {
  const { busy, error, submit } = useSubmit(); const [saved, setSaved] = useState(false);
  const settings = { ...data.settings, ...homePresentation(data.settings) };
  return <form className="site-settings-form" onChange={() => setSaved(false)} onSubmit={e => void submit(e, async fields => {
    const settings = Object.fromEntries(settingsFields.map(([key]) => [key, fields.get(key)]));
    await apiRequest({ action: "settings", version: data.version, settings }, "/api/site"); await reload(); setSaved(true);
  })}><h2>Conteúdo da empresa</h2><p>Estas informações aparecem nas páginas públicas de Início, Esporte e Studio e Eventos.</p><div className="site-settings-grid">{settingsFields.map(([key, label, multiline]) => <label key={key}>{label}{multiline ? <textarea name={key} defaultValue={settings[key]} required maxLength={key === "about" ? 2000 : 800} rows={4} />
    : <input name={key} defaultValue={settings[key]} type={key.endsWith("Url") || key.endsWith("Instagram") ? "url" : "text"} required maxLength={800} />}</label>)}</div>{error && <p className="error" role="alert">{error}</p>}{saved && <p role="status">Apresentação salva.</p>}<button disabled={busy} className="button primary">{busy ? "Salvando..." : "Salvar apresentação"}</button></form>;
}
function EntryForm({ entry, save }: { entry: SiteEntry | null; save: (input: Record<string, unknown>) => Promise<void> }) {
  const { busy, error, submit } = useSubmit();
  const [id] = useState(() => entry?.id ?? crypto.randomUUID());
  const [title, setTitle] = useState(entry?.title ?? ""), [url, setUrl] = useState(entry?.externalUrl ?? ""), [remote, setRemote] = useState(entry?.coverRemoteUrl ?? ""), [asset, setAsset] = useState(entry?.coverAssetId ?? null);
  const [image, setImage] = useState<string | undefined>(), [working, setWorking] = useState(false), [notice, setNotice] = useState("");
  const preview = image || (asset ? `/api/site/imagem?id=${asset}` : remote);
  async function upload(file: File | undefined) {
    if (!file) return;
    setWorking(true); setNotice("");
    try {
      if (file.size > 20_000_000 || !["image/jpeg", "image/png", "image/webp"].includes(file.type)) throw new Error("Escolha JPG, PNG ou WebP de até 20 MB.");
      const source = await createImageBitmap(file);
      try { const scale = Math.min(1, 1600 / Math.max(source.width, source.height)); const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(source.width * scale)); canvas.height = Math.max(1, Math.round(source.height * scale));
        const context = canvas.getContext("2d"); if (!context) throw new Error("Não foi possível preparar a imagem.");
        context.drawImage(source, 0, 0, canvas.width, canvas.height); const result = canvas.toDataURL("image/webp", .84);
        if (result.length > 2_790_000) throw new Error("Imagem muito grande. Envie uma capa menor."); setImage(result); setAsset(null); setRemote("");
      } finally { source.close(); }
    } catch (e) { setNotice(e instanceof Error ? e.message : "Não foi possível abrir a imagem."); } finally { setWorking(false); }
  }
  async function importLink() {
    setWorking(true); setNotice("");
    try { const result = await apiRequest<{ title: string; coverUrl: string }>({ action: "preview", url }, "/api/site");
      if (result.title && !title) setTitle(result.title);
      if (result.coverUrl) { setRemote(result.coverUrl); setImage(undefined); setAsset(null); setNotice("Capa encontrada. Confira se ela pertence a este evento antes de publicar."); }
      else setNotice("O link não forneceu uma capa. Você pode enviar a imagem abaixo.");
    } catch (e) { setNotice(e instanceof Error ? e.message : "Envie a capa manualmente."); } finally { setWorking(false); }
  }
  return <form className="site-entry-form" onSubmit={e => void submit(e, async f => {
    if (working) throw new RequestError("Aguarde a imagem terminar de carregar.", 400);
    await save({ action: "save", id, version: entry?.version ?? 0, title, externalUrl: url, segment: f.get("segment"), eventDate: f.get("eventDate"), city: f.get("city"), category: f.get("category"), published: f.get("published") === "on", featured: f.get("featured") === "on", sortOrder: Number(f.get("sortOrder")), coverAssetId: asset, coverRemoteUrl: remote, ...(image ? { image } : {}) });
  })}><h2 id="dialog-title">{entry ? "Editar galeria" : "Nova galeria"}</h2><p className="dialog-subtitle">O visitante verá o card e será direcionado para o link da galeria.</p><div className="form-fields"><label>Link do evento ou galeria<input type="url" required maxLength={2048} value={url} onChange={e => setUrl(e.target.value)} placeholder="https://..." /></label><button type="button" className="button outline" disabled={working || busy || !url} onClick={() => void importLink()}><Link2 size={16} />{working ? "Preparando..." : "Buscar título e capa pelo link"}</button><label>Título<input required maxLength={140} value={title} onChange={e => setTitle(e.target.value)} /></label><div className="site-form-pair"><label>Mostrar em<select name="segment" defaultValue={entry?.segment ?? "sports"}><option value="sports">Esporte</option><option value="studio">Studio e Eventos</option></select></label><label>Data do evento<input name="eventDate" type="date" defaultValue={entry?.eventDate} required /></label></div><div className="site-form-pair"><label>Cidade<input name="city" maxLength={100} defaultValue={entry?.city ?? ""} /></label><label>Categoria<input name="category" maxLength={80} placeholder="Corrida, casamento, ensaio..." defaultValue={entry?.category ?? ""} /></label></div>
    <fieldset className="site-cover-field"><legend>Capa da galeria</legend>{preview ? <img src={preview} alt="Prévia da capa" referrerPolicy="no-referrer" /> : <span className="site-cover-placeholder"><ImagePlus size={32} /> Envie uma capa ou busque pelo link</span>}<label className="site-upload"><Upload size={17} /> Enviar imagem<input type="file" accept="image/jpeg,image/png,image/webp" disabled={working || busy} onChange={e => void upload(e.target.files?.[0])} /></label><small>A imagem é otimizada para o site. A arte completa é preservada, sem recorte.</small>{preview && <button type="button" className="button outline" onClick={() => { setImage(undefined); setRemote(""); setAsset(null); }}>Remover capa</button>}</fieldset>
    {notice && <p className="site-form-notice" role="status">{notice}</p>}<label>Ordem de exibição<input name="sortOrder" type="number" min={-10000} max={10000} defaultValue={entry?.sortOrder ?? 0} /><small>Menor número aparece primeiro. Empates seguem a data mais recente.</small></label><label className="site-check"><input name="featured" type="checkbox" defaultChecked={entry?.featured} /> Destacar esta galeria (aparece antes das demais)</label><label className="site-check"><input name="published" type="checkbox" defaultChecked={entry?.published} /> Publicar no site para todos os visitantes</label><p className="site-manager-note">Desmarque a publicação para manter como rascunho.</p></div>{error && <p className="error" role="alert">{error}</p>}<button className="button primary" disabled={busy || working}>{busy ? "Salvando..." : "Salvar galeria"}</button></form>;
}
function RemoveForm({ entry, remove }: { entry: SiteEntry; remove: () => Promise<void> }) {
  const { busy, error, submit } = useSubmit();
  return <form onSubmit={e => void submit(e, remove)}><h2 id="dialog-title">Excluir galeria do site?</h2><p className="dialog-subtitle">“{entry.title}” será retirada da vitrine. O álbum na plataforma de origem e os eventos da agenda interna serão preservados.</p>{error && <p className="error" role="alert">{error}</p>}<button className="button primary" disabled={busy}>{busy ? "Excluindo..." : "Excluir do site"}</button></form>;
}
