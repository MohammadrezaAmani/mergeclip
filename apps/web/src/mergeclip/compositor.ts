import {VisualEffectSurface} from './effect-render';
import {effectAmount,movesPixels} from './effect-model';
import {Input,BlobSource,ALL_FORMATS,CanvasSink} from 'mediabunny';
import {activeLayers,assetKind,layerTime,keyAt,trackedRect,type Layer} from './layers';
import type {Asset,Clip,Project} from './project';
type Context=CanvasRenderingContext2D|OffscreenCanvasRenderingContext2D;
type Frame={image:CanvasImageSource;width:number;height:number};
type Reader={read:(time:number)=>Promise<Frame>;close:()=>void};
export class LayerRenderer {
 private readers=new Map<string,Promise<Reader>>();private closed=false;private maskCanvas?:OffscreenCanvas;private fxSurface=new VisualEffectSurface();
 async frame(a:Asset,time:number){return (await this.reader(a)).read(time);}
 private reader(a:Asset){let p=this.readers.get(a.id);if(!p){p=this.open(a);this.readers.set(a.id,p);}return p;}
 private async open(a:Asset):Promise<Reader>{
  if(assetKind(a)==='image'){const b=await createImageBitmap(a.file);return {read:async()=>({image:b,width:b.width,height:b.height}),close:()=>b.close()};}
  if(assetKind(a)==='animated'){
   const type=a.file.type||({gif:'image/gif',webp:'image/webp',png:'image/png',avif:'image/avif'} as Record<string,string>)[a.file.name.split('.').at(-1)?.toLowerCase()??'']||'';
   const d=new ImageDecoder({data:await a.file.arrayBuffer(),type});let image:VideoFrame|undefined,index=-1;const ends:number[]=[];let sum=0;for(const dt of a.frameDurations??[]){sum+=dt;ends.push(sum);}if(!ends.length){d.close();throw Error('Missing animation timing');}
   return {read:async time=>{let lo=0,hi=ends.length-1;while(lo<hi){const m=(lo+hi)>>1;if(ends[m]!<=time)lo=m+1;else hi=m;}if(lo!==index||!image){const result=await d.decode({frameIndex:lo});image?.close();image=result.image;index=lo;}return {image,width:image.displayWidth,height:image.displayHeight};},close:()=>{image?.close();d.close();}};
  }
  const input=new Input({source:new BlobSource(a.file),formats:ALL_FORMATS});try{const track=await input.getPrimaryVideoTrack();if(!track)throw Error('Overlay video unavailable');const sink=new CanvasSink(track,{poolSize:1});return {read:async time=>{const f=await sink.getCanvas(a.origin+Math.min(time,Math.max(0,a.duration-.001)));if(!f)throw Error('Overlay frame unavailable');return {image:f.canvas,width:f.canvas.width,height:f.canvas.height};},close:()=>input.dispose()};}catch(e){input.dispose();throw e;}
 }
 async draw(ctx:Context,p:Project,assets:Asset[],c:Clip,base:Asset,source:number,t:number){
  const w=ctx.canvas.width,h=ctx.canvas.height;const current=activeLayers(p,t).filter(l=>l.kind!=='audio');const used=new Set(current.map(l=>l.asset));
  if(current.some(l=>l.tracking?.privacy)&&c.effects?.some(e=>e.enabled&&effectAmount(e,source)>0&&movesPixels(e)))throw Error('Spatial effects can move a tracked face outside its privacy cover. Disable the spatial effects or remove the privacy attachment.');
  for(const [id,r] of this.readers)if(!used.has(id)){this.readers.delete(id);await r.then(v=>v.close()).catch(()=>{});}
  for(const item of current){let l=item;if(this.closed)return;const a=assets.find(a=>a.id===l.asset),clock=layerTime(p,l,t,a);if(!clock)continue;if(l.keyframes?.length&&!l.tracking)l={...l,...keyAt(l,clock.keyTime)};const rect=trackedRect(l,c,source,base.width,base.height,w,h);if(rect.lost){if(l.tracking?.privacy){ctx.save();ctx.fillStyle='#000';ctx.fillRect(0,0,w,h);ctx.restore();}continue;}
   const privacy=l.tracking?.privacy,alpha=privacy?1:l.opacity*clock.gain;
   const x=rect.x*w,y=rect.y*h,dw=rect.width*w,dh=rect.height*h;
   if(l.kind==='blur'||l.kind==='pixelate'){this.maskCanvas??=new OffscreenCanvas(1,1);mask(ctx,l,x,y,dw,dh,alpha,this.maskCanvas);continue;}
   let f:Frame|undefined;if(l.asset){if(!a)throw Error(`Missing overlay asset: ${l.name}`);f=await (await this.reader(a)).read(clock.source);if(this.closed)return;}
   ctx.save();ctx.globalAlpha=alpha;ctx.globalCompositeOperation=privacy?'source-over':l.blend;ctx.translate(x,y);ctx.rotate(privacy?0:l.rotation*Math.PI/180);
   // An opaque backing guarantees a transparent logo cannot expose the covered face.
   if(l.kind==='cover'||privacy){ctx.fillStyle=privacy?'#000000':l.color;ctx.fillRect(-dw/2,-dh/2,dw,dh);}
   if(f){const fw=Math.max(1,Math.min(f.width,Math.ceil(Math.min(w,dw)))),fh=Math.max(1,Math.min(f.height,Math.ceil(Math.min(h,dh)))),image=this.fxSurface.render(f.image,fw,fh,l.effects??[],clock.keyTime);ctx.drawImage(image,-dw/2,-dh/2,dw,dh);}ctx.restore();
  }
 }
 close(){this.closed=true;for(const p of this.readers.values())void p.then(r=>r.close()).catch(()=>{});this.readers.clear();}
}
function mask(ctx:Context,l:Layer,x:number,y:number,w:number,h:number,alpha:number,scratch:OffscreenCanvas){
 const left=Math.max(0,Math.floor(x-w/2)),top=Math.max(0,Math.floor(y-h/2)),right=Math.min(ctx.canvas.width,Math.ceil(x+w/2)),bottom=Math.min(ctx.canvas.height,Math.ceil(y+h/2));const dw=right-left,dh=bottom-top;if(dw<=0||dh<=0)return;
 const pixel=l.kind==='pixelate',sw=pixel?Math.max(1,Math.ceil(dw/24)):dw,sh=pixel?Math.max(1,Math.ceil(dh/24)):dh;if(scratch.width!==sw)scratch.width=sw;if(scratch.height!==sh)scratch.height=sh;const s=scratch.getContext('2d');if(!s)throw Error('Mask canvas unavailable');s.clearRect(0,0,sw,sh);s.drawImage(ctx.canvas,left,top,dw,dh,0,0,scratch.width,scratch.height);
 ctx.save();ctx.globalAlpha=alpha;ctx.beginPath();ctx.rect(left,top,dw,dh);ctx.clip();ctx.imageSmoothingEnabled=!pixel;
 if(!pixel){if(typeof ctx.filter!=='string'){ctx.fillStyle='#000';ctx.fillRect(left,top,dw,dh);ctx.restore();return;}ctx.filter=`blur(${Math.max(12,Math.min(dw,dh)/10)}px)`;ctx.fillStyle='#000';ctx.fillRect(left,top,dw,dh);}
 ctx.drawImage(scratch,left,top,dw,dh);ctx.restore();
}
