import {workspaceText} from './workspace-locales';
import {i18n} from '../vision/i18n';
import {rows} from '../i18n/base-translations';
import {explicitEditorText} from './editor-locales';
const byEnglish=new Map<string,string>();for(const [key,row] of Object.entries(rows)){const label=row[0];if(!byEnglish.has(label))byEnglish.set(label,key);}
export function editorText(locale:string,en:string,fa:string){const lang=locale.toLowerCase().split('-')[0]??'en';if(lang==='fa')return fa;if(lang==='en')return en;const translated=workspaceText(locale,en)??workspaceText(lang,en)??explicitEditorText(locale,en)??explicitEditorText(lang,en);if(translated)return translated;const key=byEnglish.get(en);if(key){const value=i18n.getResource(locale,'translation',key);if(typeof value==='string'&&value)return value;}return en;}
export const translator=(locale:string)=>(en:string,fa:string)=>editorText(locale,en,fa);
