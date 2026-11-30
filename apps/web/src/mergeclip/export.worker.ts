import {MotionInterpolator} from './motion-render';
import {renderAnnotations} from './annotation-render';
import {encoding,videoCodec,allowedCodec,bitBudget} from './encoding';
import {remuxOriginal} from './remux';
import {QUALITY_LOW,QUALITY_MEDIUM,QUALITY_HIGH,QUALITY_VERY_HIGH} from 'mediabunny';
import {loadFonts} from './fonts';
import { Input, BlobSource, ALL_FORMATS, CanvasSink, CanvasSource, AudioSampleSource, Output, BufferTarget, Mp4OutputFormat, WebMOutputFormat, canEncodeVideo, canEncodeAudio } from 'mediabunny';
import { duration, total, type Project, type Asset } from './project';
import { renderFrame,renderSubtitles } from './render';
import {mixAudio,RATE} from "./audio-mix";
import {audioSpans,privacyEffectConflict} from "./layers";
import {LayerRenderer} from "./compositor";
const send=(data:unknown,transfer:Transferable[]=[])=>{(self as unknown as {postMessage:(data:unknown,transfer:Transferable[])=>void}).postMessage(data,transfer);};
async function run(project:Project,assets:Asset[]){
  if(project.fonts?.length){const fonts=(self as unknown as {fonts?:FontFaceSet}).fonts;if(!fonts)throw Error('Custom font rendering is unavailable in this browser worker');await loadFonts(project.fonts,fonts);}
  if(!project.clips.length)throw Error('No clips');
  if(project.motionInterpolation&&project.layers?.some(l=>l.enabled&&l.tracking?.privacy))throw Error('Disable motion interpolation when privacy tracking is active.');
  if(privacyEffectConflict(project))throw Error('Spatial effects can move a tracked face outside its privacy cover. Disable the conflicting effects before export.');
  const {width,height,fps,format}=project,settings=encoding(project);
  const codec=videoCodec(project),audioCodec=format==='mp4'?'aac':'opus';
  if(!allowedCodec(format,settings.codec))throw Error('Codec incompatible with output container');
  const hasAudio=!settings.mute&&audioSpans(project,assets).length>0;
  const budget=bitBudget(project,hasAudio),bitrate=settings.mode==='quality'?({small:QUALITY_LOW,balanced:QUALITY_MEDIUM,high:QUALITY_HIGH,'very-high':QUALITY_VERY_HIGH}[settings.preset]):budget.video;
  if(!await canEncodeVideo(codec,{width,height,bitrate,frameRate:fps,hardwareAcceleration:settings.hardware}))throw Error('Video encoder unsupported; try another codec or smaller resolution.');
  if(hasAudio&&!await canEncodeAudio(audioCodec,{numberOfChannels:2,sampleRate:RATE,bitrate:budget.audio}))throw Error('Audio encoder unsupported; try WebM.');
  const canvas=new OffscreenCanvas(width,height),ctx=canvas.getContext('2d');if(!ctx)throw Error('Canvas unavailable');
  const target=new BufferTarget(),output=new Output({format:format==='mp4'?new Mp4OutputFormat():new WebMOutputFormat(),target});
  const video=new CanvasSource(canvas,{codec,bitrate,hardwareAcceleration:settings.hardware,keyFrameInterval:settings.keyInterval,latencyMode:'quality'});output.addVideoTrack(video,{frameRate:fps});
  const audio=hasAudio?new AudioSampleSource({codec:audioCodec,bitrate:budget.audio}):undefined;if(audio)output.addAudioTrack(audio);
  await output.start();let offset=0;const length=total(project),renderer=new LayerRenderer();
  try{const renderVideo=async()=>{for(const c of project.clips){const a=assets.find(a=>a.id===c.asset);if(!a)throw Error('Missing asset');
      const input=new Input({source:new BlobSource(a.file),formats:ALL_FORMATS});
      try{const track=await input.getPrimaryVideoTrack();if(!track)throw Error('Missing video track');
        const end=offset+duration(c);const beginFrame=Math.ceil(offset*fps-1e-7),endFrame=Math.ceil(end*fps-1e-7);const sink=new CanvasSink(track,{poolSize:3}),lookahead=project.motionInterpolation?new CanvasSink(track,{poolSize:1}):undefined,motion=lookahead?new MotionInterpolator():undefined;let following:Awaited<ReturnType<CanvasSink['getCanvas']>>|undefined,followingAt=-Infinity;
        function* timestamps(){for(let i=beginFrame;i<endFrame;i++)yield a!.origin+c.start+(i/fps-offset)*c.speed;}
        const videoTask=async()=>{let i=beginFrame;for await(const frame of sink.canvasesAtTimestamps(timestamps())){if(!frame)throw Error('Missing decoded frame');const t=i/fps,source=c.start+(t-offset)*c.speed;
          let image:CanvasImageSource=frame.canvas;if(lookahead&&motion&&frame.duration>0){const requested=a.origin+source,frac=(requested-frame.timestamp)/frame.duration,next=frame.timestamp+frame.duration;if(frac>.001&&frac<.999&&next<a.origin+c.end-.0001){if(next!==followingAt){following=await lookahead.getCanvas(next+.00001);followingAt=next;}if(following&&following.timestamp>frame.timestamp&&following.canvas.width===frame.canvas.width&&following.canvas.height===frame.canvas.height)image=motion.render(frame.canvas,following.canvas,frame.canvas.width,frame.canvas.height,(requested-frame.timestamp)/(following.timestamp-frame.timestamp),`${frame.timestamp}:${following.timestamp}`);}}renderFrame(ctx,image,frame.canvas.width,frame.canvas.height,c,source);await renderer.draw(ctx,project,assets,c,a,source,t);renderAnnotations(ctx,project,t);renderSubtitles(ctx,project,c,t);await video.add(t,Math.min(1/fps,length-t),{keyFrame:i===beginFrame});i++;if(i%8===0)send({progress:Math.min(.99,i/fps/length)});}};
        // Both tracks advance concurrently to avoid muxer backpressure deadlocks.
        await videoTask();offset=end;
      }finally{input.dispose();}
    }video.close();};await Promise.all([renderVideo(),audio?mixAudio(project,assets,audio,length).then(()=>audio.close()):Promise.resolve()]);await output.finalize();const buffer=target.buffer;if(!buffer)throw Error('No output');send({buffer,format},[buffer]);
  }catch(e){await output.cancel().catch(()=>{});throw e;}finally{renderer.close();}
}
self.onmessage=(e:MessageEvent<{project:Project;assets:Asset[];original?:File}>)=>{const {project,assets,original}=e.data;void (original?remuxOriginal(original,project.format,progress=>send({progress})).then(buffer=>send({buffer,format:project.format,originalBytes:original.size},[buffer])):run(project,assets)).catch(error=>send({error:String(error)}));};
