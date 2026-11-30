import {clamp,duration,splitClip,updateClip,type Asset,type Clip,type Project} from './project.ts';
export type Span={clip:Clip;start:number;end:number};
export function spans(p:Project):Span[]{let t=0;return p.clips.map(clip=>{const start=t;t+=duration(clip);return {clip,start,end:t};});}
export function snapTime(t:number,points:number[],threshold:number){let best=t,dist=threshold;for(const p of points){const d=Math.abs(t-p);if(d<=dist){best=p;dist=d;}}return best;}
export function frameTime(t:number,fps:number){return Math.round(t*fps)/fps;}
export type Edit = {kind:'trim-in'|'trim-out'|'slip'|'roll'|'move'|'retime'|'volume';id:string;delta:number;target?:number};
export function edit(p:Project,assets:Asset[],e:Edit):Project{
 const clips=[...p.clips],i=clips.findIndex(c=>c.id===e.id),c=clips[i];if(!c||!Number.isFinite(e.delta))return p;
 const a=assets.find(a=>a.id===c.asset);if(!a)return p;
 const min=Math.min(.04,a.duration),d=e.delta*c.speed;
 switch(e.kind){
 case 'trim-in':clips[i]=updateClip(c,{start:clamp(c.start+d,0,c.end-min)},a);break;
 case 'trim-out':clips[i]=updateClip(c,{end:clamp(c.end+d,c.start+min,a.duration)},a);break;
 case 'slip':{const shift=clamp(d,-c.start,a.duration-c.end);clips[i]=updateClip(c,{start:c.start+shift,end:c.end+shift},a);break;}
 case 'roll':{const n=clips[i+1],b=assets.find(a=>a.id===n?.asset);if(!n||!b)return p;const minNext=Math.min(.04,b.duration);const shift=clamp(e.delta,Math.max((c.start+min-c.end)/c.speed,-n.start/n.speed),Math.min((a.duration-c.end)/c.speed,(n.end-minNext-n.start)/n.speed));clips[i]=updateClip(c,{end:c.end+shift*c.speed},a);clips[i+1]=updateClip(n,{start:n.start+shift*n.speed},b);break;}
 case 'move':{if(e.target===undefined||!Number.isFinite(e.target))return p;clips.splice(i,1);clips.splice(clamp(Math.trunc(e.target),0,clips.length),0,c);break;}
 case 'volume':clips[i]=updateClip(c,{volume:clamp(c.volume+e.delta,0,1)},a);break;
 case 'retime':{const len=duration(c)+e.delta;clips[i]=updateClip(c,{speed:(c.end-c.start)/Math.max(.001,len)},a);break;}
 }return {...p,clips};
}
export function cutAt(p:Project,id:string,t:number):Project{const s=spans(p).find(s=>s.clip.id===id);if(!s)return p;const parts=splitClip(s.clip,s.clip.start+(t-s.start)*s.clip.speed);if(!parts)return p;return {...p,clips:p.clips.flatMap(c=>c.id===id?parts:[c])};}
export function removeRange(p:Project,from:number,to:number):Project{const lo=Math.min(from,to),hi=Math.max(from,to);if(hi-lo<.04)return p;return {...p,clips:spans(p).flatMap(({clip:c,start,end})=>{if(lo>=end||hi<=start)return [c];const left=c.start+(lo-start)*c.speed,right=c.start+(hi-start)*c.speed;const result:Clip[]=[];if(left-c.start>=.04)result.push({...c,trackRoot:c.trackRoot??c.id,end:Math.min(c.end,left),fade:Math.min(c.fade,(left-c.start)/c.speed/2)});if(c.end-right>=.04)result.push({...c,trackRoot:c.trackRoot??c.id,id:result.length?crypto.randomUUID():c.id,start:Math.max(c.start,right),fade:Math.min(c.fade,(c.end-right)/c.speed/2)});return result;})};}
export function insertAt(p:Project,clip:Clip,t:number):Project{const list=spans(p);const s=list.find(s=>t>=s.start&&t<s.end);if(!s)return {...p,clips:[...p.clips,clip]};const i=p.clips.indexOf(s.clip),parts=splitClip(s.clip,s.clip.start+(t-s.start)*s.clip.speed);const clips=[...p.clips];if(parts)clips.splice(i,1,parts[0],clip,parts[1]);else clips.splice(t-s.start<s.end-t?i:i+1,0,clip);return {...p,clips};}
export function editTitle(p:Project,id:string,textId:string,kind:'move'|'start'|'end',delta:number):Project{const c=p.clips.find(c=>c.id===id),l=c?.texts.find(l=>l.id===textId);if(!c||!l||!Number.isFinite(delta))return p;const start=Math.max(c.start,l.start),end=Math.min(c.end,l.end);if(end<=start)return p;const gap=Math.min(.04,end-start),d=delta*c.speed;let a=start,b=end;if(kind==='move'){const shift=clamp(d,c.start-start,c.end-end);a+=shift;b+=shift;}else if(kind==='start')a=clamp(start+d,c.start,end-gap);else b=clamp(end+d,start+gap,c.end);return {...p,clips:p.clips.map(v=>v.id===id?{...v,texts:v.texts.map(t=>t.id===textId?{...t,start:a,end:b,track:kind==='move'&&t.trackMode==='manual'?t.track.map(k=>({...k,time:k.time+a-start})):t.track}:t)}:v)};}
