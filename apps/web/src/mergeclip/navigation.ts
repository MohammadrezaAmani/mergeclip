import {clamp,total,createClip,type Asset,type Project} from './project.ts';
import {assetKind} from './layers.ts';
import {frameTime,spans} from './edits.ts';

/** A selection is a timeline instance, not a media asset. Never seek into its neighbour. */
export function clipFocus(project:Project,id:string,requested?:number):number|undefined {
 const span=spans(project).find(s=>s.clip.id===id);
 if(!span)return undefined;
 // A cut belongs to the following clip. Leave a small representable margin at the out point.
 const margin=Math.min((span.end-span.start)/2,1/project.fps);
 return clamp(requested??span.start,span.start,span.end-margin);
}

/** Scrubbing follows the pointer, not magnetic edit snapping or the previous playhead. */
export function scrubFocus(project:Project,requested:number):number {
 return clamp(frameTime(requested,project.fps),0,total(project));
}

/** Selecting the already displayed media must not replace its edited project view. */
export function shouldPreviewSource(sourceMode:boolean,activeAssetId:string|undefined,selectedAssetId:string):boolean {
 return sourceMode||activeAssetId!==selectedAssetId;
}

type PreviewRequest={assetId:string;clipId:string;revision:number;view:string};
export function previewRequestCurrent(request:PreviewRequest,current:PreviewRequest):boolean {
 return request.assetId===current.assetId&&request.clipId===current.clipId&&request.revision===current.revision&&request.view===current.view;
}

/** Empty storylines cannot display a project frame. Keep the selected source available. */
export function viewerSelection(project:Project,assets:Asset[],requestedId:string,requestedSource:boolean){
 const active=assets.find(a=>a.id===requestedId)??assets.find(a=>a.id===project.clips[0]?.asset)??assets[0];
 return {id:active?.id??'',sourceMode:!!active&&(requestedSource||project.clips.length===0)};
}

/** Only the first newly imported video starts an empty storyline; never overwrite existing edits. */
export function startWithImportedVideo(project:Project,added:Asset[]){
 if(project.clips.length)return undefined;
 const asset=added.find(a=>assetKind(a)==='video');if(!asset)return undefined;
 const clip=createClip(asset);
 return {project:{...project,clips:[clip]},clip,asset};
}

/** On an empty timeline a video drop anywhere must seed the primary storyline. */
export function dropDestination(project:Project,asset:Asset,connectedArea:boolean):'primary'|'connected'{
 if(assetKind(asset)!=='video')return 'connected';
 return project.clips.length&&connectedArea?'connected':'primary';
}
