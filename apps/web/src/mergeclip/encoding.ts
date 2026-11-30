import {clamp,duration,total,type Project,type Clip} from './project.ts';
export type EncodeSettings={mode:'quality'|'bitrate'|'size';preset:'small'|'balanced'|'high'|'very-high';codec:'auto'|'avc'|'hevc'|'vp9'|'av1';audioKbps:number;targetMiB:number;keyInterval:number;hardware:'no-preference'|'prefer-hardware'|'prefer-software';mute:boolean};
export const defaultEncoding:EncodeSettings={mode:'bitrate',preset:'high',codec:'auto',audioKbps:128,targetMiB:25,keyInterval:2,hardware:'no-preference',mute:false};
export function encoding(p:Project):EncodeSettings{return {...defaultEncoding,...p.encoding};}
export function videoCodec(p:Project){const v=encoding(p).codec;return v==='auto'?(p.format==='mp4'?'avc':'vp9'):v;}
export function allowedCodec(format:Project['format'],codec:EncodeSettings['codec']){return codec==='auto'||(format==='mp4'?['avc','hevc','av1'].includes(codec):['vp9','av1'].includes(codec));}
export function bitBudget(p:Project,hasAudio:boolean){const e=encoding(p),seconds=total(p),audio=hasAudio&&!e.mute?Math.round(clamp(e.audioKbps,32,320)*1000):0;let video=clamp(p.quality,.05,100)*1e6;if(e.mode==='size'){if(!Number.isFinite(e.targetMiB)||e.targetMiB<=0||seconds<=0)throw Error('Invalid target size');video=Math.floor(e.targetMiB*1048576*8*.97/seconds-audio);if(video<50000)throw Error('Target size is too small for duration and audio bitrate');}return {video,audio,estimate:(video+audio)*seconds/8/.97};}
export function retimeClip(c:Clip,speed:number):Clip{if(!Number.isFinite(speed)||speed<.25||speed>4)throw Error('Speed must be between 0.25× and 4×');const next={...c,speed};return {...next,fade:Math.min(c.fade,duration(next)/2)};}
export function speedForDuration(c:Clip,seconds:number){if(!Number.isFinite(seconds)||seconds<=0)throw Error('Invalid duration');return retimeClip(c,(c.end-c.start)/seconds).speed;}
export function retimeAll(p:Project,speed:number):Project{return {...p,clips:p.clips.map(c=>retimeClip(c,speed))};}
