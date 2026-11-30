import { Input, BlobSource, ALL_FORMATS, CanvasSink } from 'mediabunny';
import { LocalDetector } from '../vision/runtime';
import { matchBox, type Asset, type Clip, type Point } from './project';
export type Candidate={label:string;score:number;box:{x:number;y:number;width:number;height:number}};
export async function analyze(a:Asset,c:Clip,start:number, selected:Candidate|undefined,signal:AbortSignal,onProgress:(n:number)=>void):Promise<{detections:Candidate[];points:Point[];image?:string}> {
  const input=new Input({source:new BlobSource(a.file),formats:ALL_FORMATS}),detector=new LocalDetector();
  const abort=()=>{detector.close();};signal.addEventListener('abort',abort,{once:true});
  try{signal.throwIfAborted();await detector.open('auto','lite0');signal.throwIfAborted();const track=await input.getPrimaryVideoTrack();if(!track)throw Error('Missing video');
    const sink=new CanvasSink(track,{poolSize:2}),canvas=document.createElement('canvas');const scale=Math.min(1,640/Math.max(a.width,a.height));canvas.width=Math.max(1,Math.round(a.width*scale));canvas.height=Math.max(1,Math.round(a.height*scale));const ctx=canvas.getContext('2d')!;
    const points:Point[]=[];let prev=selected?.box, detections:Candidate[]=[];
    function* times(){yield start+a.origin;if(selected)for(let t=start+.2;t<c.end;t+=.2)yield t+a.origin;}
    let i=0,lost=false;for await(const frame of sink.canvasesAtTimestamps(times())){signal.throwIfAborted();if(!frame){lost=true;break;}ctx.drawImage(frame.canvas,0,0,canvas.width,canvas.height);const result=await detector.detect(canvas);
      detections=result.detections.filter(d=>d.score>=.3).map(d=>({label:d.label,score:d.score,box:{x:d.box.x/canvas.width,y:d.box.y/canvas.height,width:d.box.width/canvas.width,height:d.box.height/canvas.height}}));
      if(!selected)break;const next=matchBox(prev!,detections,selected.label);if(!next){lost=true;break;}prev=next.box;const t=start+i*.2;points.push({time:t,x:prev.x+prev.width/2,y:Math.max(.02,prev.y-.01)});i++;onProgress((t-start)/Math.max(.2,c.end-start));
    }if(selected&&!lost&&points.length&&c.end-points[points.length-1]!.time<=.201){points.push({...points[points.length-1]!,time:c.end});}return {detections,points,image:selected?undefined:canvas.toDataURL('image/jpeg',.8)};
  }finally{signal.removeEventListener('abort',abort);detector.close();input.dispose();}
}
