import { isLocale, rtl, type Locale } from '../i18n/registry';
export { rtl };
export type Page='studio'|'settings';
export function parseRoute(path:string):{locale:Locale;page:Page}{const parts=path.split('/').filter(Boolean),first=parts[0];const locale=isLocale(first)?first:'en';return {locale,page:parts.includes('settings')?'settings':'studio'};}
export function route(locale:Locale,page:Page){return `/${locale==='en'?'':locale+'/'}${page}/`;}
