import {PitchStretch} from './pitch-stretch';
import {Input,BlobSource,ALL_FORMATS,AudioSampleSink,AudioSample,AudioSampleSource} from 'mediabunny';
import {audioSpans,gainAt} from './layers';
import type {Asset,Project} from './project';
export const RATE=48000;
type Span=ReturnType<typeof audioSpans>[number];
class Reader {
 private input:Input;private iterator?:AsyncIterator<AudioSample>;private sample?:AudioSample;private left?:Float32Array;private right?:Float32Array;private previous=-Infinity;private ended=false;
 constructor(private span:Span){this.input=new Input({source:new BlobSource(span.asset.file),formats:ALL_FORMATS});}
 private async reset(time:number){this.sample?.close();this.sample=undefined;await this.iterator?.return?.();this.ended=false;const track=await this.input.getPrimaryAudioTrack();if(!track||!await track.canDecode())throw Error(`Unsupported audio: ${this.span.asset.file.name}`);this.iterator=new AudioSampleSink(track).samples(time,this.span.asset.origin+this.span.asset.duration)[Symbol.asyncIterator]();}
 private async advance(){this.sample?.close();this.sample=undefined;const item=await this.iterator!.next();if(item.done){this.ended=true;return;}const s=this.sample=item.value;this.left=new Float32Array(s.numberOfFrames);this.right=new Float32Array(s.numberOfFrames);s.copyTo(this.left,{planeIndex:0,format:'f32-planar'});if(s.numberOfChannels>1)s.copyTo(this.right,{planeIndex:1,format:'f32-planar'});else this.right.set(this.left);}
 async add(buffer:Float32Array,first:number){const l=this.span;const start=Math.max(first,Math.ceil(l.start*RATE)),end=Math.min(first+buffer.length/2,Math.ceil(l.end*RATE));if(end<=start)return;
  for(let i=start;i<end;i++){const elapsed=i/RATE-l.start,raw=l.inPoint+elapsed*l.speed,source=l.asset.origin+(l.loop?raw%l.asset.duration:raw);if(!l.loop&&raw>=l.asset.duration)break;if(!this.iterator||source<this.previous)await this.reset(source);this.previous=source;
   if(!this.sample&&!this.ended)await this.advance();while(this.sample&&source>=this.sample.timestamp+this.sample.duration&&!this.ended)await this.advance();const s=this.sample;if(!s||source<s.timestamp)continue;
   const ix=Math.max(0,Math.min(s.numberOfFrames-1,(source-s.timestamp)*s.sampleRate)),a=Math.floor(ix),b=Math.min(a+1,s.numberOfFrames-1),f=ix-a,gain=(l.layer?gainAt(l.layer,elapsed+(l.keyOffset??0)):l.volume)*Math.min(1,l.fadeIn?elapsed/l.fadeIn:1,l.fadeOut?(l.end-i/RATE)/l.fadeOut:1);const j=(i-first)*2;buffer[j]=buffer[j]!+(this.left![a]!*(1-f)+this.left![b]!*f)*gain;buffer[j+1]=buffer[j+1]!+(this.right![a]!*(1-f)+this.right![b]!*f)*gain;
  }
 }
 async close(){this.sample?.close();this.sample=undefined;try{await this.iterator?.return?.();}finally{this.input.dispose();}}
}
// The source window retains only the overlapping grains and decoder chunks.
class PitchReader{
 private reader:Reader;private stretch:PitchStretch;private cache=new Float32Array(0);private cacheStart=0;private fetched=0;private inputFrames:number;
 constructor(private span:Span){this.inputFrames=Math.round((span.end-span.start)*span.speed*RATE);this.reader=new Reader({...span,start:0,end:this.inputFrames/RATE,speed:1,volume:1,fadeIn:0,fadeOut:0,layer:undefined});this.stretch=new PitchStretch(RATE,span.speed,(start,frames)=>this.window(start,frames));}
 private async window(start:number,frames:number){if(start<this.cacheStart)throw Error('Pitch source window moved backwards');const end=start+frames;if(start>this.fetched){this.cache=new Float32Array(0);this.cacheStart=this.fetched=start;}else if(start>this.cacheStart){this.cache=this.cache.slice((start-this.cacheStart)*2);this.cacheStart=start;}if(end>this.fetched){const extra=new Float32Array((end-this.fetched)*2);if(this.fetched<this.inputFrames)await this.reader.add(extra,this.fetched);const merged=new Float32Array(this.cache.length+extra.length);merged.set(this.cache);merged.set(extra,this.cache.length);this.cache=merged;this.fetched=end;}return this.cache.slice(0,frames*2);}
 async add(buffer:Float32Array,first:number){const l=this.span,start=Math.max(first,Math.ceil(l.start*RATE)),end=Math.min(first+buffer.length/2,Math.ceil(l.end*RATE));if(end<=start)return;const data=await this.stretch.read(end-start);for(let i=start;i<end;i++){const elapsed=i/RATE-l.start,gain=l.volume*Math.min(1,l.fadeIn?elapsed/l.fadeIn:1,l.fadeOut?(l.end-i/RATE)/l.fadeOut:1),j=(i-first)*2,k=(i-start)*2;buffer[j]=buffer[j]!+data[k]!*gain;buffer[j+1]=buffer[j+1]!+data[k+1]!*gain;}}
 async close(){await this.reader.close();}
}
export async function mixAudio(p:Project,assets:Asset[],out:AudioSampleSource,length:number){
 const spans=audioSpans(p,assets),active=new Map<Span,Reader|PitchReader>();try{for(let first=0;first<Math.round(length*RATE);first+=4096){const n=Math.min(4096,Math.round(length*RATE)-first),buffer=new Float32Array(n*2);for(const [s,r] of active)if(s.end<=first/RATE){active.delete(s);await r.close();}for(const s of spans){if(s.start>=(first+n)/RATE||s.end<=first/RATE)continue;let reader=active.get(s);if(!reader){reader=p.preservePitch&&s.speed!==1&&!s.loop?new PitchReader(s):new Reader(s);active.set(s,reader);}await reader.add(buffer,first);}for(let j=0;j<buffer.length;j++)buffer[j]=Math.max(-1,Math.min(1,buffer[j]!));const sample=new AudioSample({data:buffer,format:'f32',numberOfChannels:2,sampleRate:RATE,timestamp:first/RATE});try{await out.add(sample);}finally{sample.close();}}}finally{await Promise.all([...active.values()].map(r=>r.close()));}
}
