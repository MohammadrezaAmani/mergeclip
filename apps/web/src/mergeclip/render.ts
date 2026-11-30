import {renderRichSubtitles} from './subtitle-render.ts';
import {subtitleTitle,activeCues} from './subtitles.ts';
import type {Project} from './project.ts';
import {layoutTitle} from './title-layout.ts';
import {effectAmount} from './effect-model.ts';
import {EffectWorkspace} from './effect-render.ts';
import { clamp, duration, position, type Clip, type TextLayer } from './project.ts';
type Context = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
export function geometry(clip:Clip,iw:number,ih:number,w:number,h:number){
 const c=clip.crop,angle=clip.rotation*Math.PI/180,sw=iw*c.w,sh=ih*c.h;
 const cos=Math.cos(angle),sin=Math.sin(angle),scale=Math.min(w/(Math.abs(cos)*sw+Math.abs(sin)*sh),h/(Math.abs(sin)*sw+Math.abs(cos)*sh))*(clip.transform?.scale??1);
 return {c,angle,cos,sin,sw,sh,dw:sw*scale,dh:sh*scale,cx:w*(.5+(clip.transform?.x??0)),cy:h*(.5+(clip.transform?.y??0))};
}
export function sourceToViewer(clip:Clip,iw:number,ih:number,w:number,h:number,p:{x:number;y:number}){const g=geometry(clip,iw,ih,w,h),x=((p.x-g.c.x)/g.c.w-.5)*g.dw*(clip.flip?-1:1),y=((p.y-g.c.y)/g.c.h-.5)*g.dh;return {x:(g.cx+x*g.cos-y*g.sin)/w,y:(g.cy+x*g.sin+y*g.cos)/h};}
export function viewerToSource(clip:Clip,iw:number,ih:number,w:number,h:number,p:{x:number;y:number}){const g=geometry(clip,iw,ih,w,h),x=p.x*w-g.cx,y=p.y*h-g.cy;return {x:g.c.x+((x*g.cos+y*g.sin)/g.dw*(clip.flip?-1:1)+.5)*g.c.w,y:g.c.y+((-x*g.sin+y*g.cos)/g.dh+.5)*g.c.h};}
// Tracked and legacy titles use source coordinates. New freely positioned titles use the output frame.
export function titleToViewer(clip:Clip,iw:number,ih:number,w:number,h:number,t:TextLayer,p:{x:number;y:number}){return t.space==='frame'?p:sourceToViewer(clip,iw,ih,w,h,p);}
export function viewerToTitle(clip:Clip,iw:number,ih:number,w:number,h:number,t:TextLayer,p:{x:number;y:number}){if(t.space==='frame')return {x:clamp(p.x,0,1),y:clamp(p.y,0,1)};const s=viewerToSource(clip,iw,ih,w,h,p);return {x:clamp(s.x,clip.crop.x,clip.crop.x+clip.crop.w),y:clamp(s.y,clip.crop.y,clip.crop.y+clip.crop.h)};}
export function titleInCrop(clip:Clip,t:TextLayer,p:{x:number;y:number}){return t.space==='frame'||(p.x>=clip.crop.x&&p.x<=clip.crop.x+clip.crop.w&&p.y>=clip.crop.y&&p.y<=clip.crop.y+clip.crop.h);}
export function changeTitleSpace(clip:Clip,iw:number,ih:number,w:number,h:number,t:TextLayer,space:'frame'|'source'):Partial<TextLayer>{if((t.space??'source')===space||t.trackMode==='ai'&&t.track.length)return {};const convert=(p:{x:number;y:number})=>space==='frame'?titleToViewer(clip,iw,ih,w,h,t,p):viewerToTitle(clip,iw,ih,w,h,{...t,space:'source'},p);const bounded=(p:{x:number;y:number})=>{const q=convert(p);return {x:clamp(q.x,0,1),y:clamp(q.y,0,1)};};return {...bounded(t),space,track:t.track.map(k=>({time:k.time,...bounded(k)}))};}
const surfaces=new WeakMap<Context,{canvas:OffscreenCanvas|HTMLCanvasElement;ctx:Context;work:EffectWorkspace}>();
function surface(target:Context){let s=surfaces.get(target);if(!s){const canvas=typeof OffscreenCanvas!=='undefined'?new OffscreenCanvas(1,1):document.createElement('canvas');const ctx=canvas.getContext('2d',{willReadFrequently:true}) as Context|null;if(!ctx)throw Error('Effect canvas unavailable');s={canvas,ctx,work:new EffectWorkspace()};surfaces.set(target,s);}if(s.canvas.width!==target.canvas.width||s.canvas.height!==target.canvas.height){s.canvas.width=target.canvas.width;s.canvas.height=target.canvas.height;}return s;}
export function renderBaseFrame(ctx: Context, image: CanvasImageSource, iw: number, ih: number, clip: Clip, source: number) {
  const {width:w,height:h}=ctx.canvas; const {c,angle,sw,sh,dw,dh,cx,cy}=geometry(clip,iw,ih,w,h);
  const effects=clip.effects?.filter(e=>e.enabled&&effectAmount(e,source)>0&&(e.kind!=='lut'||e.cube))??[],s=effects.length?surface(ctx):undefined,d=s?.ctx??ctx;
  ctx.save();ctx.fillStyle='#000';ctx.fillRect(0,0,w,h);ctx.restore();if(s)d.clearRect(0,0,w,h);
  d.save();d.translate(cx,cy);d.rotate(angle);if(clip.flip)d.scale(-1,1);
  const filter=`brightness(${clip.brightness}%) contrast(${clip.contrast}%) saturate(${clip.saturation}%) hue-rotate(${clip.hue}deg) grayscale(${clip.grayscale}%)`;
  if(typeof d.filter === 'string')d.filter=filter;
  else if(clip.brightness!==100||clip.contrast!==100||clip.saturation!==100||clip.hue!==0||clip.grayscale!==0){d.restore();throw Error('Canvas color filters are unavailable in this browser');}
  const elapsed=(source-clip.start)/clip.speed;
  const alpha=clip.fade?Math.max(0,Math.min(1,elapsed/clip.fade,(duration(clip)-elapsed)/clip.fade)):1;
  d.globalAlpha=s?1:alpha;d.drawImage(image,iw*c.x,ih*c.y,sw,sh,-dw/2,-dh/2,dw,dh);d.restore();
  if(s){const pixels=d.getImageData(0,0,w,h);s.work.apply(pixels.data,w,h,effects,source);d.putImageData(pixels,0,0);ctx.save();ctx.globalAlpha=alpha;ctx.drawImage(s.canvas,0,0);ctx.restore();}
 }
export function renderTitles(ctx:Context,iw:number,ih:number,clip:Clip,source:number,designWidth=ctx.canvas.width,designHeight=ctx.canvas.height){
  // Lay out at output resolution so adaptive preview cannot change line breaks.
  const w=designWidth,h=designHeight;
  const scaled=w!==ctx.canvas.width||h!==ctx.canvas.height;
  if(scaled){ctx.save();ctx.scale(ctx.canvas.width/w,ctx.canvas.height/h);}
  for(const text of clip.texts){const p=position(text,source);if(!p||!text.text.trim())continue;
    if(!titleInCrop(clip,text,p))continue;
    const point=titleToViewer(clip,iw,ih,w,h,text,p),px=point.x*w,py=point.y*h;
    ctx.save();const l=layoutTitle(ctx,text,w,h),s=l.style;ctx.translate(px,py);ctx.rotate(s.rotation*Math.PI/180);ctx.globalAlpha=s.opacity;ctx.direction=l.direction;ctx.textAlign=s.align;ctx.textBaseline='bottom';ctx.lineJoin='round';
    const left=-l.width/2,top=-l.height;
    if(text.background){ctx.fillStyle=s.backgroundColor;ctx.fillRect(left,top,l.width,l.height);}
    if(s.shadow){ctx.shadowColor=s.shadowColor;ctx.shadowBlur=s.shadowBlur*h;ctx.shadowOffsetX=s.shadowOffset*h;ctx.shadowOffsetY=s.shadowOffset*h;}
    const tx=s.align==='left'?left+l.pad:s.align==='right'?-left-l.pad:0;
    l.lines.forEach((line,i)=>{const ly=top+l.pad+(i+1)*l.lineHeight;if(s.outlineWidth>0){ctx.strokeStyle=s.outlineColor;ctx.lineWidth=Math.max(.5,s.outlineWidth*h);ctx.strokeText(line,tx,ly);}ctx.fillStyle=text.color;ctx.fillText(line,tx,ly);});ctx.restore();
  }
  if(scaled)ctx.restore();
}

export function renderFrame(ctx:Context,image:CanvasImageSource,iw:number,ih:number,clip:Clip,source:number){renderBaseFrame(ctx,image,iw,ih,clip,source);renderTitles(ctx,iw,ih,clip,source);}
// Only title changes may reuse a paused base frame. Source time and dimensions are checked by the caller.
export function sameVideoAppearance(a:Clip,b:Clip){return a.id===b.id&&a.asset===b.asset&&a.start===b.start&&a.end===b.end&&a.speed===b.speed&&a.crop===b.crop&&a.transform===b.transform&&a.rotation===b.rotation&&a.flip===b.flip&&a.brightness===b.brightness&&a.contrast===b.contrast&&a.saturation===b.saturation&&a.hue===b.hue&&a.grayscale===b.grayscale&&a.fade===b.fade&&a.effects===b.effects;}

export function renderSubtitles(ctx:Context,p:Project,c:Clip,t:number){if(activeCues(p.subtitles,t).some(v=>v.runs?.length||v.appearance)){renderRichSubtitles(ctx,p,t);return;}const title=subtitleTitle(p,t);if(title)renderTitles(ctx,p.width,p.height,{...c,texts:[title]},0,p.width,p.height);}
