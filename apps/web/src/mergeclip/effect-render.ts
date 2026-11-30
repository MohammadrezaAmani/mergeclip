import {normalizeEffect,effectAmount,validateCube,unit,type Cube,type Effect} from './effect-model.ts';
type Pixels=Uint8ClampedArray;
type EffectContext=CanvasRenderingContext2D|OffscreenCanvasRenderingContext2D;
const rgb=(hex:string)=>[parseInt(hex.slice(1,3),16)/255,parseInt(hex.slice(3,5),16)/255,parseInt(hex.slice(5,7),16)/255] as const;
const lum=(r:number,g:number,b:number)=>.2126*r+.7152*g+.0722*b;
const mix=(a:number,b:number,t:number)=>a+(b-a)*t;
const smooth=(x:number)=>{x=unit(x);return x*x*(3-2*x);};
function hue(r:number,g:number,b:number,max:number,min:number){const d=max-min;if(!d)return 0;return ((max===r?(g-b)/d:max===g?(b-r)/d+2:(r-g)/d+4)+6)%6*60;}
function hslChannel(h:number,s:number,l:number,n:number){const k=(n+h/30)%12;return l-s*Math.min(l,1-l)*Math.max(-1,Math.min(k-3,9-k,1));}
function hsvChannel(h:number,s:number,v:number,n:number){const k=(n+h/60)%6;return v-v*s*Math.max(0,Math.min(k,4-k,1));}
// Adobe .cube red-fastest layout, tetrahedral interpolation (six tetrahedra).
export function sampleCube(c:Cube,r:number,g:number,b:number,out:Float64Array){const n=c.size-1,rx=unit((r-c.min[0])/(c.max[0]-c.min[0]))*n,gy=unit((g-c.min[1])/(c.max[1]-c.min[1]))*n,bz=unit((b-c.min[2])/(c.max[2]-c.min[2]))*n;
 const x=Math.min(n-1,Math.floor(rx)),y=Math.min(n-1,Math.floor(gy)),z=Math.min(n-1,Math.floor(bz)),a=rx-x,d=gy-y,e=bz-z,s=3,t=c.size*3,u=c.size*t,base=x*s+y*t+z*u;
 let i1:number,i2:number,w1:number,w2:number,w3:number;
 if(a>=d){if(d>=e){i1=s;i2=s+t;w1=a;w2=d;w3=e;}else if(a>=e){i1=s;i2=s+u;w1=a;w2=e;w3=d;}else{i1=u;i2=u+s;w1=e;w2=a;w3=d;}}else if(a>=e){i1=t;i2=t+s;w1=d;w2=a;w3=e;}else if(d>=e){i1=t;i2=t+u;w1=d;w2=e;w3=a;}else{i1=u;i2=u+t;w1=e;w2=d;w3=a;}
 for(let k=0;k<3;k++){const i=base+k,v=c.data[i]!,j=c.data[i+i1]!,l=c.data[i+i2]!,m=c.data[i+s+t+u]!;out[k]=v+(j-v)*w1+(l-j)*w2+(m-l)*w3;}}
/** Fast exact CPU kernels: tone-only operations use three 256-entry tables; the
 * grade and hue selectors hoist all parameters out of the inner loop. */
function fastPoint(data:Pixels,w:number,h:number,e:Effect,a:number,time:number):boolean{
 const p=e.params,kind=e.kind;
 const tone=(i:number)=>{const x=i/255,linear=x<=.04045?x/12.92:((x+.055)/1.055)**2.4,ev=unit(linear*2**p.exposure!),v=ev<=.0031308?ev*12.92:1.055*ev**(1/2.4)-.055;return unit(((v+p.shadows!*4*v*(1-v)*(1-v)+p.highlights!*4*v*v*(1-v)+p.blacks!*(1-v)+p.whites!*v)-.5)*p.contrast!+.5)**(1/p.gamma!);};
 if(kind==='grade'||kind==='curves'||kind==='lift'||kind==='poster'||kind==='invert'||kind==='solarize'){
  const tables=[new Float64Array(256),new Float64Array(256),new Float64Array(256)],curve=[p.black,p.shadow,p.mid,p.high,p.white],gains=[(p.red??1)*(1+.25*(p.temperature??0)),(p.green??1)*(1+.2*(p.tint??0)),(p.blue??1)*(1-.25*(p.temperature??0))],channels=['r','g','b'],levels=Math.max(1,Math.round(p.levels??2)-1);
  const direct=kind!=='grade'||p.saturation===1&&p.vibrance===0;
  for(let i=0;i<256;i++){const x=i/255,t=kind==='grade'?tone(i):0;for(let c=0;c<3;c++){let v=x;const ch=channels[c]!;switch(kind){case 'grade':v=t*gains[c]!;break;case 'curves':{const z=x*4,k=Math.min(3,Math.floor(z));v=mix(curve[k]!,curve[k+1]!,z-k)+p[ch]!*4*x*(1-x);break;}case 'lift':v=unit(unit(x+p[ch+'Lift']!*(1-x))**(1/p[ch+'Gamma']!)*p[ch+'Gain']!);break;case 'poster':v=Math.round(x*levels)/levels;break;case 'invert':v=1-x;break;case 'solarize':v=x>p.threshold!?1-x:x;break;}tables[c]![i]=direct?mix(i,unit(v)*255,a):v;}}
  const rT=tables[0]!,gT=tables[1]!,bT=tables[2]!;
  if(direct){for(let i=0;i<data.length;i+=4){if(!data[i+3])continue;data[i]=rT[data[i]!]!;data[i+1]=gT[data[i+1]!]!;data[i+2]=bT[data[i+2]!]!;}}
  else {const saturation=p.saturation!,vibrance=p.vibrance!;for(let i=0;i<data.length;i+=4){if(!data[i+3])continue;const r=rT[data[i]!]!,g=gT[data[i+1]!]!,b=bT[data[i+2]!]!,grey=lum(r,g,b),s=saturation*(1+vibrance*(1-unit(Math.max(r,g,b)-Math.min(r,g,b))));data[i]=mix(data[i]!,unit(mix(grey,r,s))*255,a);data[i+1]=mix(data[i+1]!,unit(mix(grey,g,s))*255,a);data[i+2]=mix(data[i+2]!,unit(mix(grey,b,s))*255,a);}}return true;
 }
 if(kind==='replace'||kind==='selective'||kind==='isolate'){
  const from=rgb(e.from!),to=rgb(e.to!),fv=Math.max(...from),tv=Math.max(...to),ts=tv?1-Math.min(...to)/tv:0,fh=hue(...from,fv,Math.min(...from)),th=hue(...to,tv,Math.min(...to)),useRGB=e.match==='rgb'&&kind!=='isolate',tol=useRGB?p.distance!:p.tolerance!,soft=tol*p.softness!,minSat=p.minSat!,minValue=p.minValue??0,preserve=p.preserve??1,shift=p.hue??0,saturation=p.saturation??1,lightness=p.light??0,background=p.background??0;
  for(let i=0;i<data.length;i+=4){if(!data[i+3])continue;const r=data[i]!/255,g=data[i+1]!/255,b=data[i+2]!/255,v=Math.max(r,g,b),min=Math.min(r,g,b),s=v?(v-min)/v:0;let h0=0,weight=0;
   if(useRGB){const dr=r-from[0],dg=g-from[1],db=b-from[2],d2=(dr*dr+dg*dg+db*db)/3;if(d2<=tol*tol){const d=Math.sqrt(d2);weight=soft?smooth((tol-d)/soft):1;h0=hue(r,g,b,v,min);}}
   else if(s>=minSat&&v>=minValue&&s!==0){h0=hue(r,g,b,v,min);const d=Math.abs((h0-fh+540)%360-180);if(d<=tol)weight=soft?smooth((tol-d)/soft):1;}
   let rr:number,gg:number,bb:number,f=a*weight;if(kind==='isolate'){const l=lum(r,g,b),keep=mix(background,1,weight);rr=mix(l,r,keep);gg=mix(l,g,keep);bb=mix(l,b,keep);f=a;}else if(!weight)continue;else if(kind==='replace'){const v1=mix(tv,fv>.001?unit(tv*v/fv):tv,preserve);rr=hsvChannel(th,ts,v1,5);gg=hsvChannel(th,ts,v1,3);bb=hsvChannel(th,ts,v1,1);}else{const l=(v+min)/2,sat=v===min?0:(v-min)/(1-Math.abs(2*l-1)),h1=(h0+shift+360)%360,s1=unit(sat*saturation),l1=unit(l+lightness);rr=hslChannel(h1,s1,l1,0);gg=hslChannel(h1,s1,l1,8);bb=hslChannel(h1,s1,l1,4);}
   data[i]=mix(data[i]!,unit(rr)*255,f);data[i+1]=mix(data[i+1]!,unit(gg)*255,f);data[i+2]=mix(data[i+2]!,unit(bb)*255,f);
  }return true;
 }
 if(kind==='grain') {const strength=p.strength!,block=Math.max(1,Math.round(Math.min(w,h)*p.size!/100)),frame=Math.imul(Math.floor(time*30)+1,83492791),cols=Math.ceil(w/block),noise=new Float64Array(cols);for(let y=0;y<h;y++){if(y%block===0){const row=Math.imul(Math.floor(y/block)+1,19349663);for(let x=0;x<cols;x++){let hash=Math.imul(x+1,73856093)^row^frame;hash=Math.imul(hash^(hash>>>16),0x45d9f3b);noise[x]=((hash>>>0)/4294967295*2-1)*strength*255;}}for(let x=0;x<w;x++){const i=(y*w+x)*4;if(!data[i+3])continue;const v=noise[Math.floor(x/block)]!;for(let c=0;c<3;c++){const value=data[i+c]!;data[i+c]=mix(value,Math.max(0,Math.min(255,value+v)),a);}}}return true;}
 if(kind==='scanlines'){const spacing=Math.max(2,Math.round(h*p.spacing!/100)),factor=1-p.strength!*a;for(let y=0;y<h;y++)if(y%spacing>=spacing/2)for(let x=0;x<w;x++){const i=(y*w+x)*4;if(!data[i+3])continue;data[i]=data[i]!*factor;data[i+1]=data[i+1]!*factor;data[i+2]=data[i+2]!*factor;}return true;}
 return false;
}
export class EffectWorkspace {
 private original:Pixels=new Uint8ClampedArray();private scratch:Float32Array=new Float32Array();private blurred:Pixels=new Uint8ClampedArray();private highlight:Pixels=new Uint8ClampedArray();private readonly sample=new Float64Array(3);private validated=new WeakSet<Cube>();
 private buffers(n:number,blur:boolean,glow:boolean){if(this.original.length!==n)this.original=new Uint8ClampedArray(n);if(blur&&this.blurred.length!==n){this.blurred=new Uint8ClampedArray(n);this.scratch=new Float32Array(n);}if(glow&&this.highlight.length!==n)this.highlight=new Uint8ClampedArray(n);}
 /** Separable sliding-window blur: O(width*height), independent of radius. */
 private box(src:Pixels,dst:Pixels,w:number,h:number,r:number){const t=this.scratch,count=2*r+1;
 let opaque=true;for(let i=3;i<src.length;i+=4)if(src[i]!==255){opaque=false;break;}
 if(opaque){for(let y=0;y<h;y++){const row=y*w;for(let c=0;c<3;c++){let sum=0;for(let k=-r;k<=r;k++)sum+=src[(row+Math.max(0,Math.min(w-1,k)))*4+c]!;for(let x=0;x<w;x++){t[(row+x)*4+c]=sum/count;sum+=src[(row+Math.min(w-1,x+r+1))*4+c]!-src[(row+Math.max(0,x-r))*4+c]!;}}}for(let x=0;x<w;x++)for(let c=0;c<3;c++){let sum=0;for(let k=-r;k<=r;k++)sum+=t[(Math.max(0,Math.min(h-1,k))*w+x)*4+c]!;for(let y=0;y<h;y++){dst[(y*w+x)*4+c]=sum/count;sum+=t[(Math.min(h-1,y+r+1)*w+x)*4+c]!-t[(Math.max(0,y-r)*w+x)*4+c]!;}}return;}

 // Accumulate premultiplied RGB and alpha separately so transparent letterbox pixels do not darken the image.
 for(let y=0;y<h;y++){const row=y*w;for(let c=0;c<4;c++){const value=(x:number)=>{const i=(row+Math.max(0,Math.min(w-1,x)))*4;return c===3?src[i+3]!:src[i+c]!*src[i+3]!/255;};let sum=0;for(let k=-r;k<=r;k++)sum+=value(k);for(let x=0;x<w;x++){t[(row+x)*4+c]=sum/count;sum+=value(x+r+1)-value(x-r);}}}
 for(let x=0;x<w;x++)for(let c=0;c<4;c++){let sum=0;for(let k=-r;k<=r;k++)sum+=t[(Math.max(0,Math.min(h-1,k))*w+x)*4+c]!;for(let y=0;y<h;y++){dst[(y*w+x)*4+c]=sum/count;sum+=t[(Math.min(h-1,y+r+1)*w+x)*4+c]!-t[(Math.max(0,y-r)*w+x)*4+c]!;}}
 for(let i=0;i<dst.length;i+=4){const alpha=dst[i+3]!;if(alpha)for(let c=0;c<3;c++)dst[i+c]=dst[i+c]!*255/alpha;}}

 private neighborhood(data:Pixels,w:number,h:number,e:Effect,a:number){const src=this.original,p=e.params,kind=e.kind,threshold=(kind==='denoise'?p.threshold!:.18)*255,levels=Math.max(1,Math.round(p.levels??2)-1),strength=kind==='cartoon'?p.smooth!:p.strength??0,edgeThreshold=p.edge??.12,inkStrength=p.ink??0,sketchThreshold=p.threshold??.1,sketchGain=p.gain??1;for(let y=0;y<h;y++){const top=Math.max(0,y-1)*w,mid=y*w,bottom=Math.min(h-1,y+1)*w;for(let x=0;x<w;x++){const i=(mid+x)*4;if(!src[i+3])continue;const r=src[i]!,g=src[i+1]!,b=src[i+2]!,l=lum(r,g,b),left=Math.max(0,x-1),right=Math.min(w-1,x+1);let sr=r,sg=g,sb=b,n=1,edge=0;for(let dy=0;dy<3;dy++){const row=dy===0?top:dy===1?mid:bottom;for(let dx=0;dx<3;dx++){if(dx===1&&dy===1)continue;const j=(row+(dx===0?left:dx===1?x:right))*4;if(!src[j+3])continue;const rr=src[j]!,gg=src[j+1]!,bb=src[j+2]!,dist=Math.max(Math.abs(rr-r),Math.abs(gg-g),Math.abs(bb-b));if(kind!=='denoise')edge=Math.max(edge,Math.abs(l-lum(rr,gg,bb)),dist*.5);if(kind!=='edges'&&dist<=threshold){sr+=rr;sg+=gg;sb+=bb;n++;}}}let rr:number,gg:number,bb:number;if(kind==='edges'){rr=gg=bb=(1-unit((edge/255-sketchThreshold)*sketchGain))*255;}else{rr=mix(r,sr/n,strength);gg=mix(g,sg/n,strength);bb=mix(b,sb/n,strength);if(kind==='cartoon'){const ink=1-smooth((edge/255-edgeThreshold)/Math.max(.02,edgeThreshold))*inkStrength;rr=Math.round(rr/255*levels)/levels*ink*255;gg=Math.round(gg/255*levels)/levels*ink*255;bb=Math.round(bb/255*levels)/levels*ink*255;}}data[i]=mix(r,rr,a);data[i+1]=mix(g,gg,a);data[i+2]=mix(b,bb,a);}}}
 apply(data:Pixels,w:number,h:number,stack:readonly Effect[],time=0){if(!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||data.length!==w*h*4)throw Error('Invalid pixel buffer');
 for(const raw of stack){if(!raw.enabled)continue;const e=normalizeEffect(raw,false);if(e.kind==='lut'&&e.cube&&!this.validated.has(e.cube)){validateCube(e.cube);this.validated.add(e.cube);}const a=effectAmount(e,time);if(a===0||e.kind==='lut'&&!e.cube)continue;if(fastPoint(data,w,h,e,a,time))continue;const p=(k:string)=>e!.params[k]!,kind=e.kind,side=Math.min(w,h),radius=(k:string)=>Math.max(1,Math.round(side*p(k)/100));
 const spatial=['cartoon','edges','blur','sharpen','denoise','pixelate','glow','chromatic','halftone','lens','directional','zoom'].includes(kind);
 if(spatial){this.buffers(data.length,kind==='blur'||kind==='sharpen'||kind==='glow',kind==='glow');this.original.set(data);if(kind==='blur'||kind==='sharpen')this.box(this.original,this.blurred,w,h,radius('radius'));if(kind==='glow'){for(let i=0;i<data.length;i+=4){const v=lum(data[i]!,data[i+1]!,data[i+2]!)/255,f=smooth((v-p('threshold'))/Math.max(.001,1-p('threshold')));for(let j=0;j<3;j++)this.highlight[i+j]=data[i+j]!*f;this.highlight[i+3]=data[i+3]!;}this.box(this.highlight,this.blurred,w,h,radius('radius'));}}
 if(kind==='cartoon'||kind==='denoise'||kind==='edges'){this.neighborhood(data,w,h,e,a);continue;}
 const from=rgb(e.from!),to=rgb(e.to!),fh=hue(...from,Math.max(...from),Math.min(...from));
 const block=kind==='pixelate'||kind==='halftone'?radius('size'):1,shift=kind==='chromatic'?Math.round(w*p('shift')/100):0;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=(y*w+x)*4;if(!data[i+3])continue;let r=data[i]!/255,g=data[i+1]!/255,b=data[i+2]!/255;const l=lum(r,g,b);let alpha=data[i+3]!;
 switch(kind){
 case 'tint':{const q=unit(l+p('balance'));r=mix(r,mix(from[0],to[0],q),p('strength'));g=mix(g,mix(from[1],to[1],q),p('strength'));b=mix(b,mix(from[2],to[2],q),p('strength'));break;}
 case 'mixer':{const rr=r*p('rr')+g*p('rg')+b*p('rb'),gg=r*p('gr')+g*p('gg')+b*p('gb'),bb=r*p('br')+g*p('bg')+b*p('bb');r=rr;g=gg;b=bb;break;}
 case 'chroma':{const v=Math.max(r,g,b),min=Math.min(r,g,b),s=v?(v-min)/v:0,h0=hue(r,g,b,v,min),d=Math.abs((h0-fh+540)%360-180),tol=p('tolerance'),soft=tol*p('softness');const weight=s<p('minSat')||s===0||d>tol?0:soft?smooth((tol-d)/soft):1;alpha*=1-weight;const spill=p('spill')*Math.max(weight*.5,smooth(1-d/Math.min(180,tol*2)));const dominant=Math.max(...from);if(dominant===from[1]&&from[1]>Math.max(from[0],from[2]))g=mix(g,Math.min(g,Math.max(r,b)),spill);else if(dominant===from[2]&&from[2]>Math.max(from[0],from[1]))b=mix(b,Math.min(b,Math.max(r,g)),spill);else if(dominant===from[0]&&from[0]>Math.max(from[1],from[2]))r=mix(r,Math.min(r,Math.max(g,b)),spill);break;}
 case 'lumaKey':{const value=p('invert')?1-l:l;alpha*=smooth((value-p('threshold'))/p('softness'));break;}
 case 'lut':sampleCube(e.cube!,r,g,b,this.sample);r=this.sample[0]!;g=this.sample[1]!;b=this.sample[2]!;break;
 case 'threshold':r=g=b=l>=p('threshold')?1:0;break;
 case 'blur':r=this.blurred[i]!/255;g=this.blurred[i+1]!/255;b=this.blurred[i+2]!/255;break;
 case 'sharpen':r+=p('strength')*(r-this.blurred[i]!/255);g+=p('strength')*(g-this.blurred[i+1]!/255);b+=p('strength')*(b-this.blurred[i+2]!/255);break;
 case 'glow':r+=this.blurred[i]!/255*p('strength');g+=this.blurred[i+1]!/255*p('strength');b+=this.blurred[i+2]!/255*p('strength');break;
 case 'pixelate':{const j=(Math.min(h-1,Math.floor(y/block)*block+Math.floor(block/2))*w+Math.min(w-1,Math.floor(x/block)*block+Math.floor(block/2)))*4;if(this.original[j+3]){r=this.original[j]!/255;g=this.original[j+1]!/255;b=this.original[j+2]!/255;}break;}
 case 'halftone':{const cx=Math.min(w-1,Math.floor(x/block)*block+Math.floor(block/2)),cy=Math.min(h-1,Math.floor(y/block)*block+Math.floor(block/2)),j=(cy*w+cx)*4,grey=lum(this.original[j]!,this.original[j+1]!,this.original[j+2]!)/255,dist=Math.hypot(x-cx,y-cy)/block;r=g=b=dist<Math.sqrt(1-grey)*.7?0:1;break;}
 case 'vignette':{const dist=Math.hypot((x+.5)/w*2-1,(y+.5)/h*2-1)/Math.SQRT2,f=1-p('strength')*smooth((dist-p('radius'))/p('softness'));r*=f;g*=f;b*=f;break;}
 case 'lens':{const nx=(x+.5)/w*2-1,ny=(y+.5)/h*2-1,f=(1+p('distortion')*(nx*nx+ny*ny)/2)/p('scale'),sx=(nx*f+1)*w/2-.5,sy=(ny*f+1)*h/2-.5;if(sx<0||sx>w-1||sy<0||sy>h-1){alpha=0;break;}const x0=Math.floor(sx),y0=Math.floor(sy),fx=sx-x0,fy=sy-y0,j=(y0*w+x0)*4,k=(y0*w+Math.min(w-1,x0+1))*4,m=(Math.min(h-1,y0+1)*w+x0)*4,n=(Math.min(h-1,y0+1)*w+Math.min(w-1,x0+1))*4;const read=(c:number)=>mix(mix(this.original[j+c]!,this.original[k+c]!,fx),mix(this.original[m+c]!,this.original[n+c]!,fx),fy);r=read(0)/255;g=read(1)/255;b=read(2)/255;alpha=read(3);break;}
 case 'directional':case 'zoom':{let sr=0,sg=0,sb=0,count=0;const samples=Math.round(p('samples')),angle=kind==='directional'?p('angle')*Math.PI/180:0,dx=kind==='directional'?Math.cos(angle)*side*p('distance')/100:(x-p('cx')*w)*p('distance'),dy=kind==='directional'?Math.sin(angle)*side*p('distance')/100:(y-p('cy')*h)*p('distance');for(let k=0;k<samples;k++){const q=k/(samples-1)-(kind==='directional'?.5:1),sx=Math.max(0,Math.min(w-1,Math.round(x+dx*q))),sy=Math.max(0,Math.min(h-1,Math.round(y+dy*q))),j=(sy*w+sx)*4,weight=this.original[j+3]!/255;sr+=this.original[j]!*weight;sg+=this.original[j+1]!*weight;sb+=this.original[j+2]!*weight;count+=weight;}if(count){r=sr/count/255;g=sg/count/255;b=sb/count/255;}break;}
 case 'chromatic':{const left=(y*w+Math.max(0,x-shift))*4,right=(y*w+Math.min(w-1,x+shift))*4;if(this.original[left+3])r=this.original[left]!/255;if(this.original[right+3])b=this.original[right+2]!/255;break;}
 }
 data[i]=mix(data[i]!,unit(r)*255,a);data[i+1]=mix(data[i+1]!,unit(g)*255,a);data[i+2]=mix(data[i+2]!,unit(b)*255,a);data[i+3]=mix(data[i+3]!,alpha,a);
 }
 }
 }
}

export class VisualEffectSurface {
 private canvas?:OffscreenCanvas|HTMLCanvasElement;private ctx?:EffectContext;private workspace=new EffectWorkspace();
 render(image:CanvasImageSource,width:number,height:number,stack:readonly Effect[],time:number):CanvasImageSource {
  if(!stack.some(e=>e.enabled&&effectAmount(e,time)>0&&(e.kind!=='lut'||e.cube)))return image;
  if(!this.canvas){this.canvas=typeof OffscreenCanvas!=='undefined'?new OffscreenCanvas(width,height):document.createElement('canvas');this.ctx=this.canvas.getContext('2d',{willReadFrequently:true}) as EffectContext|null??undefined;}
  const c=this.canvas,ctx=this.ctx;if(!ctx)throw Error('Effect canvas unavailable');if(c.width!==width)c.width=width;if(c.height!==height)c.height=height;ctx.clearRect(0,0,width,height);ctx.drawImage(image,0,0,width,height);const pixels=ctx.getImageData(0,0,width,height);this.workspace.apply(pixels.data,width,height,stack,time);ctx.putImageData(pixels,0,0);return c;
 }
}
