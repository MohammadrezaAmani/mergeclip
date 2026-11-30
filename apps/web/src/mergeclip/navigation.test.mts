import test from 'node:test';
import assert from 'node:assert/strict';
import {createClip, initialProject, locate, updateClip, type Asset, type Project} from './project.ts';
import {insertAt} from './edits.ts';
import {clipFocus, scrubFocus, previewRequestCurrent, shouldPreviewSource, viewerSelection, startWithImportedVideo, dropDestination} from './navigation.ts';
const asset:Asset={id:'same-file',file:new File(['test'],'video.webm'),duration:5,width:640,height:360,origin:0,audio:true};
const first=updateClip(createClip(asset),{brightness:50},asset);
const second=updateClip(createClip(asset),{brightness:180,start:1,end:3,speed:2},asset);
const project:Project={...initialProject,clips:[first,second]};
test('clicks near the cut stay inside the explicitly selected clip, even for the same asset',()=>{
 for(const [clip,time] of [[first,5],[second,4.99],[second,5.001],[second,6]] as const){
  const focus=clipFocus(project,clip.id,time)!;
  assert.equal(locate(project,focus)?.clip.id,clip.id);
  assert.equal(locate(project,focus)?.clip.brightness,clip.brightness);
 }
 assert.equal(clipFocus(project,'missing',0),undefined);
});
test('inserting near the end of a clip uses its actual inserted position',()=>{
 const inserted=createClip(asset), next=insertAt(project,inserted,4.99);
 const focus=clipFocus(next,inserted.id)!;
 assert.equal(focus,5);
 assert.equal(locate(next,focus)?.clip.id,inserted.id);
 assert.equal(next.clips[0]?.brightness,50);
});
test('playhead scrubbing is not magnetically pulled back to the prior playhead',()=>{
 assert.equal(scrubFocus(project,5.08),5.066666666666666);
 assert.equal(scrubFocus(project,-5),0);
 assert.equal(scrubFocus(project,100),6);
});
test('obsolete preview requests cannot publish frames or update project playback',()=>{
 const request={assetId:asset.id,clipId:first.id,revision:1,view:'project'};
 assert.equal(previewRequestCurrent(request,{...request}),true);
 assert.equal(previewRequestCurrent(request,{...request,clipId:second.id}),false);
 assert.equal(previewRequestCurrent(request,{...request,revision:2}),false);
 assert.equal(previewRequestCurrent(request,{...request,view:'source'}),false);
 assert.equal(previewRequestCurrent(request,{...request,assetId:'other'}),false);
});

test('reselecting the same media keeps project preview; different media or explicit source mode previews the source',()=>{
 assert.equal(shouldPreviewSource(false,asset.id,asset.id),false);
 assert.equal(shouldPreviewSource(false,asset.id,'different'),true);
 assert.equal(shouldPreviewSource(false,undefined,asset.id),true);
 assert.equal(shouldPreviewSource(true,asset.id,asset.id),true);
});

test('empty restored timeline with media always has a source viewer, even after a project seek',()=>{
 const empty={...initialProject,clips:[]};
 assert.deepEqual(viewerSelection(empty,[asset],'',false),{id:asset.id,sourceMode:true});
 assert.deepEqual(viewerSelection(empty,[asset],asset.id,false),{id:asset.id,sourceMode:true});
 assert.deepEqual(viewerSelection(empty,[],'missing',true),{id:'',sourceMode:false});
 assert.deepEqual(viewerSelection(project,[asset],'missing',false),{id:asset.id,sourceMode:false});
 assert.equal(viewerSelection(project,[asset],asset.id,true).sourceMode,true);
});
test('first video import seeds timeline once, including a mixed media import',()=>{
 const audio:Asset={...asset,id:'music',kind:'audio',width:0,height:0};
 const empty={...initialProject,clips:[]};
 const seeded=startWithImportedVideo(empty,[audio,asset])!;
 assert.equal(seeded.asset.id,asset.id);
 assert.equal(seeded.project.clips.length,1);
 assert.equal(locate(seeded.project,0)?.clip.id,seeded.clip.id);
 assert.equal(startWithImportedVideo(seeded.project,[asset]),undefined);
 assert.equal(startWithImportedVideo(empty,[audio]),undefined);
 assert.equal(empty.clips.length,0);
});
test('drop a video anywhere in an empty timeline, but preserve connected drops in populated timelines',()=>{
 const empty={...initialProject,clips:[]};
 const audio:Asset={...asset,kind:'audio',width:0,height:0};
 assert.equal(dropDestination(empty,asset,true),'primary');
 assert.equal(dropDestination(empty,asset,false),'primary');
 assert.equal(dropDestination(project,asset,true),'connected');
 assert.equal(dropDestination(project,asset,false),'primary');
 assert.equal(dropDestination(empty,audio,false),'connected');
});
