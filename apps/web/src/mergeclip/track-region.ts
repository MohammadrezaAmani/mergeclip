import {Input,BlobSource,ALL_FORMATS,CanvasSink} from 'mediabunny';
import {LocalDetector} from '../vision/runtime';
import {visionAssetRoot} from '../lib/desktop';
import {matchBox,type Asset,type Clip} from './project';
import type {Candidate} from './ai';
import type {BoxPoint} from './layers';
type FaceSDK={FilesetResolver:{forVisionTasks:(path:string)=>Promise<unknown>};FaceDetector:{createFromOptions:(fileset:unknown,options:object)=>Promise<{detect:(canvas:HTMLCanvasElement)=>{detections:{boundingBox?:{originX:number;originY:number;width:number;height:number};categories:{score:number}[]}[]};close:()=>void}>}};
async function detector(mode:'face'|'object'){
 if(mode==='object'){const d=new LocalDetector();try{await d.open('auto','lite0');return {close:()=>d.close(),detect:async(canvas:HTMLCanvasElement):Promise<Candidate[]>=>{const r=await d.detect(canvas);return r.detections.map(v=>({label:v.label,score:v.score,box:{x:v.box.x/canvas.width,y:v.box.y/canvas.height,width:v.box.width/canvas.width,height:v.box.height/canvas.height}}));}};}catch(e){d.close();throw e;}}
 const root=visionAssetRoot(),sdk=await import(/* @vite-ignore */ new URL('vision_bundle.mjs',root).href) as FaceSDK,fileset=await sdk.FilesetResolver.forVisionTasks(root+'wasm');
 const d=await sdk.FaceDetector.createFromOptions(fileset,{baseOptions:{modelAssetPath:root+'blaze_face_short_range.tflite',delegate:'CPU'},runningMode:'IMAGE',minDetectionConfidence:.5});
 return {close:()=>d.close(),detect:async(canvas:HTMLCanvasElement):Promise<Candidate[]>=>d.detect(canvas).detections.flatMap(v=>{const b=v.boundingBox;return b?[{label:'face',score:v.categories[0]?.score??0,box:{x:b.originX/canvas.width,y:b.originY/canvas.height,width:b.width/canvas.width,height:b.height/canvas.height}}]:[];})};
}
export async function trackRegion(a:Asset,c:Clip,start:number,mode:'face'|'object',chosen:Candidate|undefined,signal:AbortSignal,progress:(v:number)=>void){
 const input=new Input({source:new BlobSource(a.file),formats:ALL_FORMATS});let d:Awaited<ReturnType<typeof detector>>|undefined;
 try{signal.throwIfAborted();d=await detector(mode);signal.throwIfAborted();const track=await input.getPrimaryVideoTrack();if(!track)throw Error('Video track missing');const sink=new CanvasSink(track,{poolSize:2}),canvas=document.createElement('canvas'),ratio=Math.min(1,640/Math.max(a.width,a.height));canvas.width=Math.round(a.width*ratio);canvas.height=Math.round(a.height*ratio);const ctx=canvas.getContext('2d')!;
 const points:BoxPoint[]=[];let prev=chosen?.box,candidates:Candidate[]=[],time=start,lost=false;const interval=mode==='face'?.1:.2;
 function* times(){yield start+a.origin;if(chosen)for(let t=start+interval;t<c.end;t+=interval)yield t+a.origin;}
 for await(const f of sink.canvasesAtTimestamps(times())){signal.throwIfAborted();if(!f){lost=true;break;}ctx.drawImage(f.canvas,0,0,canvas.width,canvas.height);candidates=(await d.detect(canvas)).filter(x=>x.score>=.5&&x.box.width>0&&x.box.height>0);if(!chosen)break;
  const match=matchBox(prev!,candidates,chosen.label);if(!match){lost=true;break;}prev=match.box;points.push({time,...prev});progress((time-start)/Math.max(interval,c.end-start));time+=interval;
 }
 if(chosen&&!lost&&points.length&&c.end-points.at(-1)!.time<=interval+.001)points.push({...points.at(-1)!,time:c.end});return {points,candidates,image:chosen?'':canvas.toDataURL('image/jpeg',.8),lost};
 }finally{d?.close();input.dispose();}
}
