"use client";
import Link from "next/link";
import {
  Download,
  ExternalLink,
  ImagePlus,
  Link2,
  Pencil,
  Plus,
  Search,
  Trash2,
  Upload,
} from "lucide-react";
import { useEffect, useState } from "react";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { apiRequest, RequestError } from "@/lib/api-client";
import { useSubmit } from "@/hooks/use-submit";
import { Dialog } from "@/components/ui/dashboard-ui";
import type {
  SiteData,
  SiteEntry,
  SiteSettings,
} from "@/features/public-site/shared/company-model";
import {
  albumCatalog,
  matchesAlbum,
  type AlbumPlatform,
} from "@/features/public-site/sports/sports-model";
import { homePresentation } from "@/features/public-site/shared/company-model";
import { SiteCalendarManager } from "@/features/site-management/site-calendar-manager";
import { SiteArtworkManager } from "@/features/site-management/site-artwork-manager";
import { SiteAlbumBulk } from "@/features/site-management/site-album-bulk";
import { SiteCatalogImport } from "@/features/site-management/site-catalog-import";
import { SiteCollectionsForm } from "@/features/site-management/site-collections";
import "@/features/site-management/site-manager.css";

type Segment = "sports" | "studio";
const fieldsBySegment: Record<Segment, [keyof SiteSettings, string, boolean?, boolean?][]> = {
  sports: [
    ["sportsWorkTitle", "Título de nossos trabalhos"],
    ["sportsWorkDescription", "Apresentação dos trabalhos", true],
    ["sportsWhatsapp", "WhatsApp do Esporte (DDI + DDD + número)", false, true],
    ["sportsInstagram", "Instagram do Esporte"],
    ["banlekUrl", "Loja na Banlek"],
    ["fotopUrl", "Loja na Fotop"],
  ],
  studio: [
    ["studioTitle", "Título do Studio"],
    ["studioDescription", "Descrição do Studio", true],
    ["about", "Quem somos", true],
    ["studioWhatsapp", "WhatsApp do Studio (DDI + DDD + número)", false, true],
    ["studioInstagram", "Instagram do Studio"],
    ["portfolioUrl", "Link do portfólio"],
  ],
};
export function SiteManager({ segment }: { segment: Segment }) {
  const sports = segment === "sports";
  const label = sports ? "Esporte" : "Studio";
  const [data, setData] = useState<SiteData | null>(null),
    [error, setError] = useState(""),
    [tab, setTab] = useState(sports ? "calendar" : "galleries");
  const [importing, setImporting] = useState(false);
  const [selectedAlbums, setSelectedAlbums] = useState<string[]>([]),
    [bulkBusy, setBulkBusy] = useState(false);
  const [platform, setPlatform] = useState<AlbumPlatform>(""),
    [exportNotice, setExportNotice] = useState("");
  const [editor, setEditor] = useState<SiteEntry | "new" | null>(null),
    [removing, setRemoving] = useState<SiteEntry | null>(null),
    [query, setQuery] = useState(""),
    [page, setPage] = useState(1);
  async function reload() {
    setData(await apiRequest<SiteData>(undefined, "/api/site"));
    setError("");
    setSelectedAlbums([]);
  }
  useEffect(() => {
    void reload().catch((e) => setError(e.message));
  }, []);
  const filtered =
    data?.entries.filter(
      (e) =>
        e.segment === segment &&
        (sports
          ? matchesAlbum(e, query, "", platform)
          : (
              e.title +
              " " +
              e.city +
              " " +
              e.eventDate +
              " " +
              e.eventDate.split("-").reverse().join("/")
            )
              .toLocaleLowerCase("pt-BR")
              .includes(query.toLocaleLowerCase("pt-BR"))),
    ) ?? [];
  const entries = sports
    ? [...filtered].sort(
        (a, b) => b.eventDate.localeCompare(a.eventDate) || a.title.localeCompare(b.title),
      )
    : filtered;
  const catalog = albumCatalog(entries);
  function downloadCatalog() {
    if (!catalog.albums.length) return;
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(catalog, null, 2)], { type: "application/json" }),
    );
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `catalogo-${platform.toLowerCase() || "albuns"}-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setExportNotice(
      `Arquivo JSON preparado com ${catalog.albums.length} álbuns já cadastrados. A exportação respeita a busca e a plataforma selecionadas.`,
    );
  }
  const pages = Math.max(1, Math.ceil(entries.length / 9)),
    current = Math.min(page, pages);
  return (
    <DashboardShell area={sports ? "site-sports" : "site-studio"}>
      <main className="main site-manager">
        <header className="site-manager-heading">
          <div>
            <span className="eyebrow">Gestor do site</span>
            <h1>Gestão do {label}</h1>
            <p>
              {sports
                ? "Gerencie somente o site esportivo: calendário, destaques, fotos e arte dos atletas."
                : "Gerencie a apresentação, os links e os trabalhos do Studio."}
            </p>
          </div>
          <Link
            className="button outline"
            href={`/site/previa/${sports ? "esporte" : "studio"}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            <ExternalLink size={16} /> Prévia do {label}
          </Link>
        </header>
        <nav className="site-tabs" aria-label="Conteúdo do site">
          {sports && (
            <>
              <button
                className={tab === "calendar" ? "selected" : ""}
                onClick={() => setTab("calendar")}
              >
                Calendário de eventos
              </button>
              <button
                className={tab === "highlights" ? "selected" : ""}
                onClick={() => setTab("highlights")}
              >
                Eventos em destaque
              </button>
            </>
          )}
          <button
            className={tab === "galleries" ? "selected" : ""}
            onClick={() => setTab("galleries")}
          >
            {sports ? "Álbuns de fotos" : "Trabalhos do Studio"}
          </button>
          {sports && (
            <button
              className={tab === "artwork" ? "selected" : ""}
              onClick={() => setTab("artwork")}
            >
              Arte Eu Vou
            </button>
          )}
          <button
            className={tab === "settings" ? "selected" : ""}
            onClick={() => setTab("settings")}
          >
            Apresentação e links
          </button>
          {sports && (
            <>
              <button
                className={tab === "visuals" ? "selected" : ""}
                onClick={() => setTab("visuals")}
              >
                Fotos de trabalhos
              </button>
              <button
                className={tab === "instagram" ? "selected" : ""}
                onClick={() => setTab("instagram")}
              >
                Instagram
              </button>
            </>
          )}
        </nav>
        {error && (
          <p className="error" role="alert">
            {error}{" "}
            <button
              className="button outline"
              onClick={() => void reload().catch((e) => setError(e.message))}
            >
              Tentar novamente
            </button>
          </p>
        )}
        {!data && !error && <p role="status">Carregando o site...</p>}
        {data &&
          (sports && (tab === "calendar" || tab === "highlights") ? (
            <SiteCalendarManager
              key={tab}
              data={data}
              reload={reload}
              highlights={tab === "highlights"}
            />
          ) : sports && tab === "artwork" ? (
            <SiteArtworkManager data={data} reload={reload} />
          ) : tab === "settings" ? (
            <SettingsForm segment={segment} data={data} reload={reload} />
          ) : tab === "visuals" || tab === "instagram" ? (
            <SiteCollectionsForm
              key={tab}
              data={data}
              reload={reload}
              instagram={tab === "instagram"}
            />
          ) : (
            <>
              <div className="site-manager-toolbar">
                <div className="site-album-search-filters">
                  <label>
                    <Search size={17} />
                    <input
                      disabled={bulkBusy}
                      placeholder="Buscar álbum, cidade ou data"
                      value={query}
                      onChange={(e) => {
                        setQuery(e.target.value);
                        setPage(1);
                        setExportNotice("");
                        setSelectedAlbums([]);
                      }}
                    />
                  </label>
                  {sports && (
                    <label className="site-platform-filter">
                      <span>Plataforma</span>
                      <select
                        aria-label="Filtrar álbuns por plataforma"
                        disabled={bulkBusy}
                        value={platform}
                        onChange={(e) => {
                          setPlatform(e.target.value as AlbumPlatform);
                          setPage(1);
                          setExportNotice("");
                          setSelectedAlbums([]);
                        }}
                      >
                        <option value="">Todas as plataformas</option>
                        <option value="Banlek">Banlek</option>
                        <option value="Fotop">Fotop</option>
                      </select>
                    </label>
                  )}
                </div>
                <div className="site-album-toolbar-actions">
                  {sports && (
                    <button
                      className="button outline"
                      disabled={!catalog.albums.length}
                      onClick={downloadCatalog}
                    >
                      <Download size={17} />
                      Baixar catálogo JSON
                    </button>
                  )}
                  {sports && (
                    <button className="button outline" onClick={() => setImporting(true)}>
                      <Link2 size={17} />
                      Importar catálogo
                    </button>
                  )}
                  <button className="button primary" onClick={() => setEditor("new")}>
                    <Plus size={17} /> Novo álbum
                  </button>
                </div>
              </div>
              {exportNotice && (
                <p className="site-form-notice" role="status">
                  {exportNotice}
                </p>
              )}
              {sports && (
                <p className="site-manager-note">
                  {entries.length} álbuns encontrados. O JSON exporta os álbuns já cadastrados,
                  considerando os filtros, em todas as páginas. Ele não consulta novos álbuns na
                  Banlek/Fotop.
                </p>
              )}
              {sports && <GalleryPreviewOptions data={data} reload={reload} />}
              <p className="site-manager-note">
                Cole o link do álbum da Banlek/Fotop para buscar título e capa. Se a plataforma não
                fornecer os dados, preencha o título e envie a capa manualmente. Estes álbuns são
                independentes do calendário e da agenda da equipe.
              </p>
              {sports && (
                <SiteAlbumBulk
                  entries={entries}
                  pageEntries={entries.slice((current - 1) * 9, current * 9)}
                  selected={entries.filter((entry) => selectedAlbums.includes(entry.id))}
                  select={setSelectedAlbums}
                  busy={bulkBusy}
                  setBusy={setBulkBusy}
                  reload={reload}
                />
              )}
              {entries.length ? (
                <>
                  <div className="site-admin-grid">
                    {entries.slice((current - 1) * 9, current * 9).map((entry) => (
                      <article
                        key={entry.id}
                        className={`site-admin-card${selectedAlbums.includes(entry.id) ? " site-album-selected" : ""}`}
                      >
                        <div className="site-admin-cover">
                          {entry.coverUrl ? (
                            <img
                              src={entry.coverUrl}
                              alt=""
                              loading="lazy"
                              referrerPolicy="no-referrer"
                            />
                          ) : (
                            <ImagePlus size={30} />
                          )}
                          <span className={entry.published ? "site-published" : "site-draft"}>
                            {entry.published ? "Na vitrine" : "Rascunho"}
                          </span>
                        </div>
                        <div>
                          {sports && (
                            <label className="site-album-select">
                              <input
                                type="checkbox"
                                aria-label={`Selecionar álbum ${entry.title}`}
                                checked={selectedAlbums.includes(entry.id)}
                                disabled={bulkBusy}
                                onChange={(event) =>
                                  setSelectedAlbums((ids) =>
                                    event.target.checked
                                      ? [...new Set([...ids, entry.id])]
                                      : ids.filter((id) => id !== entry.id),
                                  )
                                }
                              />
                              <span>Selecionar álbum</span>
                            </label>
                          )}
                          <small>
                            {entry.segment === "sports" ? "Esporte" : "Studio e Eventos"} ·{" "}
                            {entry.platform} · {entry.eventDate.split("-").reverse().join("/")}
                          </small>
                          <h2>{entry.title}</h2>
                          <p>
                            {entry.city || "Sem cidade"}
                            {entry.featured ? " · Destaque" : ""}
                          </p>
                          <div className="site-admin-actions">
                            <button className="button outline" onClick={() => setEditor(entry)}>
                              <Pencil size={15} /> Editar
                            </button>
                            <a
                              className="button outline"
                              href={entry.externalUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              aria-label={`Abrir galeria ${entry.title}`}
                            >
                              <ExternalLink size={15} />
                            </a>
                            <button
                              className="button outline"
                              aria-label={`Excluir ${entry.title}`}
                              onClick={() => setRemoving(entry)}
                            >
                              <Trash2 size={15} />
                            </button>
                          </div>
                        </div>
                      </article>
                    ))}
                  </div>
                  <div className="site-admin-pagination">
                    <button
                      className="button outline"
                      disabled={bulkBusy || current === 1}
                      onClick={() => setPage(current - 1)}
                    >
                      Anterior
                    </button>
                    <span>
                      {current} / {pages}
                    </span>
                    <button
                      className="button outline"
                      disabled={bulkBusy || current === pages}
                      onClick={() => setPage(current + 1)}
                    >
                      Próxima
                    </button>
                  </div>
                </>
              ) : (
                <div className="site-manager-empty">
                  <ImagePlus size={30} />
                  <h2>
                    {query || platform
                      ? "Nenhuma galeria encontrada"
                      : "Sua primeira galeria começa aqui"}
                  </h2>
                  <p>Adicione o link de um evento, uma capa e publique no site.</p>
                  <button className="button primary" onClick={() => setEditor("new")}>
                    Cadastrar galeria
                  </button>
                </div>
              )}
            </>
          ))}
        {importing && (
          <Dialog close={() => setImporting(false)}>
            <SiteCatalogImport data={data!} reload={reload} />
          </Dialog>
        )}
        {editor && (
          <Dialog close={() => setEditor(null)}>
            <EntryForm
              segment={segment}
              entry={editor === "new" ? null : editor}
              save={async (input) => {
                await apiRequest(input, "/api/site");
                await reload();
                setEditor(null);
              }}
            />
          </Dialog>
        )}
        {removing && (
          <Dialog close={() => setRemoving(null)}>
            <RemoveForm
              entry={removing}
              remove={async () => {
                await apiRequest(
                  { action: "remove", id: removing.id, version: removing.version },
                  "/api/site",
                );
                await reload();
                setRemoving(null);
              }}
            />
          </Dialog>
        )}
      </main>
    </DashboardShell>
  );
}
function SettingsForm({
  data,
  reload,
  segment,
}: {
  data: SiteData;
  reload: () => Promise<void>;
  segment: Segment;
}) {
  const settingsFields = fieldsBySegment[segment];
  const { busy, error, submit } = useSubmit();
  const [saved, setSaved] = useState(false);
  const settings = { ...data.settings, ...homePresentation(data.settings) };
  return (
    <form
      className="site-settings-form"
      onChange={() => setSaved(false)}
      onSubmit={(e) =>
        void submit(e, async (fields) => {
          const settings = {
            ...data.settings,
            ...Object.fromEntries(settingsFields.map(([key]) => [key, fields.get(key)])),
            ...(segment === "sports"
              ? { sportsPublished: fields.get("sportsPublished") === "on" ? "true" : "false" }
              : {}),
          };
          await apiRequest({ action: "settings", version: data.version, settings }, "/api/site");
          await reload();
          setSaved(true);
        })
      }
    >
      <h2>Apresentação e links do {segment === "sports" ? "Esporte" : "Studio"}</h2>
      <p>
        Os dados desta área são independentes da outra gestão. Os campos de WhatsApp usam o número
        principal quando ficam vazios.
      </p>
      {segment === "sports" && (
        <fieldset className="site-cover-field">
          <legend>Publicação do Esporte</legend>
          <label className="site-check">
            <input
              type="checkbox"
              name="sportsPublished"
              defaultChecked={data.settings.sportsPublished === "true"}
            />
            Site de Esporte publicado
          </label>
          <small>
            Marcado: os visitantes acessam o site completo em /esporte. Desmarcado: a tela de
            construção volta a aparecer. O conteúdo cadastrado é preservado. Salve a apresentação
            para aplicar.
          </small>
        </fieldset>
      )}
      <div className="site-settings-grid">
        {settingsFields.map(([key, label, multiline, optional]) => (
          <label key={key}>
            {label}
            {multiline ? (
              <textarea
                name={key}
                defaultValue={settings[key]}
                required={!optional}
                maxLength={key === "about" ? 2000 : 800}
                rows={4}
              />
            ) : (
              <input
                name={key}
                defaultValue={settings[key]}
                type={key.endsWith("Url") || key.endsWith("Instagram") ? "url" : "text"}
                required={!optional}
                maxLength={800}
              />
            )}
          </label>
        ))}
      </div>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {saved && <p role="status">Apresentação salva.</p>}
      <button disabled={busy} className="button primary">
        {busy ? "Salvando..." : "Salvar apresentação"}
      </button>
    </form>
  );
}
function EntryForm({
  entry,
  save,
  segment,
}: {
  entry: SiteEntry | null;
  save: (input: Record<string, unknown>) => Promise<void>;
  segment: Segment;
}) {
  const { busy, error, submit } = useSubmit();
  const [id] = useState(() => entry?.id ?? crypto.randomUUID());
  const [title, setTitle] = useState(entry?.title ?? ""),
    [entryDate, setEntryDate] = useState(entry?.eventDate || ""),
    [entryCity, setEntryCity] = useState(entry?.city || ""),
    [entryCategory, setEntryCategory] = useState(entry?.category || ""),
    [url, setUrl] = useState(entry?.externalUrl ?? ""),
    [remote, setRemote] = useState(entry?.coverRemoteUrl ?? ""),
    [asset, setAsset] = useState(entry?.coverAssetId ?? null);
  const [availability, setAvailability] = useState(entry?.availability || "unknown");
  const [image, setImage] = useState<string | undefined>(),
    [working, setWorking] = useState(false),
    [notice, setNotice] = useState("");
  const preview = image || (asset ? `/api/site/imagem?id=${asset}` : remote);
  async function upload(file: File | undefined) {
    if (!file) return;
    setWorking(true);
    setNotice("");
    try {
      if (file.size > 20_000_000 || !["image/jpeg", "image/png", "image/webp"].includes(file.type))
        throw new Error("Escolha JPG, PNG ou WebP de até 20 MB.");
      const source = await createImageBitmap(file);
      try {
        const scale = Math.min(1, 1600 / Math.max(source.width, source.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(source.width * scale));
        canvas.height = Math.max(1, Math.round(source.height * scale));
        const context = canvas.getContext("2d");
        if (!context) throw new Error("Não foi possível preparar a imagem.");
        context.drawImage(source, 0, 0, canvas.width, canvas.height);
        const result = canvas.toDataURL("image/webp", 0.84);
        if (result.length > 2_790_000)
          throw new Error("Imagem muito grande. Envie uma capa menor.");
        setImage(result);
        setAsset(null);
        setRemote("");
      } finally {
        source.close();
      }
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "Não foi possível abrir a imagem.");
    } finally {
      setWorking(false);
    }
  }
  async function importLink() {
    setWorking(true);
    setNotice("");
    try {
      const result = await apiRequest<{
        title: string;
        coverUrl: string;
        eventDate?: string;
        city?: string;
        category?: string;
        availability?: typeof availability;
      }>({ action: "preview", url }, "/api/site");
      if (result.title && !title) setTitle(result.title);
      if (result.eventDate && !entryDate) setEntryDate(result.eventDate);
      if (result.city && !entryCity) setEntryCity(result.city);
      if (result.category && !entryCategory) setEntryCategory(result.category);
      if (result.availability) setAvailability(result.availability);
      if (result.coverUrl) {
        setRemote(result.coverUrl);
        setImage(undefined);
        setAsset(null);
        setNotice("Capa encontrada. Confira se ela pertence a este evento antes de publicar.");
      } else setNotice("O link não forneceu uma capa. Você pode enviar a imagem abaixo.");
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "Envie a capa manualmente.");
    } finally {
      setWorking(false);
    }
  }
  return (
    <form
      className="site-entry-form"
      onSubmit={(e) =>
        void submit(e, async (f) => {
          if (working) throw new RequestError("Aguarde a imagem terminar de carregar.", 400);
          await save({
            action: "save",
            id,
            version: entry?.version ?? 0,
            title,
            externalUrl: url,
            segment,
            eventDate: f.get("eventDate"),
            city: f.get("city"),
            category: f.get("category"),
            published: f.get("published") === "on",
            featured:
              segment === "sports" ? (entry?.featured ?? false) : f.get("featured") === "on",
            sortOrder: segment === "sports" ? (entry?.sortOrder ?? 0) : Number(f.get("sortOrder")),
            ...(segment === "sports"
              ? {
                  availability,
                  availableAt:
                    availability === "pending" && f.get("availableAt")
                      ? new Date(String(f.get("availableAt"))).toISOString()
                      : null,
                }
              : {}),
            coverAssetId: asset,
            coverRemoteUrl: remote,
            ...(image ? { image } : {}),
          });
        })
      }
    >
      <h2 id="dialog-title">{entry ? "Editar galeria" : "Nova galeria"}</h2>
      <p className="dialog-subtitle">
        O visitante verá o card e será direcionado para o link da galeria.
      </p>
      <div className="form-fields">
        <label>
          Link do evento ou galeria
          <input
            type="url"
            required
            maxLength={2048}
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://..."
          />
        </label>
        <button
          type="button"
          className="button outline"
          disabled={working || busy || !url}
          onClick={() => void importLink()}
        >
          <Link2 size={16} />
          {working ? "Preparando..." : "Buscar título e capa pelo link"}
        </button>
        <label>
          Título
          <input
            required
            maxLength={140}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </label>
        <div className="site-form-pair">
          <label>
            Área
            <input readOnly value={segment === "sports" ? "Esporte" : "Studio"} />
          </label>
          <label>
            Data do evento
            <input
              name="eventDate"
              type="date"
              value={entryDate}
              onChange={(e) => setEntryDate(e.target.value)}
              required
            />
          </label>
        </div>
        <div className="site-form-pair">
          <label>
            Cidade
            <input
              name="city"
              maxLength={100}
              value={entryCity}
              onChange={(e) => setEntryCity(e.target.value)}
            />
          </label>
          <label>
            Categoria
            <input
              name="category"
              maxLength={80}
              placeholder={
                segment === "sports"
                  ? "Corrida, pedal, campeonato..."
                  : "Casamento, ensaio, 15 anos..."
              }
              value={entryCategory}
              onChange={(e) => setEntryCategory(e.target.value)}
            />
          </label>
        </div>
        <fieldset className="site-cover-field">
          <legend>Capa da galeria</legend>
          {preview ? (
            <img src={preview} alt="Prévia da capa" referrerPolicy="no-referrer" />
          ) : (
            <span className="site-cover-placeholder">
              <ImagePlus size={32} /> Envie uma capa ou busque pelo link
            </span>
          )}
          <label className="site-upload">
            <Upload size={17} /> Enviar imagem
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              disabled={working || busy}
              onChange={(e) => void upload(e.target.files?.[0])}
            />
          </label>
          <small>
            A imagem é otimizada para o site. A arte completa é preservada, sem recorte.
          </small>
          {preview && (
            <button
              type="button"
              className="button outline"
              onClick={() => {
                setImage(undefined);
                setRemote("");
                setAsset(null);
              }}
            >
              Remover capa
            </button>
          )}
        </fieldset>
        {notice && (
          <p className="site-form-notice" role="status">
            {notice}
          </p>
        )}
        {segment === "studio" && (
          <label>
            Ordem de exibição
            <input
              name="sortOrder"
              type="number"
              min={-10000}
              max={10000}
              defaultValue={entry?.sortOrder ?? 0}
            />
            <small>Menor número aparece primeiro. Empates seguem a data mais recente.</small>
          </label>
        )}
        {segment === "sports" && (
          <div className="site-availability-fields">
            <label>
              Disponibilidade na plataforma
              <select
                value={availability}
                onChange={(e) => setAvailability(e.target.value as typeof availability)}
              >
                <option value="unknown">Não confirmada</option>
                <option value="available">Disponível para venda</option>
                <option value="pending">Aguardando publicação</option>
              </select>
            </label>
            <p>
              Este status é diferente de disponibilizar o card no site. Só marque disponível depois
              de confirmar na Banlek/Fotop.
            </p>
            {availability === "pending" && (
              <label>
                Liberação prevista (opcional)
                <input
                  name="availableAt"
                  type="datetime-local"
                  defaultValue={
                    entry?.availableAt
                      ? new Date(
                          new Date(entry.availableAt).getTime() -
                            new Date(entry.availableAt).getTimezoneOffset() * 60000,
                        )
                          .toISOString()
                          .slice(0, 16)
                      : ""
                  }
                />
                <small>
                  Usa o horário local deste computador. O relógio não confirma sozinho que a
                  plataforma liberou o álbum.
                </small>
              </label>
            )}
          </div>
        )}
        {segment === "studio" && (
          <label className="site-check">
            <input name="featured" type="checkbox" defaultChecked={entry?.featured} /> Destacar esta
            galeria (aparece antes das demais)
          </label>
        )}
        <label className="site-check">
          <input name="published" type="checkbox" defaultChecked={entry?.published} />{" "}
          Disponibilizar na página desta área
        </label>
        <p className="site-manager-note">Desmarque a publicação para manter como rascunho.</p>
      </div>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <button className="button primary" disabled={busy || working}>
        {busy ? "Salvando..." : "Salvar galeria"}
      </button>
    </form>
  );
}
function RemoveForm({ entry, remove }: { entry: SiteEntry; remove: () => Promise<void> }) {
  const { busy, error, submit } = useSubmit();
  return (
    <form onSubmit={(e) => void submit(e, remove)}>
      <h2 id="dialog-title">Excluir galeria do site?</h2>
      <p className="dialog-subtitle">
        “{entry.title}” será retirada da vitrine. O álbum na plataforma de origem e os eventos da
        agenda interna serão preservados.
      </p>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <button className="button primary" disabled={busy}>
        {busy ? "Excluindo..." : "Excluir do site"}
      </button>
    </form>
  );
}

function GalleryPreviewOptions({ data, reload }: { data: SiteData; reload: () => Promise<void> }) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  return (
    <div className="site-gallery-options">
      <label className="site-demo-toggle">
        <input
          type="checkbox"
          checked={data.settings.sportsDemoEvents !== "false"}
          disabled={busy}
          onChange={async (e) => {
            const show = e.target.checked;
            setBusy(true);
            setError("");
            try {
              await apiRequest(
                {
                  action: "settings",
                  version: data.version,
                  settings: { sportsDemoEvents: String(show) },
                },
                "/api/site",
              );
              await reload();
            } catch (e) {
              setError(e instanceof Error ? e.message : "Não foi possível salvar.");
            } finally {
              setBusy(false);
            }
          }}
        />
        <span>
          <strong>Mostrar álbuns de exemplo na prévia</strong>
          <small>Desmarque para mostrar somente os álbuns reais que você cadastrou.</small>
        </span>
      </label>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
    </div>
  );
}
