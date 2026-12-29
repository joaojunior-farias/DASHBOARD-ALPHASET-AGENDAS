"use client";
import {
  CalendarDays,
  ExternalLink,
  ImagePlus,
  Pencil,
  Plus,
  Search,
  Star,
  Trash2,
  Upload,
} from "lucide-react";
import { useState } from "react";
import { useSportsToday } from "../public-site/sports/use-sports-today";
import { apiRequest } from "@/lib/api-client";
import { useSubmit } from "@/hooks/use-submit";
import { Dialog } from "@/components/ui/dashboard-ui";
import type { SiteCalendarEvent, SiteData } from "@/features/public-site/shared/company-model";
import {
  dateLabel,
  kitPriceLabel,
  registrationLabel,
  sportsToday,
  upcomingRaces,
} from "@/features/public-site/sports/sports-calendar-model";
import { prepareSiteImage } from "@/features/site-management/site-image-upload";

export function SiteCalendarManager({
  data,
  reload,
  highlights = false,
}: {
  data: SiteData;
  reload: () => Promise<void>;
  highlights?: boolean;
}) {
  const [editor, setEditor] = useState<SiteCalendarEvent | "new" | null>(null),
    [removing, setRemoving] = useState<SiteCalendarEvent | null>(null),
    [query, setQuery] = useState(""),
    [period, setPeriod] = useState("all"),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const today = useSportsToday(sportsToday()),
    events = data.calendarEvents || [],
    upcoming = events.filter((e) => e.published && e.eventDate >= today),
    chosen = upcomingRaces(events, today);
  const filtered = events.filter(
    (e) =>
      (!highlights || (e.published && e.eventDate >= today)) &&
      (period === "all" || (period === "completed" ? e.eventDate < today : e.eventDate >= today)) &&
      (e.title + " " + e.city)
        .toLocaleLowerCase("pt-BR")
        .includes(query.toLocaleLowerCase("pt-BR")),
  );
  async function feature(event: SiteCalendarEvent) {
    setError("");
    setBusy(true);
    try {
      await apiRequest(
        {
          action: "calendar-feature",
          id: event.id,
          version: event.version,
          featured: !event.featured,
        },
        "/api/site",
      );
      await reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Não foi possível alterar o destaque.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="site-calendar-manager">
      <div className="site-section-intro">
        <div>
          <span className="eyebrow">{highlights ? "Abertura do site" : "Calendário do site"}</span>
          <h2>{highlights ? "Eventos em destaque" : "Eventos esportivos"}</h2>
          <p>
            {highlights
              ? "Escolha até quatro eventos já cadastrados no calendário. Os escolhidos têm prioridade; as vagas restantes entram automaticamente pela data mais próxima. Eventos passados e rascunhos ficam fora dos destaques."
              : "Cadastre as próximas corridas, pedais e competições. Eventos concluídos permanecem neste histórico e saem do site à meia-noite após a data do evento, no horário de Belém."}
          </p>
        </div>
        <a
          className="button outline"
          target="_blank"
          rel="noopener noreferrer"
          href={`/site/previa/esporte${highlights ? "" : "/calendario"}`}
        >
          <ExternalLink size={16} />
          Ver na prévia
        </a>
      </div>
      {highlights && (
        <div className="site-highlight-summary">
          <strong>
            {upcoming.filter((e) => e.featured).length} escolhidos por você · {chosen.length} no
            topo do site
          </strong>
          <ol>
            {chosen.map((e) => (
              <li key={e.id}>
                <span>{e.title}</span>
                <small>
                  {dateLabel(e.eventDate)} · {e.featured ? "Manual" : "Automático"}
                </small>
              </li>
            ))}
          </ol>
          {!chosen.length && (
            <p>Cadastre e publique seu primeiro evento na aba Calendário de eventos.</p>
          )}
        </div>
      )}
      <div className="site-manager-toolbar">
        <label>
          <Search size={17} />
          <input
            aria-label="Buscar evento do calendário"
            placeholder="Buscar evento ou cidade"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        {!highlights && (
          <label>
            <select
              aria-label="Filtrar histórico dos eventos"
              value={period}
              onChange={(e) => setPeriod(e.target.value)}
            >
              <option value="all">Todos os eventos</option>
              <option value="active">Atuais e futuros</option>
              <option value="completed">Histórico · concluídos</option>
            </select>
          </label>
        )}
        {!highlights && (
          <button className="button primary" onClick={() => setEditor("new")}>
            <Plus size={17} />
            Criar evento
          </button>
        )}
      </div>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {filtered.length ? (
        <div className="site-admin-grid">
          {filtered.map((event) => (
            <article className="site-admin-card" key={event.id}>
              <div className="site-admin-cover">
                {event.coverUrl ? (
                  <img src={event.coverUrl} alt="" loading="lazy" referrerPolicy="no-referrer" />
                ) : (
                  <CalendarDays size={34} />
                )}
                <span className={event.published ? "site-published" : "site-draft"}>
                  {event.eventDate < today
                    ? "Evento concluído"
                    : event.published
                      ? "Publicado na prévia"
                      : "Rascunho"}
                </span>
              </div>
              <div>
                <small>
                  {dateLabel(event.eventDate)} · {event.modality}
                </small>
                <h2>{event.title}</h2>
                <p>
                  {event.location}
                  {event.city ? ` · ${event.city}` : ""}
                </p>
                <p>
                  Concentração: {event.gatheringTime || "Não informada"} · Largada:{" "}
                  {event.startTime}
                </p>
                <p>Percursos: {event.distances}</p>
                <p>{registrationLabel(event)}</p>
                {event.organizer && <p>Organizador: {event.organizer}</p>}
                {kitPriceLabel(event.kitPriceCents) && (
                  <p>Kit: {kitPriceLabel(event.kitPriceCents)}</p>
                )}
                {highlights ? (
                  <button
                    type="button"
                    disabled={busy}
                    aria-pressed={Boolean(event.featured)}
                    className={`button ${event.featured ? "primary" : "outline"} site-feature-button`}
                    onClick={() => void feature(event)}
                  >
                    <Star size={16} fill={event.featured ? "currentColor" : "none"} />
                    {event.featured ? "Retirar destaque manual" : "Escolher destaque"}
                  </button>
                ) : (
                  <div className="site-admin-actions">
                    <button className="button outline" onClick={() => setEditor(event)}>
                      <Pencil size={15} />
                      Editar
                    </button>
                    <button
                      className="button outline"
                      aria-label={`Excluir evento ${event.title}`}
                      onClick={() => setRemoving(event)}
                    >
                      <Trash2 size={15} />
                    </button>
                    {event.featured && (
                      <span className="site-feature-tag">
                        <Star size={13} />
                        Destaque
                      </span>
                    )}
                  </div>
                )}
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="site-manager-empty">
          <CalendarDays size={34} />
          <h2>
            {query
              ? "Nenhum evento encontrado"
              : highlights
                ? "Nenhum evento disponível para destaque"
                : "Seu calendário começa aqui"}
          </h2>
          <p>
            {highlights
              ? "Publique eventos de hoje ou de datas futuras na aba Calendário de eventos."
              : "Crie o evento com capa, data, horários, percursos e WhatsApp do organizador."}
          </p>
          {!highlights && (
            <button className="button primary" onClick={() => setEditor("new")}>
              Criar evento
            </button>
          )}
        </div>
      )}
      {editor && (
        <Dialog close={() => setEditor(null)}>
          <CalendarEventForm
            event={editor === "new" ? null : editor}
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
          <CalendarRemove
            event={removing}
            remove={async () => {
              await apiRequest(
                { action: "calendar-remove", id: removing.id, version: removing.version },
                "/api/site",
              );
              await reload();
              setRemoving(null);
            }}
          />
        </Dialog>
      )}
    </section>
  );
}
function CalendarEventForm({
  event,
  save,
}: {
  event: SiteCalendarEvent | null;
  save: (input: Record<string, unknown>) => Promise<void>;
}) {
  const { busy, error, submit } = useSubmit();
  const [id] = useState(() => event?.id || crypto.randomUUID());
  const [asset, setAsset] = useState<string | null>(event?.coverAssetId || null),
    [remote, setRemote] = useState(event?.coverRemoteUrl || ""),
    [registrationStatus, setRegistrationStatus] = useState(event?.registrationStatus || "open"),
    [uploading, setUploading] = useState(false),
    [notice, setNotice] = useState("");
  async function upload(file?: File) {
    if (!file) return;
    setUploading(true);
    setNotice("");
    try {
      const image = await prepareSiteImage(file);
      const result = await apiRequest<{ url: string }>({ action: "asset", image }, "/api/site");
      setAsset(new URL(result.url, location.origin).searchParams.get("id"));
      setRemote("");
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "Reenvie a capa.");
    } finally {
      setUploading(false);
    }
  }
  const cover = asset ? `/api/site/imagem?id=${asset}` : remote;
  return (
    <form
      className="site-entry-form"
      onSubmit={(e) =>
        void submit(e, async (f) => {
          if (uploading) throw new Error("Aguarde o envio da capa.");
          await save({
            action: "calendar-save",
            id,
            version: event?.version ?? 0,
            title: f.get("title"),
            eventDate: f.get("eventDate"),
            modality: f.get("modality"),
            gatheringTime: f.get("gatheringTime"),
            startTime: f.get("startTime"),
            location: f.get("location"),
            city: f.get("city"),
            distances: f.get("distances"),
            whatsapp: String(f.get("whatsapp")).replace(/\D/g, ""),
            organizer: f.get("organizer"),
            kitPriceCents:
              f.get("kitPrice") === "" ? null : Math.round(Number(f.get("kitPrice")) * 100),
            registrationStatus,
            published: f.get("published") === "on",
            coverAssetId: asset,
            coverRemoteUrl: remote,
          });
        })
      }
    >
      <h2 id="dialog-title">{event ? "Editar evento esportivo" : "Criar evento esportivo"}</h2>
      <p className="dialog-subtitle">
        Este evento alimenta o calendário e pode aparecer nos destaques do site.
      </p>
      <div className="form-fields">
        <label>
          Nome do evento
          <input name="title" required maxLength={140} defaultValue={event?.title} />
        </label>
        <div className="site-form-pair">
          <label>
            Data do evento
            <input
              name="eventDate"
              type="date"
              required
              min="2000-01-01"
              max="2099-12-31"
              defaultValue={event?.eventDate}
            />
          </label>
          <label>
            Modalidade
            <input
              name="modality"
              list="site-sports-modalities"
              required
              maxLength={80}
              defaultValue={event?.modality || "Corrida de rua"}
            />
            <datalist id="site-sports-modalities">
              {[
                "Corrida de rua",
                "Corrida de trilha",
                "Ciclismo",
                "Caminhada",
                "Hyrox",
                "Corrida de obstáculos",
              ].map((v) => (
                <option key={v} value={v} />
              ))}
            </datalist>
          </label>
        </div>
        <div className="site-form-pair">
          <label>
            Concentração (opcional)
            <input name="gatheringTime" type="time" defaultValue={event?.gatheringTime} />
          </label>
          <label>
            Largada
            <input name="startTime" type="time" required defaultValue={event?.startTime} />
          </label>
        </div>
        <label>
          Local
          <input
            name="location"
            required
            maxLength={180}
            placeholder="Praia do Caripi"
            defaultValue={event?.location}
          />
        </label>
        <div className="site-form-pair">
          <label>
            Cidade / UF
            <input
              name="city"
              maxLength={100}
              placeholder="Barcarena / PA"
              defaultValue={event?.city}
            />
          </label>
          <label>
            Percursos
            <input
              name="distances"
              required
              maxLength={120}
              placeholder="5 km e 10 km"
              defaultValue={event?.distances}
            />
          </label>
        </div>
        <div className="site-form-pair">
          <label>
            Valor do kit em R$ (opcional)
            <input
              name="kitPrice"
              type="number"
              min="0"
              max="999999.99"
              step="0.01"
              placeholder="Não informado"
              defaultValue={
                event?.kitPriceCents == null ? "" : (event.kitPriceCents / 100).toFixed(2)
              }
            />
            <small>Deixe em branco para não exibir o valor. Use 0 para kit gratuito.</small>
          </label>
          <label>
            Organizador (opcional)
            <input name="organizer" maxLength={140} defaultValue={event?.organizer} />
          </label>
        </div>
        <label>
          Situação das inscrições
          <select
            name="registrationStatus"
            value={registrationStatus}
            onChange={(e) => setRegistrationStatus(e.target.value as "open" | "soon" | "closed")}
          >
            <option value="open">Inscrições abertas</option>
            <option value="soon">Inscrições em breve</option>
            <option value="closed">Inscrições encerradas</option>
          </select>
          <small>
            Em breve ou encerradas bloqueiam somente o WhatsApp. Você pode reabrir um novo lote a
            qualquer momento; a arte Eu Vou continua disponível.
          </small>
        </label>
        <label>
          WhatsApp para inscrições
          <input
            name="whatsapp"
            type="tel"
            required={registrationStatus === "open"}
            maxLength={25}
            placeholder="55 91 99999-9999"
            defaultValue={event?.whatsapp}
          />
          <small>
            Informe DDI e DDD. Obrigatório somente com inscrições abertas, quando o botão
            Inscrever-se abre a conversa.
          </small>
        </label>
        <fieldset className="site-cover-field">
          <legend>Capa do evento</legend>
          {cover ? (
            <img src={cover} alt="Prévia da capa" referrerPolicy="no-referrer" />
          ) : (
            <span className="site-cover-placeholder">
              <ImagePlus size={30} />
              Envie a arte da corrida
            </span>
          )}
          <label className="site-upload">
            <Upload size={17} />
            Enviar capa
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              disabled={uploading || busy}
              onChange={(e) => void upload(e.target.files?.[0])}
            />
          </label>
          {cover && (
            <button
              type="button"
              className="button outline"
              onClick={() => {
                setAsset(null);
                setRemote("");
              }}
            >
              Remover capa
            </button>
          )}
          <small>JPG, PNG ou WebP, até 20 MB antes da otimização.</small>
        </fieldset>
        {notice && (
          <p role="alert" className="site-form-notice">
            {notice}
          </p>
        )}
        <label className="site-check">
          <input name="published" type="checkbox" defaultChecked={event?.published ?? false} />
          Disponibilizar no calendário da prévia
        </label>
        <p className="site-manager-note">
          Sem esta opção, o evento fica em rascunho. Os destaques são escolhidos na aba Eventos em
          destaque.
        </p>
      </div>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <button disabled={busy || uploading} className="button primary">
        {uploading ? "Enviando capa..." : busy ? "Salvando..." : "Salvar evento"}
      </button>
    </form>
  );
}
function CalendarRemove({
  event,
  remove,
}: {
  event: SiteCalendarEvent;
  remove: () => Promise<void>;
}) {
  const { busy, error, submit } = useSubmit();
  return (
    <form onSubmit={(e) => void submit(e, remove)}>
      <h2 id="dialog-title">Excluir evento do site?</h2>
      <p className="dialog-subtitle">
        “{event.title}” sairá do calendário, dos destaques e do Eu Vou. A agenda da equipe e os
        álbuns de fotos serão preservados.
      </p>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      <button className="button primary" disabled={busy}>
        {busy ? "Excluindo..." : "Excluir evento do site"}
      </button>
    </form>
  );
}
