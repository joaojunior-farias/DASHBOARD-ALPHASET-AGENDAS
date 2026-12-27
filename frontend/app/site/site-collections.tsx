"use client";
import { ArrowDown, ArrowUp, Camera, ExternalLink, Plus, Trash2, Upload } from "lucide-react";
import { useEffect, useState } from "react";
import type { SiteData, SiteVisualItem } from "../company-model";
import { isWorkVideo } from "../sports-media-model";
import { visualItems } from "../company-model";
import { apiRequest, useSubmit } from "../agenda-ui";

type Collection = "sportsWorkItems" | "sportsInstagramItems";
const names: Record<Collection, [string, string]> = {
  sportsWorkItems: ["Fotos e vídeos dos trabalhos", "trabalho"], sportsInstagramItems: ["Publicações cadastradas", "publicação"],
};
const readCollections = (data: SiteData): Record<Collection, SiteVisualItem[]> => ({ sportsWorkItems: visualItems(data.settings.sportsWorkItems), sportsInstagramItems: visualItems(data.settings.sportsInstagramItems) });

async function prepareImage(file: File) {
  if (file.size > 20_000_000 || !["image/jpeg", "image/png", "image/webp"].includes(file.type)) throw new Error("Escolha JPG, PNG ou WebP de até 20 MB.");
  const source = await createImageBitmap(file);
  try {
    const scale = Math.min(1, 1600 / Math.max(source.width, source.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(source.width * scale)); canvas.height = Math.max(1, Math.round(source.height * scale));
    const context = canvas.getContext("2d"); if (!context) throw new Error("Não foi possível preparar a imagem.");
    context.drawImage(source, 0, 0, canvas.width, canvas.height);
    const result = canvas.toDataURL("image/webp", .84);
    if (result.length > 2_790_000) throw new Error("Imagem muito grande após otimização. Escolha uma imagem menor.");
    return result;
  } finally { source.close(); }
}

export function SiteCollectionsForm({ data, reload, instagram }: { data: SiteData; reload: () => Promise<void>; instagram: boolean }) {
  const [collections, setCollections] = useState(() => readCollections(data));
  const [examples, setExamples] = useState(data.settings.sportsDemoEvents !== "false");
  const [uploading, setUploading] = useState(false), [imageError, setImageError] = useState(""), [saved, setSaved] = useState(false);
  const { busy, error, submit } = useSubmit();
  useEffect(() => { setCollections(readCollections(data)); setExamples(data.settings.sportsDemoEvents !== "false"); }, [data.version]);
  const keys: Collection[] = instagram ? ["sportsInstagramItems"] : ["sportsWorkItems"];
  function change(key: Collection, index: number, field: keyof SiteVisualItem, value: string) {
    setSaved(false); setCollections(current => ({ ...current, [key]: current[key].map((item, itemIndex) => itemIndex === index ? { ...item, [field]: value } : item) }));
  }
  function move(key: Collection, index: number, offset: number) {
    setSaved(false); setCollections(current => { const items = [...current[key]]; [items[index], items[index + offset]] = [items[index + offset], items[index]]; return { ...current, [key]: items }; });
  }
  async function upload(key: Collection, index: number, file?: File) {
    if (!file) return;
    setUploading(true); setImageError("");
    try {
      const image = await prepareImage(file);
      const result = await apiRequest<{ url: string }>({ action: "asset", image }, "/api/site");
      change(key, index, "imageUrl", result.url);
    } catch (cause) { setImageError(cause instanceof Error ? cause.message : "Não foi possível enviar a imagem."); }
    finally { setUploading(false); }
  }
  const status = data.instagram?.status || "not_configured";
  return <form className="site-collections-form" onChange={() => setSaved(false)} onSubmit={event => void submit(event, async () => {
    if (uploading) throw new Error("Aguarde a imagem terminar de carregar.");
    const settings = { ...data.settings, ...Object.fromEntries(keys.map(key => [key, JSON.stringify(collections[key])])), ...(!instagram ? { sportsDemoEvents: String(examples) } : {}) };
    await apiRequest({ action: "settings", version: data.version, settings }, "/api/site"); await reload(); setSaved(true);
  })}>
    {instagram && <section className="site-instagram-status"><div><span className={`site-connection-dot ${status}`} /><h2>{status === "partial" ? "Instagram conectado parcialmente" : status === "connected" ? "Instagram conectado" : status === "error" ? "Não foi possível sincronizar o Instagram" : "Conexão automática preparada"}</h2></div><p>{status === "partial" ? "A Meta não retornou parte das publicações. O carrossel pode estar incompleto. Tente novamente mais tarde e confira a autorização da conta." : status === "connected" ? data.instagram?.includesCollaborations ? "A prévia reúne posts próprios e colaborações aceitas, do mais recente para o mais antigo. As três publicações mais recentes aparecem primeiro; os demais itens ficam nas setas." : "A prévia exibe as publicações próprias da conta. Para incluir colaborações aceitas, a conexão precisa usar o login unificado da Meta." : status === "error" ? "Confira a autorização da conta nas configurações seguras do servidor. As publicações cadastradas abaixo continuam disponíveis como alternativa." : "Falta autorizar a conta profissional da Alpha na Meta e configurar a conexão nas configurações seguras do servidor. Até lá, você pode cadastrar publicações abaixo."}</p><a href="https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-unified-login/get-started" target="_blank" rel="noopener noreferrer">Instruções oficiais de conexão <ExternalLink size={15} /></a><p className="site-manager-note">A autorização é feita na Meta. Não coloque senha ou token nos campos de apresentação do site.</p></section>}
    {!instagram && <label className="site-demo-toggle"><input type="checkbox" checked={examples} onChange={event => setExamples(event.target.checked)} /><span><strong>Mostrar eventos de demonstração na prévia</strong><small>Exemplos para testar a grade e os botões de mais e menos eventos. Não se tornam eventos reais.</small></span></label>}
    {keys.map(key => <section className="site-collection" key={key}><header><div><h2>{names[key][0]}</h2><p>{key === "sportsWorkItems" ? "Até 15 fotos e vídeos no carrossel. Para vídeos, use um link HTTPS direto MP4 ou WebM; o envio de arquivos aceita imagens." : "Links de posts ou Reels da Alpha. A conexão automática tem prioridade quando estiver ativa."}</p></div><button className="button outline" type="button" disabled={busy || uploading || collections[key].length >= (key === "sportsWorkItems" ? 15 : 12)} onClick={() => { setSaved(false); setCollections(current => ({ ...current, [key]: [...current[key], { title: "", description: "", imageUrl: "", url: "" }] })); }}><Plus size={16} /> Adicionar {names[key][1]}</button></header>
      {!collections[key].length && <p className="site-collection-empty">Nenhum item personalizado. A prévia usa imagens de exemplo até você cadastrar os seus.</p>}
      <div className="site-collection-items">{collections[key].map((item, index) => <details className="site-collection-item" key={index} open={collections[key].length < 3}><summary>{index + 1}. {item.title || `Novo ${names[key][1]}`}</summary><div className="site-collection-fields"><div className="site-collection-image">{key === "sportsWorkItems" && isWorkVideo(item.imageUrl) ? <video src={item.imageUrl} controls muted playsInline preload="metadata" style={{width:"100%",maxHeight:230}} /> : item.imageUrl ? <img src={item.imageUrl} alt="Prévia da imagem" referrerPolicy="no-referrer" /> : <Camera size={36} />}<label className="site-collection-upload"><Upload size={16} /> Enviar imagem<input type="file" accept="image/jpeg,image/png,image/webp" disabled={uploading || busy} onChange={event => void upload(key, index, event.target.files?.[0])} /></label></div><div className="site-collection-inputs"><label>Título<input value={item.title} required maxLength={140} onChange={event => change(key, index, "title", event.target.value)} /></label><label>{instagram ? "Legenda" : "Descrição"}<textarea value={item.description} rows={3} maxLength={800} onChange={event => change(key, index, "description", event.target.value)} /></label><label>{key === "sportsWorkItems" ? "Foto ou vídeo (link direto)" : "Imagem (link ou arquivo enviado)"}<input value={item.imageUrl} required maxLength={2048} placeholder="Envie uma imagem ou cole o endereço HTTPS" onChange={event => change(key, index, "imageUrl", event.target.value)} /></label><label>{instagram ? "Link da publicação ou Reel" : "Link de destino (opcional)"}<input type="url" value={item.url} required={instagram} maxLength={2048} placeholder={instagram ? "https://www.instagram.com/p/..." : "https://..."} onChange={event => change(key, index, "url", event.target.value)} /></label></div><div className="site-collection-actions"><button type="button" className="button outline" disabled={index === 0 || busy || uploading} onClick={() => move(key, index, -1)} aria-label={`Mover ${names[key][1]} ${index + 1} para cima`}><ArrowUp size={16} /></button><button type="button" className="button outline" disabled={index === collections[key].length - 1 || busy || uploading} onClick={() => move(key, index, 1)} aria-label={`Mover ${names[key][1]} ${index + 1} para baixo`}><ArrowDown size={16} /></button><button type="button" className="button outline" disabled={busy || uploading} onClick={() => { setSaved(false); setCollections(current => ({ ...current, [key]: current[key].filter((_, itemIndex) => itemIndex !== index) })); }}><Trash2 size={16} /> Remover</button></div></div></details>)}</div>
    </section>)}
    {(error || imageError) && <p className="form-error" role="alert">{error || imageError}</p>}{saved && <p role="status">Conteúdo salvo.</p>}{uploading && <p role="status">Preparando a imagem...</p>}<button className="button primary" disabled={busy || uploading}>{busy ? "Salvando..." : "Salvar alterações"}</button>
  </form>;
}
