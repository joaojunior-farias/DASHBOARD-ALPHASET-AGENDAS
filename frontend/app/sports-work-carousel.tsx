"use client";
import { Camera, ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { SiteVisualItem } from "./company-model";
import { isWorkVideo } from "./sports-media-model";

export function WorkCarousel({ items, reducedMotion, illustrative }: {items:SiteVisualItem[];reducedMotion:boolean;illustrative:boolean}) {
  const [index,setIndex]=useState(0),[paused,setPaused]=useState(false),[hover,setHover]=useState(false),[visible,setVisible]=useState(false),[failed,setFailed]=useState(false);
  const region=useRef<HTMLDivElement>(null), videos=useRef<HTMLVideoElement>(null);
  const slides=items.length ? items.slice(0,15) : [{title:"Nosso olhar no esporte",description:"",imageUrl:"/capa-corrida.jpg",url:""}], item=slides[index%slides.length], video=isWorkVideo(item.imageUrl);
  useEffect(()=>{setFailed(false)},[item.imageUrl]);
  useEffect(()=>{const el=region.current;if(!el||typeof IntersectionObserver==="undefined")return;const observer=new IntersectionObserver(([entry])=>setVisible(entry.isIntersecting),{threshold:.2});observer.observe(el);return()=>observer.disconnect()},[]);
  useEffect(()=>{if(!visible)videos.current?.pause()},[visible]);
  useEffect(()=>{if(slides.length<2||paused||hover||!visible||reducedMotion||video)return;const timer=setInterval(()=>setIndex(value=>(value+1)%slides.length),5200);return()=>clearInterval(timer)},[slides.length,paused,hover,visible,reducedMotion,video,index]);
  function move(delta:number){setIndex(value=>(value+delta+slides.length)%slides.length)}
  return <div ref={region} className="sport-work-carousel" data-reveal aria-label="Carrossel de trabalhos da Alpha Set" aria-roledescription="carrossel" onMouseEnter={()=>setHover(true)} onMouseLeave={()=>setHover(false)} onFocusCapture={()=>setHover(true)} onBlurCapture={event=>{if(!event.currentTarget.contains(event.relatedTarget))setHover(false)}}>
    <div className="sport-work-frame" key={item.imageUrl+index}>{failed ? <div className="sport-work-media-fallback"><Camera size={36}/><span>ALPHA SET • NOSSO OLHAR</span></div> : video ? <video ref={videos} src={item.imageUrl} controls muted playsInline preload="metadata" aria-label={item.title} onError={()=>setFailed(true)} onEnded={()=>move(1)}/> : <img src={item.imageUrl} alt={item.title} loading="lazy" referrerPolicy="no-referrer" onError={()=>setFailed(true)}/>}<span className="sport-work-frame-label">{illustrative?"Prévia de imagens":video?"EM MOVIMENTO":"PELAS NOSSAS LENTES"}</span></div>
    <div className="sport-work-carousel-footer"><div><p>{item.title}</p><span aria-live="off">{String(index+1).padStart(2,"0")} / {String(slides.length).padStart(2,"0")}</span></div><div className="sport-work-carousel-controls"><button onClick={()=>move(-1)} aria-label="Trabalho anterior"><ChevronLeft size={20}/></button><button onClick={()=>setPaused(!paused)} disabled={reducedMotion||video} aria-label={paused||reducedMotion?"Reproduzir carrossel de trabalhos":"Pausar carrossel de trabalhos"}>{paused||reducedMotion?<Play size={15}/>:<Pause size={15}/>}</button><button onClick={()=>move(1)} aria-label="Próximo trabalho"><ChevronRight size={20}/></button></div></div>
  </div>;
}
