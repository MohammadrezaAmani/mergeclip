import {activeLayers,layerTime,soloActive,gainAt} from './layers';
import type {Asset,Project} from './project';
// Audio sources stay independent of the primary video. Clock corrections are
// applied only when the browser drifts appreciably, to avoid constant seeking.
export class PreviewAudio {
 private entries=new Map<string,{audio:HTMLAudioElement;url:string;pending?:boolean}>();
 sync(p:Project,assets:Asset[],time:number,playing:boolean,onError:(s:string)=>void){const active=new Set<string>(),solo=soloActive(p);for(const l of activeLayers(p,time)){const a=assets.find(a=>a.id===l.asset);if(!a?.audio||solo&&!l.solo||!l.volume&&!l.keyframes?.some(k=>k.volume>0))continue;const clock=layerTime(p,l,time,a);if(!clock)continue;active.add(l.id);let v=this.entries.get(l.id);if(!v){const url=URL.createObjectURL(a.file),audio=new Audio(url);audio.preload='auto';audio.onerror=()=>onError(`Cannot preview audio: ${a.file.name}`);v={audio,url};this.entries.set(l.id,v);}const el=v.audio;el.volume=Math.max(0,Math.min(1,gainAt(l,clock.keyTime)*clock.gain));if(el.readyState>=1&&Math.abs(el.currentTime-clock.source)>.12)el.currentTime=clock.source;if(playing&&el.paused&&!v.pending){v.pending=true;const entry=v;void el.play().catch(e=>{if(this.entries.get(l.id)===entry&&e?.name!=='AbortError')onError(String(e));}).finally(()=>{entry.pending=false;});}else if(!playing)el.pause();}
 for(const [id,v] of this.entries)if(!active.has(id)){this.release(v);this.entries.delete(id);}}
 private release(v:{audio:HTMLAudioElement;url:string;pending?:boolean}){v.audio.pause();v.audio.onerror=null;v.audio.removeAttribute('src');v.audio.load();URL.revokeObjectURL(v.url);}
 close(){for(const v of this.entries.values())this.release(v);this.entries.clear();}
}
