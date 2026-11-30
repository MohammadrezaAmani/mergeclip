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
export async function mixAudio(p:Project,assets:Asset[],out:AudioSampleSource,length:number){
 const spans=audioSpans(p,assets),active=new Map<Span,Reader>();try{for(let first=0;first<Math.round(length*RATE);first+=4096){const n=Math.min(4096,Math.round(length*RATE)-first),buffer=new Float32Array(n*2);for(const [s,r] of active)if(s.end<=first/RATE){active.delete(s);await r.close();}for(const s of spans){if(s.start>=(first+n)/RATE||s.end<=first/RATE)continue;let reader=active.get(s);if(!reader){reader=new Reader(s);active.set(s,reader);}await reader.add(buffer,first);}for(let j=0;j<buffer.length;j++)buffer[j]=Math.max(-1,Math.min(1,buffer[j]!));const sample=new AudioSample({data:buffer,format:'f32',numberOfChannels:2,sampleRate:RATE,timestamp:first/RATE});try{await out.add(sample);}finally{sample.close();}}}finally{await Promise.all([...active.values()].map(r=>r.close()));}
}
