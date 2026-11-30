import {useEffect,useState} from 'react';
import {assetKind} from './layers';
import type {Asset} from './project';
export type MediaVisual={frames:string[];peaks:number[]};
const frameCache=new Map<string,Promise<string[]>>(),peakCache=new Map<string,Promise<number[]>>();
let frameQueue=Promise.resolve(),audioQueue=Promise.resolve();
async function thumbnails(asset:Asset):Promise<string[]>{
 if(assetKind(asset)==='audio')return [];
 if(assetKind(asset)==='image'||assetKind(asset)==='animated'){const bitmap=await createImageBitmap(asset.file);try{const canvas=document.createElement('canvas');canvas.width=128;canvas.height=72;canvas.getContext('2d')?.drawImage(bitmap,0,0,128,72);return Array<string>(12).fill(canvas.toDataURL('image/png'));}finally{bitmap.close();}}
 const {Input,BlobSource,ALL_FORMATS,CanvasSink}=await import('mediabunny');const input=new Input({source:new BlobSource(asset.file),formats:ALL_FORMATS}),frames:string[]=[];
 try{const track=await input.getPrimaryVideoTrack();if(track){const sink=new CanvasSink(track,{poolSize:1,width:128,height:72,fit:'contain'});const times=Array.from({length:12},(_,i)=>asset.origin+asset.duration*(i+.5)/12);const canvas=document.createElement('canvas');canvas.width=128;canvas.height=72;const ctx=canvas.getContext('2d');for await(const frame of sink.canvasesAtTimestamps(times)){if(!frame||!ctx){frames.push('');continue;}ctx.drawImage(frame.canvas,0,0,128,72);frames.push(canvas.toDataURL('image/jpeg',.65));}}}finally{input.dispose();}return frames;
}
async function waveform(asset:Asset):Promise<number[]>{
 const {Input,BlobSource,ALL_FORMATS,AudioSampleSink}=await import('mediabunny');const input=new Input({source:new BlobSource(asset.file),formats:ALL_FORMATS}),peaks=Array<number>(160).fill(0);
 try{const audio=await input.getPrimaryAudioTrack();if(!audio||!await audio.canDecode())return [];for await(const sample of new AudioSampleSink(audio).samples(asset.origin,asset.origin+asset.duration)){try{const data=new Float32Array(sample.numberOfFrames);for(let ch=0;ch<Math.min(2,sample.numberOfChannels);ch++){sample.copyTo(data,{planeIndex:ch,format:'f32-planar'});for(let i=0;i<data.length;i+=Math.max(1,Math.floor(sample.sampleRate/8000))){const bin=Math.max(0,Math.min(159,Math.floor((sample.timestamp+i/sample.sampleRate-asset.origin)/asset.duration*160)));peaks[bin]=Math.max(peaks[bin]!,Math.abs(data[i]!));}}}finally{sample.close();}}}finally{input.dispose();}return peaks;
}
function cacheTask<T>(cache:Map<string,Promise<T>>,id:string,task:()=>Promise<T>){const found=cache.get(id);if(found)return found;const p=task();cache.set(id,p);if(cache.size>48)cache.delete(cache.keys().next().value!);return p;}
export function useMediaVisual(asset:Asset|undefined,wave:boolean):MediaVisual{const [frames,setFrames]=useState<string[]>([]),[peaks,setPeaks]=useState<number[]>([]);useEffect(()=>{let live=true;setFrames([]);if(!asset)return;const p=cacheTask(frameCache,asset.id,()=>{const task=frameQueue.then(()=>thumbnails(asset));frameQueue=task.then(()=>{},()=>{});return task;});void p.then(v=>{if(live)setFrames(v);}).catch(()=>{});return()=>{live=false;};},[asset]);useEffect(()=>{let live=true;setPeaks([]);if(!asset?.audio||!wave)return;const p=cacheTask(peakCache,asset.id,()=>{const task=audioQueue.then(()=>waveform(asset));audioQueue=task.then(()=>{},()=>{});return task;});void p.then(v=>{if(live)setPeaks(v);}).catch(()=>{});return()=>{live=false;};},[asset,wave]);return {frames,peaks};}
