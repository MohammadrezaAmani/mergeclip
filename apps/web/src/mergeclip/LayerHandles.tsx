import {useRef,useState,type PointerEvent} from 'react';
import {clamp} from './project';
import type {Layer} from './layers';
export function LayerHandles({layer,change}:{layer:Layer;change:(p:Partial<Layer>)=>void}){
 const host=useRef<HTMLDivElement>(null),gesture=useRef<{x:number;y:number;resize:boolean;next:Partial<Layer>}|null>(null),[draft,setDraft]=useState<Partial<Layer>>({});const shown={...layer,...draft};
 function begin(e:PointerEvent<HTMLDivElement>,resize:boolean){if(e.button!==0)return;e.preventDefault();e.stopPropagation();gesture.current={x:e.clientX,y:e.clientY,resize,next:{}};host.current?.setPointerCapture(e.pointerId);}
 return <div ref={host} className="mc-view-handles" onPointerMove={e=>{const g=gesture.current,r=host.current?.getBoundingClientRect();if(!g||!r)return;const x=(e.clientX-g.x)/r.width,y=(e.clientY-g.y)/r.height;g.next=g.resize?{width:clamp(layer.width+2*x,.01,3),height:clamp(layer.height+2*y,.01,3)}:{x:clamp(layer.x+x,-1,2),y:clamp(layer.y+y,-1,2)};setDraft(g.next);}} onPointerUp={()=>{const g=gesture.current;gesture.current=null;setDraft({});if(g&&Object.keys(g.next).length)change(g.next);}} onPointerCancel={()=>{gesture.current=null;setDraft({});}}><div className="mc-layer-outline" style={{left:(shown.x-shown.width/2)*100+'%',top:(shown.y-shown.height/2)*100+'%',width:shown.width*100+'%',height:shown.height*100+'%',transform:`rotate(${shown.rotation}deg)`,pointerEvents:'auto'}} onPointerDown={e=>begin(e,false)}><div className="mc-layer-resize" onPointerDown={e=>begin(e,true)}/></div></div>;
}
