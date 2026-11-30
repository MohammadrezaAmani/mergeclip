#!/usr/bin/env python3
"""Optional integration test: actual Chromium Canvas2D on main thread and classic worker (module worker bundling is not tested).
Requires node + TypeScript (project-local or global), Python Playwright and Chromium.
No external network or media files; the tiny deterministic color swatches are test fixtures.
"""
import json
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
COMPILER = r'''
const fs=require('node:fs'),path=require('node:path');
let ts;for(const p of [process.cwd(),path.join(process.cwd(),'apps/web')]){try{ts=require(require.resolve('typescript',{paths:[p]}));break;}catch{}}
if(!ts){ts=require(path.join(require('node:child_process').execFileSync('npm',['root','-g'],{encoding:'utf8'}).trim(),'typescript'));}
for(const name of ['effect-model','effect-render','project','render','integration']){
 const input=fs.readFileSync(name==='integration'?path.join(process.argv[1],'integration.ts'):path.join('apps/web/src/mergeclip',name+'.ts'),'utf8');
 const result=ts.transpileModule(input,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}});
 const esm=result.outputText.replace(/(from ['"]\.\/[^'"]+)\.ts(['"])/g,'$1.js$2');
 fs.writeFileSync(path.join(process.argv[1],name+'.js'),esm);
 fs.writeFileSync(path.join(process.argv[1],name+'.cjs'),ts.transpileModule(esm,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText);
}
'''
TEST = r'''
import {createEffect,parseCube,setEffectKey} from './effect-model.js';
import {VisualEffectSurface} from './effect-render.js';
import {createClip} from './project.js';
import {renderFrame} from './render.js';
export function run(){
 // Blob modules on about:blank have an opaque, non-secure origin; fixture IDs only.
 if(!crypto.randomUUID){let id=0;Object.defineProperty(crypto,"randomUUID",{value:()=>`fixture-${++id}`});}
 const src=new OffscreenCanvas(4,2),ctx=src.getContext('2d');ctx.fillStyle='#ff0000';ctx.fillRect(0,0,2,2);ctx.fillStyle='#0000ff';ctx.fillRect(2,0,2,2);
 const base={id:'v',file:new File(['fixture'],'test.mp4'),duration:2,width:4,height:2,origin:0,audio:false},clip=createClip(base),replace={...createEffect('replace'),to:'#00ff00'};
 const out=new OffscreenCanvas(4,4),outCtx=out.getContext('2d');const pixel=(c,x,y)=>[...c.getImageData(x,y,1,1).data],eq=(a,b,label)=>{if(JSON.stringify(a)!==JSON.stringify(b))throw Error(label+': '+a+' != '+b);};
 renderFrame(outCtx,src,4,2,{...clip,effects:[replace]},1);eq(pixel(outCtx,0,1),[0,255,0,255],'replace red');eq(pixel(outCtx,3,1),[0,0,255,255],'preserve blue');eq(pixel(outCtx,0,0),[0,0,0,255],'letterbox');
 renderFrame(outCtx,src,4,2,{...clip,effects:[createEffect('invert')],fade:1},0);eq(pixel(outCtx,0,1),[0,0,0,255],'fade after effects');
 const overlay=new OffscreenCanvas(2,1),oc=overlay.getContext('2d');oc.fillStyle='#00ff00';oc.fillRect(0,0,1,1);oc.fillStyle='#ff0000';oc.fillRect(1,0,1,1);const fx=new VisualEffectSurface();const keyed=fx.render(overlay,2,1,[createEffect('chroma')],0),dst=new OffscreenCanvas(2,1),dc=dst.getContext('2d');dc.fillStyle='#0000ff';dc.fillRect(0,0,2,1);dc.drawImage(keyed,0,0);eq(pixel(dc,0,0),[0,0,255,255],'real transparent chroma composite');eq(pixel(dc,1,0),[255,0,0,255],'red foreground');
 if(fx.render(overlay,2,1,[],0)!==overlay)throw Error('neutral effects must bypass scratch canvas');
 const lut=parseCube('LUT_3D_SIZE 2\n0 0 0\n0 0 1\n0 1 0\n0 1 1\n1 0 0\n1 0 1\n1 1 0\n1 1 1','swap');renderFrame(outCtx,src,4,2,{...clip,effects:[{...createEffect('lut'),cube:lut}]},1);eq(pixel(outCtx,0,1),[0,0,255,255],'LUT red/blue swap');
 const key=setEffectKey(setEffectKey(createEffect('invert'),0,0),2,1);renderFrame(outCtx,src,4,2,{...clip,effects:[key]},1);eq(pixel(outCtx,0,1),[128,128,128,255],'animated effect mix');
 return {checks:9,canvas:'OffscreenCanvas 2D'};
}
'''

with tempfile.TemporaryDirectory(prefix='mergeclip-fx-') as tmp:
    directory = Path(tmp)
    (directory / 'integration.ts').write_text(TEST)
    subprocess.run(['node', '-e', COMPILER, str(directory)], cwd=ROOT, check=True)
    names = ['effect-model','effect-render','project','render','integration']
    modules = {name: (directory / (name + '.js')).read_text() for name in names}
    worker = 'const factories={' + ','.join(json.dumps('./'+name+'.js')+':function(module,exports,require){\n'+(directory/(name+'.cjs')).read_text()+'\n}' for name in names) + '};const cache={};function require(n){if(cache[n])return cache[n].exports;const module={exports:{}};cache[n]=module;factories[n](module,module.exports,require);return module.exports;}try{postMessage(require("./integration.js").run());}catch(e){postMessage({error:String(e)});}'
    with sync_playwright() as playwright:
        executable = os.environ.get('CHROMIUM') or shutil.which('chromium')
        browser = playwright.chromium.launch(executable_path=executable, headless=True, args=['--no-sandbox','--disable-dev-shm-usage','--disable-gpu','--disable-software-rasterizer','--disable-crash-reporter','--no-zygote'])
        page = browser.new_page()
        result = page.evaluate(r"""async ({modules,workerSource})=>{const urls={};try{for(const [name,code] of Object.entries(modules)){const rewritten=code.replace(/(from ['"])\.\/([^'"]+)\.js(['"])/g,(_,a,n,b)=>a+urls[n]+b);urls[name]=URL.createObjectURL(new Blob([rewritten],{type:'text/javascript'}));}const {run}=await import(urls.integration);const main=run();const workerURL=URL.createObjectURL(new Blob([workerSource],{type:'text/javascript'}));try{const worker=await new Promise((resolve,reject)=>{const w=new Worker(workerURL);w.onmessage=e=>{w.terminate();if(e.data.error)reject(Error(e.data.error));else resolve(e.data);};w.onerror=e=>{w.terminate();reject(Error(e.message));};});return {main,worker};}finally{URL.revokeObjectURL(workerURL);}}finally{for(const u of Object.values(urls))URL.revokeObjectURL(u);}}""", {"modules":modules,"workerSource":worker})
        print(json.dumps({'chromium': browser.version, **result}, indent=2))
        browser.close()
