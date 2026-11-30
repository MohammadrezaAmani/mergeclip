import {normalizeEffect,type Effect} from './effect-model.ts';
export type Point = { time: number; x: number; y: number };
export type TextLayer = { id: string; text: string; x: number; y: number; size: number; color: string; background: boolean; start: number; end: number; track: Point[]; fontId?: string; fontWeight?: number; italic?: boolean; space?: 'frame' | 'source'; style?: Partial<import('./title-layout.ts').TitleStyle>; trackMode?: 'manual' | 'ai' };
export type Asset = { kind?: "video" | "audio" | "image" | "animated"; frameDurations?: number[]; id: string; file: File; duration: number; width: number; height: number; origin: number; audio: boolean };
export type Clip = { id: string; trackRoot?: string; effects?: Effect[]; asset: string; start: number; end: number; speed: number; volume: number; crop: { x: number; y: number; w: number; h: number }; rotation: number; flip: boolean; transform?: {x:number;y:number;scale:number}; brightness: number; contrast: number; saturation: number; hue: number; grayscale: number; fade: number; texts: TextLayer[] };
export type Project = { annotations?: import("./annotations.ts").Annotation[]; preservePitch?: boolean; motionInterpolation?: boolean; subtitles?: import("./subtitles.ts").SubtitleTrack; encoding?: import("./encoding.ts").EncodeSettings; fonts?: import("./fonts.ts").ProjectFont[]; clips: Clip[]; layers?: import("./layers.ts").Layer[]; width: number; height: number; fps: number; format: 'mp4' | 'webm'; quality: number; };
export const initialProject: Project = { clips: [], width: 1280, height: 720, fps: 30, format: 'mp4', quality: 6 };
export const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, Number.isFinite(n) ? n : min));
export const duration = (c: Clip) => (c.end - c.start) / c.speed;
export const total = (p: Project) => p.clips.reduce((n,c) => n + duration(c), 0);
export const createClip = (a: Asset): Clip => ({ id: crypto.randomUUID(), asset: a.id, start: 0, end: a.duration, speed: 1, volume: 1, crop: {x:0,y:0,w:1,h:1}, rotation: 0, flip: false, brightness: 100, contrast: 100, saturation: 100, hue: 0, grayscale: 0, fade: 0, texts: [] });
export function updateClip(c: Clip, change: Partial<Clip>, a: Asset): Clip {
  const n = {...c,...change};
  const gap = Math.min(.04,a.duration);
  n.start = clamp(n.start,0,a.duration-gap);
  n.end = clamp(n.end,n.start+gap,a.duration);
  n.speed = clamp(n.speed,.25,4); n.volume = clamp(n.volume,0,2);
  n.crop = {...n.crop}; n.crop.x=clamp(n.crop.x,0,.95); n.crop.y=clamp(n.crop.y,0,.95);
  n.crop.w=clamp(n.crop.w,.05,1-n.crop.x); n.crop.h=clamp(n.crop.h,.05,1-n.crop.y);
  if(n.transform)n.transform={x:clamp(n.transform.x,-1,1),y:clamp(n.transform.y,-1,1),scale:clamp(n.transform.scale,.1,4)};
  n.brightness=clamp(n.brightness,0,200); n.contrast=clamp(n.contrast,0,200); n.saturation=clamp(n.saturation,0,250); n.hue=clamp(n.hue,-180,180); n.grayscale=clamp(n.grayscale,0,100); n.fade=clamp(n.fade,0,duration(n)/2);
  if(change.effects)n.effects=change.effects.map(e=>normalizeEffect(e));
  return n;
}
export function locate(p: Project, t: number) {
  let offset=0;
  for (let i=0;i<p.clips.length;i++) {
    const clip=p.clips[i]!; const length=duration(clip);
    if(t < offset+length || i===p.clips.length-1) return {clip, offset, source:clamp((t-offset)*clip.speed+clip.start,clip.start,clip.end)};
    offset+=length;
  }
  return undefined;
}
export function splitClip(c: Clip, source: number): [Clip,Clip] | undefined {
  if(source-c.start<.04 || c.end-source<.04) return;
  return [{...c,trackRoot:c.trackRoot??c.id,end:source,fade:Math.min(c.fade,(source-c.start)/c.speed/2)}, {...c,trackRoot:c.trackRoot??c.id,id:crypto.randomUUID(),start:source,fade:Math.min(c.fade,(c.end-source)/c.speed/2)}];
}
export function position(layer: TextLayer, time: number): {x:number;y:number} | undefined {
  if(time<layer.start || time>layer.end) return;
  const points=layer.track;
  if(!points.length) return {x:layer.x,y:layer.y};
  if(time<points[0]!.time) return layer.trackMode==='manual'?points[0]:undefined;
  if(time>points[points.length-1]!.time) return layer.trackMode==='manual'?points[points.length-1]:undefined;
  let lo=0,hi=points.length-1;
  while(lo<hi){const mid=Math.floor((lo+hi)/2);if(points[mid]!.time<time)lo=mid+1;else hi=mid;}
  const b=points[lo]!,a=points[Math.max(0,lo-1)]!;
  const f=b.time===a.time?0:(time-a.time)/(b.time-a.time);
  return {x:a.x+(b.x-a.x)*f,y:a.y+(b.y-a.y)*f};
}
export function matchBox(previous: {x:number;y:number;width:number;height:number}, candidates: {label:string;score:number;box:{x:number;y:number;width:number;height:number}}[], label:string) {
  let best: typeof candidates[number] | undefined, cost=Infinity;
  for(const d of candidates){if(d.label!==label || d.score<.3)continue; const b=d.box;
    const dx=(b.x+b.width/2)-(previous.x+previous.width/2),dy=(b.y+b.height/2)-(previous.y+previous.height/2);
    const distance=Math.hypot(dx,dy), scale=Math.max(previous.width,previous.height,.02);
    const ratio=Math.abs(Math.log(Math.max(.0001,b.width*b.height)/Math.max(.0001,previous.width*previous.height)));
    const value=distance/scale+ratio*.25;
    if(distance<=Math.max(.035,scale*.75) && ratio<1.4 && value<cost){best=d;cost=value;}
  }return best;
}
