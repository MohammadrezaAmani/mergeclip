import type { Asset } from './project';
export async function inspectFile(file: File): Promise<Asset> {
  const ext=file.name.split('.').at(-1)?.toLowerCase();
  const mime=file.type||({png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',gif:'image/gif',webp:'image/webp',avif:'image/avif'} as Record<string,string>)[ext??'']||'';
  if(mime.startsWith('image/')){
    if(['image/gif','image/webp','image/png','image/avif'].includes(mime)&&typeof ImageDecoder!=='undefined'&&await ImageDecoder.isTypeSupported(mime)){
      const decoder=new ImageDecoder({data:await file.arrayBuffer(),type:mime});
      try{await decoder.tracks.ready;const count=decoder.tracks.selectedTrack?.frameCount??0;if(count>1){const frameDurations:number[]=[];let width=0,height=0;for(let i=0;i<count;i++){const {image}=await decoder.decode({frameIndex:i});try{width=image.displayWidth;height=image.displayHeight;frameDurations.push(Math.max(.01,(image.duration??100000)/1e6));}finally{image.close();}}return {id:crypto.randomUUID(),file,kind:'animated',width,height,duration:frameDurations.reduce((a,b)=>a+b,0),origin:0,audio:false,frameDurations};}}finally{decoder.close();}
    }else if(mime==='image/gif'||mime==='image/webp')throw Error('Animated image decoder unavailable in this browser');
    const b=await createImageBitmap(file);try{return {id:crypto.randomUUID(),file,kind:'image',width:b.width,height:b.height,duration:5,origin:0,audio:false};}finally{b.close();}
  }
  const {Input,BlobSource,ALL_FORMATS}=await import('mediabunny');
  const input=new Input({source:new BlobSource(file),formats:ALL_FORMATS});
  try { const track=await input.getPrimaryVideoTrack(),audio=await input.getPrimaryAudioTrack();
    const primary=track??audio;if(!primary||!await primary.canDecode())throw Error('Unsupported media codec');
    const origin=await primary.getFirstTimestamp(),end=await primary.computeDuration(),duration=end-origin;
    if(!Number.isFinite(duration)||duration<=0)throw Error('Invalid media duration');
    return {id:crypto.randomUUID(),file,kind:track?'video':'audio',duration,origin,width:track?.displayWidth??0,height:track?.displayHeight??0,audio:!!audio};
  }finally{input.dispose();}
}

export async function openVideo(file: File) {
  const url=URL.createObjectURL(file), video=document.createElement('video');video.preload='auto';video.playsInline=true;
  const close=()=>{video.pause();video.removeAttribute('src');video.load();URL.revokeObjectURL(url);};
  try {await new Promise<void>((resolve,reject)=>{const timer=setTimeout(()=>finish(Error('Video loading timed out')),20000);function finish(error?:Error){clearTimeout(timer);video.onloadeddata=null;video.onerror=null;error?reject(error):resolve();}video.onloadeddata=()=>finish();video.onerror=()=>finish(Error('Browser cannot preview this video'));video.src=url;});return {video,close};}catch(e){close();throw e;}
}
export async function seekVideo(video:HTMLVideoElement,time:number,signal?:AbortSignal){
 signal?.throwIfAborted();if(Math.abs(video.currentTime-time)<.004&&video.readyState>=2&&!video.seeking)return;
 await new Promise<void>((resolve,reject)=>{const timer=setTimeout(()=>finish(Error('Seek timed out')),15000);let settled=false;function finish(error?:unknown){if(settled)return;settled=true;clearTimeout(timer);video.removeEventListener('seeked',done);video.removeEventListener('error',fail);signal?.removeEventListener('abort',abort);error?reject(error):resolve();}const done=()=>finish(),fail=()=>finish(Error('Video seek failed')),abort=()=>finish(signal?.reason??new DOMException('Aborted','AbortError'));video.addEventListener('seeked',done);video.addEventListener('error',fail);signal?.addEventListener('abort',abort,{once:true});try{if(signal?.aborted){abort();return;}video.currentTime=time;}catch(e){finish(e);}});
}
