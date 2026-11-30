import test from 'node:test';
import assert from 'node:assert/strict';
import {previewSize} from './preview-policy.ts';
import {fontFamily,textFont} from './fonts.ts';
import {explicitEditorText} from './editor-locales.ts';
import {locales} from '../i18n/registry.ts';
test('preview quality caps preserve aspect ratio without changing project resolution',()=>{assert.deepEqual(previewSize(1920,1080,'auto'),{width:480,height:270});assert.deepEqual(previewSize(1080,1920,'performance'),{width:203,height:360});assert.deepEqual(previewSize(3840,2160,'full'),{width:3840,height:2160});assert.deepEqual(previewSize(320,180,'balanced'),{width:320,height:180});assert.deepEqual(previewSize(1920,1080,'auto',1),{width:240,height:135});});
test('font family is constrained to generic or registered project font identifiers',()=>{const id='mc-font-12345678-1234-1234-1234-123456789abc';assert.equal(fontFamily(id),`"${id}"`);assert.equal(fontFamily('bad; url(https://example.com)'), 'sans-serif');assert.equal(textFont({fontId:'serif',fontWeight:800,italic:true},30),'italic 800 30px serif');assert.equal(textFont({},30),'600 30px sans-serif');});
test('all registered non-English/Persian locales have primary editor labels including script-specific Chinese',()=>{for(const l of locales.filter(x=>x!=='en'&&x!=='fa'))for(const key of ['Video studio','Timeline','Inspector','Preview','Project','Media','Titles','Effects','Layers','Font','Import font','Export video','Preview quality','Play','Pause'])assert.ok(explicitEditorText(l,key),`${l}: ${key}`);assert.notEqual(explicitEditorText('zh-Hans','Timeline'),explicitEditorText('zh-Hant','Timeline'));});
