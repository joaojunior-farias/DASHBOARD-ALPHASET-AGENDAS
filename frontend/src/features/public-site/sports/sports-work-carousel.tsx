"use client";
import { Camera, ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { SiteVisualItem } from "@/features/public-site/shared/company-model";
import { isWorkVideo } from "@/features/public-site/sports/sports-media-model";

export function WorkCarousel({
  items,
  reducedMotion,
  illustrative,
}: {
  items: SiteVisualItem[];
  reducedMotion: boolean;
  illustrative: boolean;
}) {
  const [index, setIndex] = useState(0),
    [paused, setPaused] = useState(false),
    [hover, setHover] = useState(false);
  const [visible, setVisible] = useState(false),
    [failed, setFailed] = useState(false),
    [videoPlaying, setVideoPlaying] = useState(false);
  const region = useRef<HTMLDivElement>(null),
    videos = useRef<HTMLVideoElement>(null);
  const slides = items.length
    ? items.slice(0, 15)
    : [
        {
          title: "Nosso olhar no esporte",
          description: "",
          imageUrl: "/capa-corrida.jpg",
          url: "",
        },
      ];
  const currentIndex = index % slides.length,
    item = slides[currentIndex],
    video = isWorkVideo(item.imageUrl);
  useEffect(() => {
    setFailed(false);
    setVideoPlaying(false);
  }, [item.imageUrl, currentIndex]);
  useEffect(() => {
    const el = region.current;
    if (!el) return;
    if (typeof IntersectionObserver === "undefined") {
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), {
      threshold: 0.2,
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    const element = videos.current;
    if (!element || !video) return;
    if (!visible || paused) element.pause();
    else if (!reducedMotion)
      void element.play().catch(() => {
        /* Native controls remain available if autoplay is blocked. */
      });
  }, [visible, paused, reducedMotion, video, item.imageUrl, currentIndex]);
  useEffect(() => {
    if (reducedMotion) videos.current?.pause();
  }, [reducedMotion]);
  useEffect(() => {
    if (slides.length < 2 || paused || hover || !visible || reducedMotion || video) return;
    const timer = setInterval(() => setIndex((value) => (value + 1) % slides.length), 5200);
    return () => clearInterval(timer);
  }, [slides.length, paused, hover, visible, reducedMotion, video, currentIndex]);
  function move(delta: number) {
    setIndex((value) => (value + delta + slides.length) % slides.length);
  }
  function togglePlayback() {
    if (!video) {
      setPaused((value) => !value);
      return;
    }
    const element = videos.current;
    if (!element) return;
    if (!element.paused) {
      setPaused(true);
      element.pause();
    } else {
      setPaused(false);
      void element.play().catch(() => {});
    }
  }
  const playing = video ? videoPlaying : !paused && !reducedMotion;
  return (
    <div
      ref={region}
      className="sport-work-carousel"
      data-reveal
      aria-label="Carrossel de trabalhos da Alpha Set"
      aria-roledescription="carrossel"
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      onFocusCapture={() => setHover(true)}
      onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setHover(false);
      }}
    >
      <div className="sport-work-frame" key={item.imageUrl + currentIndex}>
        {failed ? (
          <div className="sport-work-media-fallback">
            <Camera size={36} />
            <span>ALPHA SET • NOSSO OLHAR</span>
          </div>
        ) : video ? (
          <video
            ref={videos}
            src={item.imageUrl}
            controls
            muted
            playsInline
            preload="metadata"
            aria-label={item.title}
            onPlay={() => setVideoPlaying(true)}
            onPause={() => setVideoPlaying(false)}
            onError={() => setFailed(true)}
            onEnded={() => {
              setVideoPlaying(false);
              if (slides.length > 1 && !paused && !reducedMotion) move(1);
            }}
          />
        ) : (
          <img
            src={item.imageUrl}
            alt={item.title}
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => setFailed(true)}
          />
        )}
        <span className="sport-work-frame-label">
          {illustrative ? "Prévia de imagens" : video ? "EM MOVIMENTO" : "PELAS NOSSAS LENTES"}
        </span>
      </div>
      <div className="sport-work-carousel-footer">
        <div>
          <p>{item.title}</p>
          <span aria-live="off">
            {String(currentIndex + 1).padStart(2, "0")} / {String(slides.length).padStart(2, "0")}
          </span>
        </div>
        <div className="sport-work-carousel-controls">
          <button type="button" onClick={() => move(-1)} aria-label="Trabalho anterior">
            <ChevronLeft size={20} />
          </button>
          <button
            type="button"
            onClick={togglePlayback}
            disabled={reducedMotion && !video}
            aria-label={
              playing ? "Pausar carrossel de trabalhos" : "Reproduzir carrossel de trabalhos"
            }
          >
            {playing ? <Pause size={15} /> : <Play size={15} />}
          </button>
          <button type="button" onClick={() => move(1)} aria-label="Próximo trabalho">
            <ChevronRight size={20} />
          </button>
        </div>
      </div>
    </div>
  );
}
