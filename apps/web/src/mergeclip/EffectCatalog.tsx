import {translator} from './translate';
import {useEffect,useMemo,useState} from 'react';
import {Button} from '@/template/ui/Button';
import {Input} from '@/template/ui/Input';
import {SelectField} from '@/template/ui/SelectField';
import {createEffect,definitions,groups,presetEffects,presets,type Effect,type EffectKind} from './effect-model';
import {EffectWorkspace} from './effect-render';
import {useMediaVisual} from './filmstrip';
import type {Asset} from './project';
const entries=[...presets.map((p,i)=>({id:`preset-${i}`,en:p.en,fa:p.fa,group:'presets',make:()=>presetEffects(p)})),...(Object.keys(definitions) as EffectKind[]).map(k=>({id:k,en:definitions[k].en,fa:definitions[k].fa,group:definitions[k].group,make:()=>[createEffect(k)]}))];
export function EffectCatalog({asset,locale,disabled,add}:{asset?:Asset;locale:string;disabled:boolean;add:(stack:Effect[])=>void}){
 const tr=translator(locale),[group,setGroup]=useState('presets'),[query,setQuery]=useState(''),[previews,setPreviews]=useState<Record<string,string>>({});const {frames}=useMediaVisual(asset,false),src=frames.find(Boolean);
 const visible=useMemo(()=>entries.filter(e=>(group==='all'||group===e.group)&&`${tr(e.en,e.fa)} ${e.en} ${e.fa}`.toLowerCase().includes(query.trim().toLowerCase())),[group,query,locale]);
 useEffect(()=>{let live=true,timer:ReturnType<typeof setTimeout>|undefined;setPreviews({});if(!src)return;const image=new Image();image.onload=()=>{if(!live)return;const c=document.createElement('canvas');c.width=96;c.height=54;const ctx=c.getContext('2d',{willReadFrequently:true});if(!ctx)return;ctx.drawImage(image,0,0,96,54);const original=ctx.getImageData(0,0,96,54),pixels=ctx.createImageData(96,54),workspace=new EffectWorkspace(),result:Record<string,string>={};let i=0;function next(){if(!live)return;const e=visible[i++];if(!e)return;if(e.id!=='lut'){pixels.data.set(original.data);workspace.apply(pixels.data,96,54,e.make(),0);ctx!.putImageData(pixels,0,0);result[e.id]=c.toDataURL('image/jpeg',.78);setPreviews({...result});}timer=setTimeout(next,16);}next();};image.src=src;return()=>{live=false;clearTimeout(timer);image.onload=null;};},[src,visible]);
 return <><div className="mc-fx-catalog-controls"><Input aria-label={tr('Search effects','جستجوی افکت')} placeholder={tr('Search effects…','جستجوی افکت…')} value={query} onChange={e=>setQuery(e.target.value)}/><SelectField label={tr('Effect category','دسته افکت')} value={group} onChange={setGroup} options={[{value:'all',label:tr('All','همه')},{value:'presets',label:tr('Looks / presets','استایل‌ها')},...groups.map(g=>({value:g[0],label:tr(g[1],g[2])}))]}/></div><div className="mc-fx-catalog-grid">{visible.map(e=><Button key={e.id} variant="ghost" className="mc-effect-tile" disabled={disabled} onClick={()=>add(e.make())}>{previews[e.id]?<img className="mc-fx-thumbnail" src={previews[e.id]} alt=""/>:<div className="mc-fx-placeholder">{e.id==='lut'?'3D LUT':'FX'}</div>}<span>{tr(e.en,e.fa)}</span></Button>)}{!visible.length&&<span className="mc-muted">{tr('No matching effects','افکتی پیدا نشد')}</span>}</div></>;
}
