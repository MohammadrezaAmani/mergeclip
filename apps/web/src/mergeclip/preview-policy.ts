export type PreviewQuality='auto'|'performance'|'balanced'|'full';
export function previewSize(width:number,height:number,quality:PreviewQuality,budget=480){
 const limit=quality==='full'?Infinity:quality==='balanced'?960:quality==='performance'?360:Math.max(240,Math.min(720,budget));
 const scale=Math.min(1,limit/Math.max(1,width,height));return {width:Math.max(1,Math.round(width*scale)),height:Math.max(1,Math.round(height*scale))};
}
