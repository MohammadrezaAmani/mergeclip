import {clamp,type Project} from './project.ts';
export type InkPoint={x:number;y:number;pressure:number};
export type InkTool='pen'|'highlighter'|'line'|'arrow'|'rectangle'|'ellipse'|'text';
export type Annotation={id:string;tool:InkTool;start:number;end:number;points:InkPoint[];color:string;fill:string;filled:boolean;width:number;opacity:number;text:string;fontSize:number;fontId?:string};
export function validateAnnotation(a:Annotation){if(!a.id||!['pen','highlighter','line','arrow','rectangle','ellipse','text'].includes(a.tool)||!Number.isFinite(a.start)||!Number.isFinite(a.end)||a.start<0||a.end<=a.start||!Array.isArray(a.points)||!a.points.length||a.points.some(p=>![p.x,p.y,p.pressure].every(Number.isFinite)||p.x<0||p.x>1||p.y<0||p.y>1||p.pressure<0||p.pressure>1)||!/^#[0-9a-f]{6}([0-9a-f]{2})?$/i.test(a.color)||!/^#[0-9a-f]{6}([0-9a-f]{2})?$/i.test(a.fill)||!Number.isFinite(a.width)||a.width<=0||a.width>.2||!Number.isFinite(a.opacity)||a.opacity<0||a.opacity>1||!Number.isFinite(a.fontSize)||a.fontSize<=0||a.fontSize>.5||typeof a.text!=='string')throw Error('Invalid timed annotation');return a;}
export function activeAnnotations(p:Project,t:number){return (p.annotations??[]).filter(a=>t>=a.start&&t<a.end);}
export function moveAnnotation(a:Annotation,dx:number,dy:number){let minX=1,minY=1,maxX=0,maxY=0;for(const p of a.points){minX=Math.min(minX,p.x);minY=Math.min(minY,p.y);maxX=Math.max(maxX,p.x);maxY=Math.max(maxY,p.y);}dx=clamp(dx,-minX,1-maxX);dy=clamp(dy,-minY,1-maxY);return {...a,points:a.points.map(p=>({...p,x:p.x+dx,y:p.y+dy}))};}
export function timedLanes<T extends {start:number;end:number;id:string}>(values:T[]){const ends:number[]=[];const rows=new Map<string,number>();for(const a of [...values].sort((x,y)=>x.start-y.start||x.end-y.end)){let lane=ends.findIndex(end=>end<=a.start);if(lane<0)lane=ends.length;ends[lane]=a.end;rows.set(a.id,lane);}return {rows,count:ends.length};}

export function editTimedItem<T extends {start:number;end:number}>(item:T,kind:'move'|'start'|'end',delta:number,limit:number,min:number):T{
 if(!Number.isFinite(delta)||!Number.isFinite(limit)||limit<=0||min<=0)return item;const gap=Math.min(min,item.end-item.start,limit);if(gap<=0)return item;
 if(kind==='move'){const length=item.end-item.start;if(length>limit)return item;const start=clamp(item.start+delta,0,limit-length);return {...item,start,end:start+length};}
 if(kind==='start')return {...item,start:clamp(item.start+delta,0,item.end-gap)};
 if(limit<item.start+gap)return item;return {...item,end:clamp(item.end+delta,item.start+gap,limit)};
}
