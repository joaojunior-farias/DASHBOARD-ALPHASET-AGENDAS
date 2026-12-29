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
    [selected, setSelected] = useState(events[0]?.id || ""),
    [savedFor, setSavedFor] = useState("");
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
            <select
              value={event.id}
              onChange={(e) => {
                setSelected(e.target.value);
                setSavedFor("");
              }}
            >
              {events.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.title} · {dateLabel(e.eventDate)}
                  {e.published ? "" : " · Rascunho"}
                </option>
              ))}
            </select>
          </label>
          {savedFor === event.id && (
            <p role="status" className="site-form-notice">
              Arte Eu Vou salva. As molduras abaixo estão vinculadas a este evento. Abra a prévia
              para conferir.
            </p>
          )}
          <ArtworkForm
            key={event.id + ":" + event.version}
            event={event}
            reload={reload}
            changed={() => setSavedFor("")}
            saved={() => setSavedFor(event.id)}
          />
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
function ArtworkForm({
  event,
  reload,
  changed,
  saved,
}: {
  event: SiteCalendarEvent;
  reload: () => Promise<void>;
  changed: () => void;
  saved: () => void;
}) {
  const { busy, error, submit } = useSubmit(),
    [enabled, setEnabled] = useState(Boolean(event.artworkEnabled)),
    [ids, setIds] = useState({
      story: event.storyAssetId || null,
      feed: event.feedAssetId || null,
    }),
    [uploading, setUploading] = useState<"story" | "feed" | null>(null),
    [notice, setNotice] = useState({ story: "", feed: "" }),
    [previews, setPreviews] = useState<{ story: string; feed: string }>({ story: "", feed: "" }),
    [dirty, setDirty] = useState(false);
  function markChanged() {
    setDirty(true);
    changed();
  }
  async function upload(file: File | undefined, format: "story" | "feed") {
    if (!file) return;
    setUploading(format);
    setNotice((v) => ({ ...v, [format]: "" }));
    changed();
    try {
      const image = await prepareSiteImage(file, format);
      setPreviews((v) => ({ ...v, [format]: image }));
      const result = await apiRequest<{ url: string }>({ action: "asset", image }, "/api/site");
      const id = new URL(result.url, location.origin).searchParams.get("id");
      if (!id) throw new Error("Não foi possível confirmar o envio. Tente novamente.");
      setIds((v) => ({ ...v, [format]: id }));
      markChanged();
    } catch (e) {
      setPreviews((v) => ({ ...v, [format]: "" }));
      setNotice((v) => ({ ...v, [format]: e instanceof Error ? e.message : "Reenvie o PNG." }));
    } finally {
      setUploading(null);
    }
  }
  return (
    <form
      className="site-settings-form"
      onSubmit={(e) =>
        void submit(e, async () => {
          if (uploading) throw new Error("Aguarde o envio da moldura.");
          if (notice.story || notice.feed)
            throw new Error("Corrija ou cancele o envio com erro antes de salvar.");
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
          saved();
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
            markChanged();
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
      {dirty && (
        <p role="status" className="site-form-notice">
          Alterações ainda não publicadas. Confira as prévias e clique em Salvar Arte Eu Vou.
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
            {previews[format] || ids[format] ? (
              <img
                src={previews[format] || `/api/site/imagem?id=${ids[format]}`}
                alt={`Prévia da moldura ${format === "story" ? "Stories" : "Feed"}`}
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
                disabled={Boolean(uploading) || busy}
                aria-label={`Enviar moldura ${format === "story" ? "Stories" : "Feed"}`}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  void upload(file, format);
                }}
              />
            </label>
            {ids[format] && (
              <button
                type="button"
                className="button outline"
                disabled={Boolean(uploading) || busy}
                onClick={() => {
                  setIds((v) => ({ ...v, [format]: null }));
                  setPreviews((v) => ({ ...v, [format]: "" }));
                  markChanged();
                }}
              >
                Usar modelo Alpha
              </button>
            )}
            {uploading === format && <p role="status">Preparando e enviando moldura…</p>}
            {notice[format] && (
              <div className="site-artwork-upload-error">
                <p role="alert" className="error">
                  {notice[format]}
                </p>
                <button
                  type="button"
                  className="button outline"
                  onClick={() => setNotice((v) => ({ ...v, [format]: "" }))}
                >
                  Cancelar este envio
                </button>
              </div>
            )}
            <small>
              PNG com transparência de exatamente{" "}
              {format === "story" ? "1080 × 1920 pixels (9:16)" : "1080 × 1350 pixels (4:5)"}. Até 2
              MB após otimização. Arquivos em outras medidas serão recusados.
            </small>
          </fieldset>
        ))}
      </div>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      <button
        className="button primary"
        disabled={busy || Boolean(uploading) || Boolean(notice.story || notice.feed)}
      >
        {uploading ? "Enviando..." : busy ? "Salvando..." : "Salvar Arte Eu Vou"}
      </button>
    </form>
  );
}
