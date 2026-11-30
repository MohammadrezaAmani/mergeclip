import {Input,BlobSource,ALL_FORMATS,Output,BufferTarget,Mp4OutputFormat,WebMOutputFormat,Conversion} from 'mediabunny';
import type {Project} from './project';
// Forced packet-copy path from Mediabunny 1.66.3. Never silently transcode or drop a track.
export async function remuxOriginal(file:File,format:Project['format'],progress:(n:number)=>void){
 const input=new Input({source:new BlobSource(file),formats:ALL_FORMATS});const target=new BufferTarget(),output=new Output({format:format==='mp4'?new Mp4OutputFormat():new WebMOutputFormat(),target});
 try{const tracks=await input.getTracks();if(!await input.getPrimaryVideoTrack())throw Error('Missing video track');
 const start=Math.min(...await Promise.all(tracks.map(t=>t.getFirstTimestamp())));
 const conversion=await Conversion.init({input,output,tracks:'all',copy:{mode:'forced',shiftTolerance:0,boundaryTolerance:0},trim:{start},tags:{},showWarnings:false});
 if(!conversion.isValid||conversion.discardedTracks.length||conversion.utilizedTracks.length!==tracks.length)throw Error('The requested container cannot copy every source track without re-encoding. Choose another container or normal export.');
 conversion.onProgress=progress;await conversion.execute();if(!target.buffer)throw Error('No output');return target.buffer;
 }catch(e){await output.cancel().catch(()=>{});throw e;}finally{input.dispose();}
}
