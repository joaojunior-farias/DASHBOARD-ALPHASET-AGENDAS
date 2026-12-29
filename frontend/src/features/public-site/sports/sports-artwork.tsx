"use client";
import Link from "next/link";
import { SportsWords, SportsOrbits } from "@/features/public-site/sports/sports-motion";
import { ArrowLeft, Download, ImagePlus, Move, RotateCcw, Share2 } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import type { SiteCalendarEvent } from "@/features/public-site/shared/company-model";
import {
  artworkFileError,
  artworkSize,
  initialAdjustment,
  photoPlacement,
} from "@/features/public-site/sports/sports-artwork-model";
import type {
  ArtworkFormat,
  PhotoAdjustment,
} from "@/features/public-site/sports/sports-artwork-model";
import { artworkFilename, createArtworkFile } from "./sports-artwork-export";
import { shareArtworkFile } from "./sports-sharing-model";
import { ArtworkEventPicker } from "./sports-artwork-event-picker";
import { dateLabel, eventOrder } from "@/features/public-site/sports/sports-calendar-model";
import "@/features/public-site/sports/styles/sports-artwork.css";
function useArtImage(url: string) {
  const [image, setImage] = useState<HTMLImageElement | null>(null),
    [error, setError] = useState(false);
  useEffect(() => {
    setImage(null);
    setError(false);
    if (!url) return;
    let active = true;
    const img = new Image();
    img.onload = () => {
      if (active) setImage(img);
    };
    img.onerror = () => {
      if (active) setError(true);
    };
    img.src = url;
    return () => {
      active = false;
    };
  }, [url]);
  return { image, error };
}
export function SportsArtwork({
  events,
  homeUrl = "/site/previa/esporte",
}: {
  events: SiteCalendarEvent[];
  homeUrl?: string;
}) {
  const choices = events.filter((e) => e.published && e.artworkEnabled && !e.demo).sort(eventOrder),
    [id, setId] = useState(choices[0]?.id || ""),
    [format, setFormat] = useState<ArtworkFormat>("story"),
    [photo, setPhoto] = useState<ImageBitmap | null>(null),
    [adjust, setAdjust] = useState<PhotoAdjustment>(initialAdjustment),
    [error, setError] = useState(""),
    [loading, setLoading] = useState(false),
    [downloading, setDownloading] = useState(false),
    [downloaded, setDownloaded] = useState(false),
    [sharing, setSharing] = useState(false),
    [shareFeedback, setShareFeedback] = useState("");
  const canvas = useRef<HTMLCanvasElement>(null),
    pointer = useRef(new Map<number, { x: number; y: number }>()),
    gesture = useRef<{ distance: number; zoom: number } | null>(null),
    uploadSequence = useRef(0);
  const event = choices.find((e) => e.id === id) || choices[0],
    frameUrl = (format === "story" ? event?.storyUrl : event?.feedUrl) || "",
    frame = useArtImage(frameUrl),
    logo = useArtImage("/alpha-set.png"),
    size = artworkSize(format);
  const source = useMemo(
    () => ({}),
    [event, format, adjust, photo, frame.image, frameUrl, logo.image, loading],
  );
  const [prepared, setPrepared] = useState<{ source: object; file: File } | null>(null),
    [exportFailure, setExportFailure] = useState<{ source: object; message: string } | null>(null);
  const exportFile =
    photo && !loading && (!frameUrl || frame.image) && prepared?.source === source
      ? prepared.file
      : null;
  const exportError = exportFailure?.source === source ? exportFailure.message : "";
  const busy = loading || downloading || sharing;
  useEffect(() => () => photo?.close(), [photo]);
  useEffect(
    () => () => {
      uploadSequence.current++;
    },
    [],
  );
  useEffect(() => {
    const target = canvas.current,
      context = target?.getContext("2d");
    if (!target || !context || !event) return;
    context.fillStyle = "#1c1510";
    context.fillRect(0, 0, size.width, size.height);
    if (photo) {
      const p = photoPlacement(photo, format, adjust);
      context.save();
      context.translate(p.x, p.y);
      context.rotate(p.rotation);
      context.drawImage(photo, -p.width / 2, -p.height / 2, p.width, p.height);
      context.restore();
    } else {
      context.fillStyle = "#2e2117";
      context.fillRect(0, 0, size.width, size.height);
      context.fillStyle = "#e6d5c3";
      context.textAlign = "center";
      context.font = "500 32px system-ui";
      context.fillText("Sua foto entra aqui", 540, size.height * 0.5);
    }
    if (frameUrl) {
      if (frame.image) context.drawImage(frame.image, 0, 0, size.width, size.height);
      return;
    }
    const gradient = context.createLinearGradient(0, 0, 0, size.height);
    gradient.addColorStop(0, "#1c1510f5");
    gradient.addColorStop(0.28, "#1c151000");
    gradient.addColorStop(0.64, "#1c151000");
    gradient.addColorStop(1, "#15110e");
    context.fillStyle = gradient;
    context.fillRect(0, 0, size.width, size.height);
    context.fillStyle = "#ff7928";
    context.fillRect(0, 0, 18, size.height);
    context.textAlign = "left";
    context.fillStyle = "#ff9952";
    context.font = "700 25px system-ui";
    context.fillText("MEU PRÓXIMO DESAFIO", 70, 85);
    context.fillStyle = "#fff";
    context.font = "800 100px system-ui";
    context.fillText("EU VOU!", 65, 205);
    context.fillStyle = "#ff9952";
    context.font = "700 25px system-ui";
    context.fillText(
      dateLabel(event.eventDate) + "  •  " + event.modality,
      70,
      size.height - 230,
      940,
    );
    context.fillStyle = "#fff";
    context.font = "800 49px system-ui";
    const words = event.title.split(/\s+/),
      lines: string[] = [];
    let line = "";
    for (const word of words) {
      const next = line ? line + " " + word : word;
      if (context.measureText(next).width > 940 && line) {
        lines.push(line);
        line = word;
      } else line = next;
    }
    if (line) lines.push(line);
    lines
      .slice(0, 2)
      .forEach((text, index) => context.fillText(text, 70, size.height - 158 + index * 58, 940));
    context.fillStyle = "#fff7ee";
    context.fillRect(0, size.height - 57, size.width, 57);
    if (logo.image) context.drawImage(logo.image, 70, size.height - 51, 100, 40);
    context.fillStyle = "#232f25";
    context.font = "600 20px system-ui";
    context.fillText("FOTOGRAFIA E FILMES ESPORTIVOS", 195, size.height - 22);
  }, [event, format, adjust, photo, frame.image, frameUrl, logo.image, size.width, size.height]);
  useEffect(() => {
    setShareFeedback("");
    if (!photo || loading || !event || (frameUrl && !frame.image)) return;
    let active = true;
    // Prepara o arquivo após o desenho. Assim o toque em compartilhar mantém a
    // ativação exigida pelo navegador e o PNG não é refeito a cada movimento.
    const timer = setTimeout(() => {
      const target = canvas.current;
      if (!target) return;
      void createArtworkFile(target, {
        hasPhoto: Boolean(photo),
        frameReady: !frameUrl || Boolean(frame.image),
        filename: artworkFilename(event.title, format),
      })
        .then((file) => {
          if (active) setPrepared({ source, file });
        })
        .catch((error) => {
          if (active)
            setExportFailure({
              source,
              message: error instanceof Error ? error.message : "Não foi possível preparar a arte.",
            });
        });
    }, 160);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [source]);
  function resetPhoto() {
    pointer.current.clear();
    gesture.current = null;
    setAdjust(initialAdjustment);
  }
  function selectEvent(id: string) {
    setId(id);
    setDownloaded(false);
    resetPhoto();
  }
  async function choosePhoto(file?: File) {
    if (!file) return;
    const sequence = ++uploadSequence.current;
    setError("");
    const message = artworkFileError(file);
    if (message) {
      setError(message);
      return;
    }
    setLoading(true);
    try {
      const image = await createImageBitmap(file, { imageOrientation: "from-image" });
      if (image.width * image.height > 50_000_000) {
        image.close();
        throw new Error("Escolha uma foto com até 50 megapixels.");
      }
      if (sequence !== uploadSequence.current) {
        image.close();
        return;
      }
      setPhoto(image);
      setDownloaded(false);
      resetPhoto();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Não foi possível abrir a foto.");
    } finally {
      if (sequence === uploadSequence.current) setLoading(false);
    }
  }
  function pointerDown(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!photo) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    pointer.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const points = [...pointer.current.values()];
    if (points.length === 2)
      gesture.current = {
        distance: Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y),
        zoom: adjust.zoom,
      };
  }
  function pointerMove(e: React.PointerEvent<HTMLCanvasElement>) {
    const old = pointer.current.get(e.pointerId);
    if (!old || !photo) return;
    pointer.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const points = [...pointer.current.values()];
    if (points.length === 2 && gesture.current) {
      const distance = Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y);
      if (gesture.current.distance > 0)
        setAdjust((v) => ({
          ...v,
          zoom: Math.min(
            4,
            Math.max(0.5, (gesture.current!.zoom * distance) / gesture.current!.distance),
          ),
        }));
    } else if (points.length === 1) {
      const rect = e.currentTarget.getBoundingClientRect();
      setAdjust((v) => ({
        ...v,
        x: Math.max(-1, Math.min(1, v.x + (e.clientX - old.x) / rect.width)),
        y: Math.max(-1, Math.min(1, v.y + (e.clientY - old.y) / rect.height)),
      }));
    }
  }
  function pointerUp(e: React.PointerEvent<HTMLCanvasElement>) {
    pointer.current.delete(e.pointerId);
    gesture.current = null;
  }
  function download() {
    if (!exportFile || !photo || busy) return;
    setDownloading(true);
    setDownloaded(false);
    setError("");
    try {
      const url = URL.createObjectURL(exportFile),
        link = document.createElement("a");
      link.href = url;
      link.download = exportFile.name;
      link.click();
      setDownloaded(true);
      setTimeout(() => URL.revokeObjectURL(url), 30000);
    } catch (error) {
      setError(error instanceof Error ? error.message : "Não foi possível baixar a arte.");
    } finally {
      setDownloading(false);
    }
  }
  async function sendArtwork() {
    if (!photo || !exportFile || busy) return;
    setSharing(true);
    setShareFeedback("");
    setError("");
    try {
      const result = await shareArtworkFile(exportFile, Boolean(photo), navigator);
      if (result === "unavailable")
        setShareFeedback(
          "Este navegador não permite enviar arquivos. Baixe a arte e anexe a imagem no WhatsApp.",
        );
    } catch {
      setError(
        "Não foi possível abrir o compartilhamento. Tente novamente ou baixe a arte para anexar no WhatsApp.",
      );
    } finally {
      setSharing(false);
    }
  }

  return (
    <section className="sport-artwork sport-orbit-section" id="sport-artwork">
      <SportsOrbits side="left" follow />
      <Link className="race-back" href={homeUrl}>
        <ArrowLeft size={17} />
        Voltar ao Esporte
      </Link>
      <div className="sport-artwork-intro" data-reveal>
        <span className="sport-section-label">SEU PRÓXIMO DESAFIO TEM SUA CARA</span>
        <h1>
          <SportsWords text="Eu" />{" "}
          <em>
            <SportsWords text="vou." offset={1} />
          </em>
        </h1>
        <p>Escolha o evento, coloque sua foto e prepare sua arte para compartilhar.</p>
      </div>
      {event ? (
        <div className="sport-artwork-layout">
          <div className="sport-artwork-preview" data-reveal>
            <div className="sport-artwork-formats" aria-label="Formato da arte">
              <button
                aria-pressed={format === "story"}
                onClick={() => {
                  setFormat("story");
                  resetPhoto();
                }}
              >
                Stories · 9:16
              </button>
              <button
                aria-pressed={format === "feed"}
                onClick={() => {
                  setFormat("feed");
                  resetPhoto();
                }}
              >
                Feed · 4:5
              </button>
            </div>
            <p className="sport-artwork-touch-hint" aria-live="polite">
              {photo
                ? "Arraste a foto para ajustar. Use dois dedos para ampliar."
                : "Escolha sua foto para montar a arte."}
            </p>
            <canvas
              ref={canvas}
              width={size.width}
              height={size.height}
              aria-label={`Prévia da arte de ${event.title}`}
              tabIndex={photo ? 0 : -1}
              style={{
                touchAction: photo ? "none" : "pan-y",
                WebkitTouchCallout: photo ? "default" : "none",
              }}
              onContextMenu={(event) => {
                if (!photo) event.preventDefault();
              }}
              onPointerDown={pointerDown}
              onPointerMove={pointerMove}
              onPointerUp={pointerUp}
              onPointerCancel={pointerUp}
              onLostPointerCapture={pointerUp}
              onKeyDown={(e) => {
                const directions: Record<string, [number, number]> = {
                  ArrowLeft: [-0.01, 0],
                  ArrowRight: [0.01, 0],
                  ArrowUp: [0, -0.01],
                  ArrowDown: [0, 0.01],
                };
                const delta = directions[e.key];
                if (delta && photo) {
                  e.preventDefault();
                  setAdjust((v) => ({
                    ...v,
                    x: Math.max(-1, Math.min(1, v.x + delta[0])),
                    y: Math.max(-1, Math.min(1, v.y + delta[1])),
                  }));
                }
              }}
            />
            <p>
              <Move size={15} />
              Arraste a foto para posicionar. No celular, use dois dedos para ampliar.
            </p>
          </div>
          <div className="sport-artwork-tools" data-reveal>
            <ArtworkEventPicker events={choices} selected={event} onSelect={selectEvent} />
            <label className="sport-artwork-event-desktop">
              Evento
              <select value={event.id} onChange={(e) => selectEvent(e.target.value)}>
                {choices.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.title} · {dateLabel(e.eventDate)}
                  </option>
                ))}
              </select>
            </label>
            <label className="sport-photo-picker">
              <ImagePlus size={27} />
              <strong>
                <span className="sport-artwork-desktop-label">
                  {loading
                    ? "Preparando sua foto..."
                    : photo
                      ? "Trocar foto"
                      : "Escolher minha foto"}
                </span>
                <span className="sport-artwork-mobile-label">
                  {loading ? "Abrindo…" : photo ? "Trocar foto" : "Minha foto"}
                </span>
              </strong>
              <span>JPG, PNG ou WebP · até 15 MB</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                disabled={loading}
                aria-label={photo ? "Trocar foto" : "Escolher minha foto"}
                onChange={(e) => {
                  void choosePhoto(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
            </label>
            {(
              [
                {
                  field: "zoom",
                  label: "Zoom",
                  min: 0.5,
                  max: 4,
                  step: 0.01,
                  value: `${Math.round(adjust.zoom * 100)}%`,
                },
                {
                  field: "rotation",
                  label: "Rotação",
                  min: -180,
                  max: 180,
                  step: 1,
                  value: `${adjust.rotation}°`,
                },
                { field: "x", label: "Posição horizontal", min: -1, max: 1, step: 0.01, value: "" },
                { field: "y", label: "Posição vertical", min: -1, max: 1, step: 0.01, value: "" },
              ] as const
            ).map((control) => (
              <label className="sport-artwork-range" key={control.field}>
                <span>
                  {control.label}
                  <output>{control.value}</output>
                </span>
                <input
                  type="range"
                  aria-label={control.label}
                  min={control.min}
                  max={control.max}
                  step={control.step}
                  disabled={!photo}
                  value={adjust[control.field]}
                  onChange={(e) =>
                    setAdjust((v) => ({ ...v, [control.field]: Number(e.target.value) }))
                  }
                />
              </label>
            ))}
            <button className="sport-artwork-reset" disabled={!photo} onClick={resetPhoto}>
              <RotateCcw size={16} />
              <span className="sport-artwork-desktop-label">Centralizar e redefinir</span>
              <span className="sport-artwork-mobile-label">Redefinir</span>
            </button>
            {frameUrl && !frame.image && !frame.error && (
              <p role="status" className="sport-artwork-feedback">
                Carregando moldura {format === "story" ? "Stories" : "Feed"}…
              </p>
            )}
            {frame.error && (
              <p role="alert" className="sport-artwork-error">
                A moldura deste formato não carregou. Tente o outro formato ou recarregue a página.
              </p>
            )}
            {error && (
              <p role="alert" className="sport-artwork-error">
                {error}
              </p>
            )}
            <button
              className="sport-artwork-download"
              disabled={!exportFile || busy}
              onClick={() => void download()}
            >
              <Download size={18} />
              <span className="sport-artwork-desktop-label">
                {downloading ? "Gerando PNG..." : "Baixar minha arte"}
              </span>
              <span className="sport-artwork-mobile-label">
                {downloading ? "Gerando…" : "Baixar"}
              </span>
            </button>
            <button
              type="button"
              className="sport-artwork-share"
              disabled={!exportFile || busy}
              onClick={() => void sendArtwork()}
            >
              <Share2 size={18} />
              {sharing ? "Abrindo compartilhamento…" : "Enviar arte pelo WhatsApp"}
            </button>
            {!photo && (
              <p className="sport-artwork-export-note">
                Coloque sua foto para liberar o download e o envio da arte.
              </p>
            )}
            {photo && !exportFile && !loading && !exportError && (!frameUrl || frame.image) && (
              <p role="status" className="sport-artwork-feedback">
                Preparando a arte…
              </p>
            )}
            {exportError && (
              <p role="alert" className="sport-artwork-error">
                {exportError}
              </p>
            )}
            {shareFeedback && (
              <p role="status" className="sport-artwork-feedback">
                {shareFeedback}
              </p>
            )}
            {exportFile && !shareFeedback && (
              <p className="sport-artwork-export-note">
                No menu de compartilhamento, escolha o WhatsApp para enviar a imagem.
              </p>
            )}
            {downloaded && (
              <p role="status" className="sport-artwork-feedback">
                PNG gerado. Confira os downloads do seu navegador.
              </p>
            )}
            <small>
              Sua foto e a montagem ficam no seu dispositivo. A Alpha não recebe uma cópia da sua
              arte.
            </small>
          </div>
        </div>
      ) : (
        <div className="race-empty" data-reveal>
          <ImagePlus size={35} />
          <h2>Novas artes em breve.</h2>
          <p>Os eventos com Arte Eu Vou disponível vão aparecer aqui.</p>
        </div>
      )}
    </section>
  );
}
