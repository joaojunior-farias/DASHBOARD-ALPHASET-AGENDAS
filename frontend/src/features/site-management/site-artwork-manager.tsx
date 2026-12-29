"use client";
import { ExternalLink, ImagePlus, Upload } from "lucide-react";
import { useState } from "react";
import { apiRequest } from "@/lib/api-client";
import { useSubmit } from "@/hooks/use-submit";
import type { SiteCalendarEvent, SiteData } from "@/features/public-site/shared/company-model";
import { dateLabel } from "@/features/public-site/sports/sports-calendar-model";
import { prepareSiteImage } from "@/features/site-management/site-image-upload";
export function SiteArtworkManager({
  data,
  reload,
}: {
  data: SiteData;
  reload: () => Promise<void>;
}) {
  const events = data.calendarEvents || [],
    [selected, setSelected] = useState(events[0]?.id || "");
  const event = events.find((e) => e.id === selected) || events[0];
  return (
    <section>
      <div className="site-section-intro">
        <div>
          <span className="eyebrow">Arte do atleta</span>
          <h2>Arte Eu Vou</h2>
          <p>
            Use os eventos do calendário para oferecer uma arte em Stories e Feed. A foto do atleta
            é montada no próprio navegador e não é enviada ao servidor.
          </p>
        </div>
        <a
          className="button outline"
          href="/site/previa/esporte/eu-vou"
          target="_blank"
          rel="noopener noreferrer"
        >
          <ExternalLink size={16} />
          Abrir Eu Vou
        </a>
      </div>
      {event ? (
        <>
          <label className="site-event-picker">
            Evento
            <select value={event.id} onChange={(e) => setSelected(e.target.value)}>
              {events.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.title} · {dateLabel(e.eventDate)}
                  {e.published ? "" : " · Rascunho"}
                </option>
              ))}
            </select>
          </label>
          <ArtworkForm key={event.id + ":" + event.version} event={event} reload={reload} />
        </>
      ) : (
        <div className="site-manager-empty">
          <ImagePlus size={32} />
          <h2>Cadastre o evento primeiro</h2>
          <p>Depois volte aqui para habilitar a arte e enviar as molduras.</p>
        </div>
      )}
    </section>
  );
}
function ArtworkForm({ event, reload }: { event: SiteCalendarEvent; reload: () => Promise<void> }) {
  const { busy, error, submit } = useSubmit(),
    [enabled, setEnabled] = useState(Boolean(event.artworkEnabled)),
    [ids, setIds] = useState({
      story: event.storyAssetId || null,
      feed: event.feedAssetId || null,
    }),
    [uploading, setUploading] = useState(false),
    [notice, setNotice] = useState(""),
    [saved, setSaved] = useState(false);
  async function upload(file: File | undefined, format: "story" | "feed") {
    if (!file) return;
    setUploading(true);
    setNotice("");
    setSaved(false);
    try {
      const image = await prepareSiteImage(file, format);
      const result = await apiRequest<{ url: string }>({ action: "asset", image }, "/api/site");
      setIds((v) => ({
        ...v,
        [format]: new URL(result.url, location.origin).searchParams.get("id"),
      }));
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "Reenvie o PNG.");
    } finally {
      setUploading(false);
    }
  }
  return (
    <form
      className="site-settings-form"
      onSubmit={(e) =>
        void submit(e, async () => {
          if (uploading) throw new Error("Aguarde o envio da moldura.");
          await apiRequest(
            {
              action: "calendar-artwork",
              id: event.id,
              version: event.version,
              artworkEnabled: enabled,
              storyAssetId: ids.story,
              feedAssetId: ids.feed,
            },
            "/api/site",
          );
          await reload();
          setSaved(true);
        })
      }
    >
      <h2>{event.title}</h2>
      <label className="site-check site-artwork-enabled">
        <input
          type="checkbox"
          checked={enabled}
          onChange={(e) => {
            setEnabled(e.target.checked);
            setSaved(false);
          }}
        />
        Habilitar Eu Vou para este evento
      </label>
      {!event.published && (
        <p className="site-form-notice">
          O evento está em rascunho. Ele só aparecerá no Eu Vou depois de ser publicado no
          calendário.
        </p>
      )}
      <p>
        Sem moldura personalizada, o site usa o modelo laranja e preto da Alpha. Para usar sua arte,
        envie um PNG com transparência na área em que a foto do atleta deve aparecer.
      </p>
      <div className="site-artwork-frames">
        {(["story", "feed"] as const).map((format) => (
          <fieldset className="site-cover-field" key={format}>
            <legend>{format === "story" ? "Stories · 1080 × 1920" : "Feed · 1080 × 1350"}</legend>
            {ids[format] ? (
              <img
                src={`/api/site/imagem?id=${ids[format]}`}
                alt={`Moldura ${format}`}
                className="site-transparent-image"
              />
            ) : (
              <span className="site-cover-placeholder">
                <ImagePlus size={30} />
                Modelo Alpha
              </span>
            )}
            <label className="site-upload">
              <Upload size={16} />
              Enviar moldura PNG
              <input
                type="file"
                accept="image/png"
                disabled={uploading || busy}
                onChange={(e) => void upload(e.target.files?.[0], format)}
              />
            </label>
            {ids[format] && (
              <button
                type="button"
                className="button outline"
                onClick={() => {
                  setIds((v) => ({ ...v, [format]: null }));
                  setSaved(false);
                }}
              >
                Usar modelo Alpha
              </button>
            )}
            <small>PNG nas medidas indicadas, até 2 MB após otimização.</small>
          </fieldset>
        ))}
      </div>
      {notice && (
        <p role="alert" className="error">
          {notice}
        </p>
      )}
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {saved && <p role="status">Arte Eu Vou salva.</p>}
      <button className="button primary" disabled={busy || uploading}>
        {uploading ? "Enviando..." : busy ? "Salvando..." : "Salvar Arte Eu Vou"}
      </button>
    </form>
  );
}
