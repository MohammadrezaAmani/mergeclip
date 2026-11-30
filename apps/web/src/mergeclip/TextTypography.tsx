import {useEffect,useRef,useState} from 'react';
import {Button} from '@/template/ui/Button';
import {SelectField} from '@/template/ui/SelectField';
import {FileInput} from '@/template/ui/file-input';
import {Checkbox} from '@/template/ui/checkbox';
import {fontFamily,genericFonts,importFont,loadFonts,type ProjectFont} from './fonts';
import type {TextLayer} from './project';
import {translator} from './translate';
export function TextTypography({layer,fonts,locale,change,add}:{layer:TextLayer;fonts:ProjectFont[];locale:string;change:(v:Partial<TextLayer>)=>void;add:(font:ProjectFont)=>void}){
 const tr=translator(locale),input=useRef<HTMLInputElement>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),latest=useRef(add);latest.current=add;const live=useRef(true);useEffect(()=>{live.current=true;return()=>{live.current=false;};},[]);useEffect(()=>{void loadFonts(fonts,document.fonts).catch(e=>{if(live.current)setError(String(e));});},[fonts]);
 return <div className="mc-typography"><SelectField label={tr('Font','فونت')} value={layer.fontId??'sans-serif'} onChange={fontId=>change({fontId})} options={[...genericFonts.map(value=>({value,label:value})),...fonts.map(f=>({value:f.id,label:f.name}))]}/><div className="mc-font-sample" dir="auto" style={{fontFamily:fontFamily(layer.fontId),fontWeight:layer.fontWeight??600,fontStyle:layer.italic?'italic':'normal'}}>{layer.text||tr('Your text','متن شما')}</div><FileInput ref={input} accept=".woff,.woff2,.ttf,.otf" disabled={busy} onChange={e=>{const file=e.target.files?.[0];e.target.value='';if(!file)return;setBusy(true);setError('');void importFont(file,document.fonts).then(font=>{if(live.current)latest.current(font);}).catch(e=>{if(live.current)setError(String(e));}).finally(()=>{if(live.current)setBusy(false);});}}/><Button size="sm" variant="outline" disabled={busy} onClick={()=>input.current?.click()}>{tr('Import font','وارد کردن فونت')} · TTF / OTF / WOFF</Button><SelectField label={tr('Font weight','وزن فونت')} value={String(layer.fontWeight??600)} options={[100,200,300,400,500,600,700,800,900].map(v=>({value:String(v),label:String(v)}))} onChange={v=>change({fontWeight:Number(v)})}/><label className="mc-checkbox"><Checkbox checked={!!layer.italic} onChange={e=>change({italic:e.target.checked})}/>{tr('Italic','مورب')}</label>{error&&<p role="alert" className="mc-muted">{error}</p>}</div>;
}
