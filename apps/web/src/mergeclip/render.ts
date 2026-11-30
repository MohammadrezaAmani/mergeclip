import {textFont} from './fonts.ts';
import {effectAmount} from './effect-model.ts';
import {EffectWorkspace} from './effect-render.ts';
import { duration, position, type Clip } from './project.ts';
type Context = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
export function geometry(clip:Clip,iw:number,ih:number,w:number,h:number){
 const c=clip.crop,angle=clip.rotation*Math.PI/180,sw=iw*c.w,sh=ih*c.h;
 const cos=Math.cos(angle),sin=Math.sin(angle),scale=Math.min(w/(Math.abs(cos)*sw+Math.abs(sin)*sh),h/(Math.abs(sin)*sw+Math.abs(cos)*sh))*(clip.transform?.scale??1);
 return {c,angle,cos,sin,sw,sh,dw:sw*scale,dh:sh*scale,cx:w*(.5+(clip.transform?.x??0)),cy:h*(.5+(clip.transform?.y??0))};
}
export function sourceToViewer(clip:Clip,iw:number,ih:number,w:number,h:number,p:{x:number;y:number}){const g=geometry(clip,iw,ih,w,h),x=((p.x-g.c.x)/g.c.w-.5)*g.dw*(clip.flip?-1:1),y=((p.y-g.c.y)/g.c.h-.5)*g.dh;return {x:(g.cx+x*g.cos-y*g.sin)/w,y:(g.cy+x*g.sin+y*g.cos)/h};}
export function viewerToSource(clip:Clip,iw:number,ih:number,w:number,h:number,p:{x:number;y:number}){const g=geometry(clip,iw,ih,w,h),x=p.x*w-g.cx,y=p.y*h-g.cy;return {x:g.c.x+((x*g.cos+y*g.sin)/g.dw*(clip.flip?-1:1)+.5)*g.c.w,y:g.c.y+((-x*g.sin+y*g.cos)/g.dh+.5)*g.c.h};}
const surfaces=new WeakMap<Context,{canvas:OffscreenCanvas|HTMLCanvasElement;ctx:Context;work:EffectWorkspace}>();
function surface(target:Context){let s=surfaces.get(target);if(!s){const canvas=typeof OffscreenCanvas!=='undefined'?new OffscreenCanvas(1,1):document.createElement('canvas');const ctx=canvas.getContext('2d',{willReadFrequently:true}) as Context|null;if(!ctx)throw Error('Effect canvas unavailable');s={canvas,ctx,work:new EffectWorkspace()};surfaces.set(target,s);}if(s.canvas.width!==target.canvas.width||s.canvas.height!==target.canvas.height){s.canvas.width=target.canvas.width;s.canvas.height=target.canvas.height;}return s;}
export function renderFrame(ctx: Context, image: CanvasImageSource, iw: number, ih: number, clip: Clip, source: number) {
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
  for(const text of clip.texts){const p=position(text,source);if(!p||!text.text.trim())continue;
    const x=(p.x-c.x)/c.w,y=(p.y-c.y)/c.h;if(x<0||x>1||y<0||y>1)continue;
    const point=sourceToViewer(clip,iw,ih,w,h,p),px=point.x*w,py=point.y*h;
    ctx.save();ctx.font=textFont(text,Math.max(1,text.size*h));ctx.textAlign='center';ctx.direction=/[\u0590-\u08ff]/.test(text.text)?'rtl':'ltr';ctx.textBaseline='bottom';ctx.lineJoin='round';
    const lines=text.text.split('\n'); const lineHeight=text.size*h*1.25;
    lines.forEach((line,i)=>{const ly=py-(lines.length-1-i)*lineHeight;const tw=Math.min(w*.94,ctx.measureText(line).width);if(text.background){ctx.fillStyle='rgba(0,0,0,.75)';ctx.fillRect(px-tw/2-6,ly-lineHeight,tw+12,lineHeight+4);}ctx.strokeStyle='rgba(0,0,0,.65)';ctx.lineWidth=Math.max(1,h/500);ctx.strokeText(line,px,ly,w*.94);ctx.fillStyle=text.color;ctx.fillText(line,px,ly,w*.94);});ctx.restore();
  }
}
