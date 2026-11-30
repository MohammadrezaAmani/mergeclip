import {renderAnnotations} from './annotation-render';
import {previewRequestCurrent} from './navigation';
import {useEffect,useLayoutEffect,useRef,useState} from 'react';
import {openVideo,seekVideo} from './media';
import {duration,type Asset,type Clip,type Project} from './project';
import {LayerRenderer} from './compositor';
import {soloActive} from './layers';
import {PreviewAudio} from './preview-audio';
import {renderBaseFrame,renderTitles,renderSubtitles,sameVideoAppearance} from './render';
import {histogram,type Histogram} from './Scopes';
import {previewSize,type PreviewQuality} from './preview-policy';
import {loadFonts} from './fonts';
type Props={view:'source'|'project'|'crop';asset:Asset;clip:Clip;source:number;offset:number;playing:boolean;onTime:(t:number)=>void;onEnd:()=>void;onError:(s:string)=>void;width:number;height:number;seekVersion:number;onScope?:(v:Histogram)=>void;project?:Project;assets?:Asset[];quality?:PreviewQuality};
export default function Preview(props:Props){
 const {asset,clip,playing,seekVersion,width,height,onScope,project,assets,quality='auto'}=props;
 const canvas=useRef<HTMLCanvasElement>(null),latest=useRef(props),wake=useRef<()=>void>(()=>{}),revision=useRef(0);useLayoutEffect(()=>{latest.current=props;});
 const [budget,setBudget]=useState(480);const size=previewSize(width,height,quality,budget);
 // Invalidation is cheap: it does not tear down decoders, audio or overlay readers.
 useLayoutEffect(()=>{revision.current++;wake.current();},[asset,props.view,clip,playing,seekVersion,width,height,onScope,project,assets,quality,budget]);
 useEffect(()=>{let live=true,raf=0,busy=false,dirty=true,ended=false,lastScope=-Infinity,lastTime=-Infinity,lastAudio=-Infinity,lastDraw=-Infinity,lastFrame=-Infinity,seekSeen=-1,clipSeen='',viewSeen='',lastPlayed=false;const abort=new AbortController(),renderer=new LayerRenderer(),audio=new PreviewAudio();const base=document.createElement('canvas'),baseContext=base.getContext('2d')!,buffer=document.createElement('canvas'),scope=document.createElement('canvas');scope.width=64;scope.height=36;const bc=buffer.getContext('2d')!,sc=scope.getContext('2d',{willReadFrequently:true});let media:Awaited<ReturnType<typeof openVideo>>|undefined;let slow=0,fast=0,baseClip:Clip|undefined,baseTime=-Infinity;
 const schedule=()=>{if(live&&!busy&&!raf&&media)raf=requestAnimationFrame(t=>{raf=0;void tick(t);});};wake.current=()=>{dirty=true;schedule();};
 async function tick(now:number){if(!live||!media||busy)return;busy=true;const v=media.video,l=latest.current,rev=revision.current;const redraw=dirty;dirty=false;const request={assetId:asset.id,clipId:l.clip.id,revision:rev,view:l.view};const current=()=>live&&previewRequestCurrent(request,{assetId:latest.current.asset.id,clipId:latest.current.clip.id,revision:revision.current,view:latest.current.view});
  try{
   if(l.asset!==asset)return;const needsSeek=seekSeen!==l.seekVersion||clipSeen!==l.clip.id||viewSeen!==l.view; if(needsSeek){seekSeen=l.seekVersion;clipSeen=l.clip.id;viewSeen=l.view;ended=false;v.pause();await seekVideo(v,Math.min(l.source,Math.max(0,v.duration-.001)),abort.signal);lastFrame=-Infinity;}
   if(!current()){dirty=true;return;}
   v.playbackRate=l.clip.speed;v.volume=l.project&&soloActive(l.project)?0:Math.min(1,l.clip.volume);v.preservesPitch=!!l.project?.preservePitch;
   if(l.playing&&v.paused&&!ended)await v.play();else if(!l.playing&&!v.paused)v.pause();
   if(!current()){dirty=true;return;}const src=Math.min(l.clip.end,v.currentTime),t=l.offset+Math.max(0,(src-l.clip.start)/l.clip.speed);
   if(l.project&&l.assets){if(redraw||needsSeek||now-lastAudio>=80){lastAudio=now;audio.sync(l.project,l.assets,t,l.playing,l.onError);}}else audio.close();
   const ctx=canvas.current?.getContext('2d');const interval=1000/Math.min(30,l.project?.fps??30);
   if(ctx&&v.readyState>=2&&(redraw||needsSeek||lastPlayed!==l.playing||(l.playing&&now-lastDraw>=interval-2&&Math.abs(src-lastFrame)>.0001))){
    const start=performance.now();if(buffer.width!==ctx.canvas.width||buffer.height!==ctx.canvas.height){buffer.width=ctx.canvas.width;buffer.height=ctx.canvas.height;}
    if(l.project?.fonts?.length)await loadFonts(l.project.fonts,document.fonts);
    if(!current()){dirty=true;return;}
    if(base.width!==buffer.width||base.height!==buffer.height){base.width=buffer.width;base.height=buffer.height;baseClip=undefined;}
    if(l.playing||needsSeek||!baseClip||baseTime!==src||!sameVideoAppearance(baseClip,l.clip)){renderBaseFrame(baseContext,v,v.videoWidth,v.videoHeight,l.clip,src);baseClip=l.clip;baseTime=src;}
    bc.drawImage(base,0,0);renderTitles(bc,v.videoWidth,v.videoHeight,l.clip,src,l.width,l.height);
    if(l.project&&l.assets){await renderer.draw(bc,l.project,l.assets,l.clip,asset,src,t);renderAnnotations(bc,l.project,t);renderSubtitles(bc,l.project,l.clip,t);}
    if(!current()){dirty=true;return;}ctx.drawImage(buffer,0,0);lastDraw=now;lastFrame=src;if(l.onScope&&sc&&now-lastScope>400){lastScope=now;sc.drawImage(buffer,0,0,64,36);l.onScope(histogram(sc.getImageData(0,0,64,36).data));}
    if(l.playing&&(l.quality??'auto')==='auto'){const ms=performance.now()-start;slow=ms>38?slow+1:0;fast=ms<12?fast+1:0;if(slow>=4){slow=0;setBudget(b=>Math.max(240,b-120));}else if(fast>=90){fast=0;setBudget(b=>Math.min(720,b+120));}}
   }
   lastPlayed=l.playing;if(l.playing&&current()){if(v.currentTime>=l.clip.end-.006||v.ended){if(!ended){ended=true;v.pause();audio.close();l.onEnd();}return;}if(now-lastTime>=100){lastTime=now;l.onTime(l.offset+Math.min(duration(l.clip),Math.max(0,(v.currentTime-l.clip.start)/l.clip.speed)));}}
  }catch(e){if(current()&&!abort.signal.aborted){v.pause();audio.close();latest.current.onError(String(e));}}
  finally{busy=false;if(live&&latest.current.asset===asset&&(dirty||(latest.current.playing&&!ended)))schedule();}
 }
 void openVideo(asset.file).then(m=>{if(!live||latest.current.asset!==asset){m.close();return;}media=m;schedule();}).catch(e=>{if(live&&latest.current.asset===asset)latest.current.onError(String(e));});
 return()=>{live=false;abort.abort();cancelAnimationFrame(raf);wake.current=()=>{};renderer.close();audio.close();media?.close();};
 },[asset]);
 return <canvas ref={canvas} width={size.width} height={size.height} className="mc-preview-canvas" style={{aspectRatio:`${width}/${height}`}}/>;
}
