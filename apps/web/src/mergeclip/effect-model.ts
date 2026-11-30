/** Ordered, non-destructive SDR effects. Units are normalized unless specified. */
export type Triple = [number, number, number];
export type Cube = {name:string; size:number; min:Triple; max:Triple; data:Float32Array};
export type Param = {key:string;en:string;fa:string;min:number;max:number;step:number;initial:number};
const p=(key:string,en:string,fa:string,min:number,max:number,initial:number,step=.01):Param=>({key,en,fa,min,max,step,initial});
export const definitions = {
 grade:{en:'Primary color grade',fa:'اصلاح رنگ اصلی',group:'color',params:[p('exposure','Exposure (EV)','نوردهی (EV)',-3,3,0),p('temperature','Temperature','دمای رنگ',-1,1,0),p('tint','Tint','ته‌رنگ',-1,1,0),p('shadows','Shadows','سایه‌ها',-1,1,0),p('highlights','Highlights','روشنایی‌ها',-1,1,0),p('blacks','Black point','نقطه سیاه',-.5,.5,0),p('whites','White point','نقطه سفید',-.5,.5,0),p('gamma','Gamma','گاما',.25,3,1),p('contrast','Contrast','کنتراست',0,2,1),p('saturation','Saturation','اشباع',0,3,1),p('vibrance','Vibrance','اشباع هوشمند',-1,1,0),p('red','Red gain','بهره قرمز',0,2,1),p('green','Green gain','بهره سبز',0,2,1),p('blue','Blue gain','بهره آبی',0,2,1)]},
 replace:{en:'Replace color',fa:'جایگزینی رنگ',group:'color',colors:['from','to'],params:[p('tolerance','Hue tolerance (°)','تلرانس فام (درجه)',1,180,25,1),p('softness','Edge softness','نرمی محدوده',0,1,.5),p('distance','RGB tolerance','تلرانس RGB',.01,1,.18),p('minSat','Minimum saturation','حداقل اشباع',0,1,.12),p('minValue','Minimum brightness','حداقل روشنایی',0,1,.03),p('preserve','Preserve shading','حفظ سایه‌روشن',0,1,1)]},
 selective:{en:'Selective HSL',fa:'اصلاح انتخابی HSL',group:'color',colors:['from'],params:[p('tolerance','Hue tolerance (°)','تلرانس فام (درجه)',1,180,35,1),p('softness','Edge softness','نرمی محدوده',0,1,.5),p('distance','RGB tolerance','تلرانس RGB',.01,1,.18),p('minSat','Minimum saturation','حداقل اشباع',0,1,.12),p('minValue','Minimum brightness','حداقل روشنایی',0,1,.03),p('hue','Hue shift (°)','تغییر فام (درجه)',-180,180,0,1),p('saturation','Saturation','اشباع',0,3,1),p('light','Lightness','روشنایی',-1,1,0)]},
 tint:{en:'Split toning / duotone',fa:'رنگ‌دهی سایه و روشنایی',group:'color',colors:['from','to'],params:[p('balance','Balance','تعادل',-.5,.5,0),p('strength','Color strength','شدت رنگ',0,1,.5)]},
 curves:{en:'RGB tone curves',fa:'منحنی تون RGB',group:'color',params:[p('black','Black output','خروجی سیاه',0,1,0),p('shadow','25% tone','تون ۲۵٪',0,1,.25),p('mid','50% tone','تون ۵۰٪',0,1,.5),p('high','75% tone','تون ۷۵٪',0,1,.75),p('white','White output','خروجی سفید',0,1,1),p('r','Red midtone','میان‌تون قرمز',-.5,.5,0),p('g','Green midtone','میان‌تون سبز',-.5,.5,0),p('b','Blue midtone','میان‌تون آبی',-.5,.5,0)]},
 mixer:{en:'RGB channel mixer',fa:'میکسر کانال‌های RGB',group:'color',params:[p('rr','Red from red','قرمز از قرمز',-2,2,1),p('rg','Red from green','قرمز از سبز',-2,2,0),p('rb','Red from blue','قرمز از آبی',-2,2,0),p('gr','Green from red','سبز از قرمز',-2,2,0),p('gg','Green from green','سبز از سبز',-2,2,1),p('gb','Green from blue','سبز از آبی',-2,2,0),p('br','Blue from red','آبی از قرمز',-2,2,0),p('bg','Blue from green','آبی از سبز',-2,2,0),p('bb','Blue from blue','آبی از آبی',-2,2,1)]},
 lift:{en:'Lift / gamma / gain',fa:'لیفت / گاما / گین',group:'color',params:[...['r','g','b'].flatMap((c,i)=>{const en=['Red','Green','Blue'][i]!,fa=['قرمز','سبز','آبی'][i]!;return [p(c+'Lift',en+' lift','لیفت '+fa,-.5,.5,0),p(c+'Gamma',en+' gamma','گاما '+fa,.25,3,1),p(c+'Gain',en+' gain','گین '+fa,0,3,1)];})]},
 isolate:{en:'Color isolation',fa:'جداسازی رنگ',group:'color',colors:['from'],params:[p('tolerance','Hue tolerance (°)','تلرانس فام (درجه)',1,180,35,1),p('softness','Edge softness','نرمی محدوده',0,1,.5),p('minSat','Minimum saturation','حداقل اشباع',0,1,.12),p('background','Background saturation','اشباع پس‌زمینه',0,1,0)]},
 chroma:{en:'Chroma key (green screen)',fa:'کروماکی / پرده سبز',group:'keying',colors:['from'],params:[p('tolerance','Hue tolerance (°)','تلرانس فام (درجه)',1,120,35,1),p('softness','Edge softness','نرمی لبه',.01,1,.45),p('minSat','Minimum saturation','حداقل اشباع',.01,1,.2),p('spill','Spill suppression','حذف بازتاب رنگ',0,1,.7)]},
 lumaKey:{en:'Luminance key',fa:'لوماکی',group:'keying',params:[p('threshold','Threshold','آستانه',0,1,.2),p('softness','Edge softness','نرمی لبه',.001,.5,.1),p('invert','Remove white instead of black','حذف سفید به جای سیاه',0,1,0,1)]},
 lut:{en:'Custom 3D LUT',fa:'LUT سه‌بعدی سفارشی',group:'color',params:[]},
 poster:{en:'Posterize',fa:'پوستری',group:'style',params:[p('levels','Color levels','سطوح رنگ',2,32,5,1)]},
 cartoon:{en:'Cartoon / cel shading',fa:'کارتونی / سل‌شیدینگ',group:'style',params:[p('levels','Color levels','سطوح رنگ',2,24,6,1),p('smooth','Smoothing','نرم‌سازی',0,1,.7),p('edge','Outline threshold','آستانه خطوط',.01,.5,.12),p('ink','Outline darkness','تیرگی خطوط',0,1,.9)]},
 edges:{en:'Edge drawing',fa:'طراحی خطوط',group:'style',params:[p('threshold','Threshold','آستانه',.01,.5,.1),p('gain','Edge gain','شدت خطوط',1,8,4)]},
 threshold:{en:'High contrast B&W',fa:'سیاه‌وسفید آستانه‌ای',group:'style',params:[p('threshold','Threshold','آستانه',0,1,.5)]},
 invert:{en:'Negative',fa:'نگاتیو',group:'style',params:[]},
 solarize:{en:'Solarize',fa:'سولاریزه',group:'style',params:[p('threshold','Threshold','آستانه',0,1,.5)]},
 halftone:{en:'Halftone print',fa:'چاپ هافتون',group:'style',params:[p('size','Dot spacing (% short side)','فاصله نقطه‌ها (% ضلع کوتاه)',.2,5,1.2,.1)]},
 blur:{en:'Box blur',fa:'محو یکنواخت',group:'detail',params:[p('radius','Radius (% short side)','شعاع (% ضلع کوتاه)',.1,5,1,.1)]},
 sharpen:{en:'Unsharp mask',fa:'افزایش وضوح',group:'detail',params:[p('radius','Radius (% short side)','شعاع (% ضلع کوتاه)',.1,3,.3,.1),p('strength','Strength','شدت',0,3,1)]},
 denoise:{en:'Edge-preserving soften',fa:'نرم‌سازی با حفظ لبه',group:'detail',params:[p('threshold','Color difference','اختلاف رنگ',.01,.5,.12),p('strength','Strength','شدت',0,1,.7)]},
 pixelate:{en:'Mosaic',fa:'موزاییک',group:'detail',params:[p('size','Block size (% short side)','اندازه بلوک (% ضلع کوتاه)',.2,10,2,.1)]},
 glow:{en:'Bloom / glow',fa:'درخشش',group:'detail',params:[p('threshold','Highlight threshold','آستانه روشنایی',0,1,.65),p('radius','Radius (% short side)','شعاع (% ضلع کوتاه)',.1,5,2,.1),p('strength','Glow strength','شدت درخشش',0,2,.8)]},
 vignette:{en:'Vignette',fa:'تیرگی حاشیه',group:'look',params:[p('radius','Inner radius','شعاع داخلی',0,1,.35),p('softness','Falloff','نرمی',.01,1,.55),p('strength','Darkness','تیرگی',0,1,.55)]},
 grain:{en:'Film grain',fa:'دانه فیلم',group:'look',params:[p('strength','Grain strength','شدت دانه',0,.5,.1),p('size','Grain size (% short side)','اندازه دانه (% ضلع کوتاه)',.1,1,.2,.1)]},
 scanlines:{en:'CRT scanlines',fa:'خطوط CRT',group:'look',params:[p('spacing','Line spacing (% height)','فاصله خطوط (% ارتفاع)',.2,5,.8,.1),p('strength','Darkness','تیرگی',0,1,.3)]},
 lens:{en:'Barrel / pincushion',fa:'اعوجاج بشکه‌ای / بالشتکی',group:'look',params:[p('distortion','Distortion','اعوجاج',-.75,.75,.3),p('scale','Scale','مقیاس',.5,2,1)]},
 directional:{en:'Directional blur',fa:'محو جهت‌دار',group:'detail',params:[p('distance','Distance (% short side)','فاصله (% ضلع کوتاه)',.1,8,2,.1),p('angle','Angle (°)','زاویه (درجه)',-180,180,0,1),p('samples','Samples','نمونه‌ها',3,21,9,2)]},
 zoom:{en:'Radial zoom blur',fa:'محو زوم شعاعی',group:'detail',params:[p('distance','Zoom distance','فاصله زوم',0,.5,.15),p('cx','Center X','مرکز افقی',0,1,.5),p('cy','Center Y','مرکز عمودی',0,1,.5),p('samples','Samples','نمونه‌ها',3,21,9,2)]},
 chromatic:{en:'Chromatic aberration',fa:'انحراف رنگی',group:'look',params:[p('shift','Channel shift (% width)','جابجایی کانال (% عرض)',0,3,.4,.1)]},
} satisfies Record<string,{en:string;fa:string;group:string;params:Param[];colors?:string[]}>;
export type EffectKind=keyof typeof definitions;
export type Effect={id:string;kind:EffectKind;enabled:boolean;amount:number;params:Record<string,number>;from?:string;to?:string;cube?:Cube;match?:'hue'|'rgb';keyframes?:{time:number;amount:number}[]};
export const unit=(v:number)=>Math.max(0,Math.min(1,v));
const color=(v:unknown,fallback:string)=>typeof v==='string'&&/^#[0-9a-f]{6}$/i.test(v)?v:fallback;
export function createEffect(kind:EffectKind):Effect{return {id:crypto.randomUUID(),kind,enabled:true,amount:1,params:Object.fromEntries(definitions[kind].params.map(s=>[s.key,s.initial])),from:kind==='tint'?'#102c50':kind==='chroma'?'#00ff00':'#ff0000',to:kind==='tint'?'#f9d5a0':'#0066ff'};}
export function normalizeEffect(e:Effect,checkCube=true):Effect {
 const spec=definitions[e.kind];if(!Object.hasOwn(definitions,e.kind)||!spec)throw Error('Unknown effect');
 const params:Record<string,number>={};for(const s of spec.params){const v=e.params?.[s.key];params[s.key]=typeof v==='number'&&Number.isFinite(v)?Math.max(s.min,Math.min(s.max,v)):s.initial;}
 if(checkCube&&e.kind==='lut'&&e.cube)validateCube(e.cube);
 const keys=new Map<number,number>();for(const k of e.keyframes??[])if(Number.isFinite(k.time)&&Number.isFinite(k.amount))keys.set(k.time,unit(k.amount));
 return {...e,enabled:e.enabled!==false,amount:Number.isFinite(e.amount)?unit(e.amount):1,params,from:color(e.from,'#ff0000'),to:color(e.to,'#0066ff'),match:e.match==='rgb'?'rgb':'hue',keyframes:[...keys].sort((a,b)=>a[0]-b[0]).map(([time,amount])=>({time,amount}))};
}
export function effectAmount(e:Effect,time:number){const keys=e.keyframes;if(!keys?.length)return e.amount;let lo=0,hi=keys.length-1;if(time<=keys[0]!.time)return keys[0]!.amount;if(time>=keys[hi]!.time)return keys[hi]!.amount;while(lo+1<hi){const mid=(lo+hi)>>1;if(keys[mid]!.time<=time)lo=mid;else hi=mid;}const a=keys[lo]!,b=keys[hi]!;return a.amount+(b.amount-a.amount)*(time-a.time)/(b.time-a.time);}
export function shiftEffectKeys(effects:Effect[]|undefined,delta:number){return effects?.map(e=>({...e,keyframes:e.keyframes?.map(k=>({...k,time:k.time-delta}))}));}
/** These effects may move identifiable pixels outside a source-space privacy cover. */
export const movesPixels=(e:Effect)=>['lens','directional','zoom','chromatic','blur','sharpen','denoise','cartoon','edges','pixelate','halftone','glow'].includes(e.kind);
export function setEffectKey(e:Effect,time:number,amount:number){return normalizeEffect({...e,keyframes:[...(e.keyframes??[]).filter(k=>Math.abs(k.time-time)>1e-6),{time,amount}]});}
export function validateCube(c:Cube){if(!Number.isInteger(c.size)||c.size<2||c.size>65||!(c.data instanceof Float32Array)||c.data.length!==c.size**3*3||c.min.length!==3||c.max.length!==3||c.min.some((x,i)=>!Number.isFinite(x)||!Number.isFinite(c.max[i])||x>=c.max[i]!)||c.data.some(x=>!Number.isFinite(x)))throw Error('Invalid or unsupported 3D LUT (2–65 grid)');}
export function parseCube(text:string,name:string):Cube {
 let size=0,min:Triple=[0,0,0],max:Triple=[1,1,1],data:Float32Array|undefined,index=0;
 const trip=(v:string[]):Triple=>{if(v.length!==3||v.some(s=>!s.trim()||!Number.isFinite(Number(s))))throw Error('Invalid LUT row');return v.map(Number) as Triple;};
 for(const raw of text.split(/\r?\n/)){const line=raw.replace(/#.*$/,'').trim();if(!line)continue;const [key,...v]=line.split(/\s+/);switch(key){case 'TITLE':break;case 'LUT_3D_SIZE':if(data||v.length!==1||!Number.isInteger(Number(v[0]))||Number(v[0])<2||Number(v[0])>65)throw Error('Expected one 3D LUT size between 2 and 65');size=Number(v[0]);data=new Float32Array(size**3*3);break;case 'DOMAIN_MIN':min=trip(v);break;case 'DOMAIN_MAX':max=trip(v);break;case 'LUT_3D_INPUT_RANGE':if(v.length!==2||v.some(s=>!Number.isFinite(Number(s))))throw Error('Invalid LUT input range');min=[Number(v[0]),Number(v[0]),Number(v[0])];max=[Number(v[1]),Number(v[1]),Number(v[1])];break;default:if(!data||index+3>data.length)throw Error('Unexpected LUT data or unsupported directive');data.set(trip([key!,...v]),index);index+=3;}}
 if(!data||index!==data.length)throw Error('Incomplete LUT');const c={name,size,min,max,data};validateCube(c);return c;
}
export const groups=[['color','Color correction','اصلاح رنگ'],['keying','Keying & matte','حذف پس‌زمینه و ماسک'],['style','Stylization','استایل هنری'],['detail','Detail & blur','جزئیات و محوشدگی'],['look','Lens & film','لنز و فیلم']] as const;
export const presets: {en:string;fa:string;steps:{kind:EffectKind;params?:Record<string,number>;from?:string;to?:string;amount?:number}[]}[]=[
 {en:'Cinematic teal & orange',fa:'سینمایی فیروزه‌ای و نارنجی',steps:[{kind:'grade',params:{contrast:1.15,saturation:1.12}},{kind:'tint',from:'#093e4b',to:'#ffc078',amount:.35}]},
 {en:'Vintage film',fa:'فیلم قدیمی',steps:[{kind:'grade',params:{saturation:.65,blacks:.08,temperature:.2}},{kind:'grain',amount:.6},{kind:'vignette',amount:.5}]},
 {en:'Bleach bypass',fa:'بلیچ بای‌پس',steps:[{kind:'grade',params:{saturation:.25,contrast:1.5}}]},
 {en:'Golden hour',fa:'ساعت طلایی',steps:[{kind:'grade',params:{temperature:.42,highlights:.15,vibrance:.2}},{kind:'glow',amount:.4}]},
 {en:'Cold night',fa:'شب سرد',steps:[{kind:'grade',params:{exposure:-.55,temperature:-.45,saturation:.75}},{kind:'vignette',amount:.45}]},
 {en:'Sepia',fa:'سپیا',steps:[{kind:'tint',from:'#201208',to:'#f4d6aa',params:{strength:1}}]},
 {en:'Noir',fa:'نوآر',steps:[{kind:'grade',params:{saturation:0,contrast:1.5}},{kind:'vignette'}]},
 {en:'Pastel',fa:'پاستلی',steps:[{kind:'grade',params:{saturation:.65,contrast:.8,blacks:.1,exposure:.15}}]},
 {en:'Comic book',fa:'کمیک‌بوک',steps:[{kind:'grade',params:{saturation:1.5}},{kind:'cartoon'},{kind:'halftone',amount:.18}]},
 {en:'Cel animation',fa:'انیمیشن سل‌شید',steps:[{kind:'cartoon',params:{levels:8,smooth:.9,edge:.08,ink:.8}}]},
 {en:'Pencil sketch',fa:'طراحی مدادی',steps:[{kind:'edges'}]},
 {en:'Retro television',fa:'تلویزیون قدیمی',steps:[{kind:'chromatic'},{kind:'scanlines'},{kind:'grain',amount:.35}]},
 {en:'Dream glow',fa:'درخشش رؤیایی',steps:[{kind:'glow'},{kind:'grade',params:{contrast:.9,saturation:1.15}}]},
 {en:'Infrared monochrome',fa:'سیاه‌وسفید مادون‌قرمز',steps:[{kind:'mixer',params:{rr:.15,rg:1.1,rb:-.25,gr:.15,gg:1.1,gb:-.25,br:.15,bg:1.1,bb:-.25}},{kind:'grade',params:{contrast:1.2}}]},
 {en:'Faded matte',fa:'مات محو',steps:[{kind:'curves',params:{black:.1,shadow:.28,mid:.52,high:.72,white:.94}},{kind:'grain',amount:.25}]},
 {en:'Neon poster',fa:'پوستر نئونی',steps:[{kind:'grade',params:{contrast:1.4,saturation:2.1}},{kind:'solarize',amount:.45},{kind:'glow',amount:.5}]},
 {en:'Fisheye look',fa:'حالت چشم‌ماهی',steps:[{kind:'lens',params:{distortion:.55,scale:1.15}},{kind:'vignette',amount:.65}]},
 {en:'Speed zoom',fa:'زوم سرعتی',steps:[{kind:'zoom',params:{distance:.2}},{kind:'chromatic',amount:.6}]},
 {en:'Pop art',fa:'پاپ آرت',steps:[{kind:'grade',params:{saturation:2,contrast:1.2}},{kind:'poster',params:{levels:4}}]},
 {en:'Soft portrait',fa:'پرتره نرم',steps:[{kind:'grade',params:{contrast:.9,temperature:.1,saturation:.92}},{kind:'glow',amount:.15}]},
 {en:'Ocean blue',fa:'آبی اقیانوس',steps:[{kind:'grade',params:{temperature:-.3,saturation:1.2}},{kind:'tint',from:'#10284c',to:'#c1efff',amount:.25}]},
 {en:'Desert dust',fa:'غبار کویر',steps:[{kind:'grade',params:{temperature:.34,saturation:.75,blacks:.07}},{kind:'grain',amount:.18}]},
 {en:'Silver screen',fa:'پرده نقره‌ای',steps:[{kind:'grade',params:{saturation:0,contrast:1.28,highlights:.12}},{kind:'grain',amount:.2}]},
 {en:'Forest emerald',fa:'جنگل زمردی',steps:[{kind:'grade',params:{green:1.1,saturation:1.15,contrast:1.07}},{kind:'tint',from:'#102e28',to:'#e0f5ca',amount:.2}]},
 {en:'Rose gold',fa:'رزگلد',steps:[{kind:'grade',params:{temperature:.12,tint:.24,contrast:.94}},{kind:'tint',from:'#593c56',to:'#ffdaa8',amount:.3}]},
 {en:'High-key studio',fa:'استودیوی روشن',steps:[{kind:'grade',params:{exposure:.45,shadows:.3,contrast:.85,saturation:.9}}]},
 {en:'Low-key drama',fa:'درام کم‌نور',steps:[{kind:'grade',params:{exposure:-.35,contrast:1.35,shadows:-.2}},{kind:'vignette',amount:.4}]},
 {en:'Copper cyan',fa:'مسی و فیروزه‌ای',steps:[{kind:'tint',from:'#16444d',to:'#e4a77b',amount:.55},{kind:'grade',params:{contrast:1.12}}]},
 {en:'Newsprint',fa:'چاپ روزنامه',steps:[{kind:'grade',params:{saturation:0,contrast:1.18}},{kind:'halftone',amount:.55}]},
 {en:'Candy colors',fa:'رنگ‌های آبنباتی',steps:[{kind:'grade',params:{saturation:1.65,blacks:.08,contrast:.88}},{kind:'poster',params:{levels:12},amount:.35}]},
 {en:'Ink wash',fa:'مرکب و آب',steps:[{kind:'grade',params:{saturation:0,contrast:1.1}},{kind:'edges',amount:.65}]},

];
export function presetEffects(preset:typeof presets[number]){return preset.steps.map(s=>{const base=createEffect(s.kind);return normalizeEffect({...base,...s,params:{...base.params,...s.params}});});}
