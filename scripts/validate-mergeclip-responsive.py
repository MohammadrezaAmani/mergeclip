#!/usr/bin/env python3
"""Chromium geometry regression test using actual editor/shared CSS and a DOM fixture.
Requires Python Playwright and Chromium. This does not mount the React application.
Run with python scripts/validate-mergeclip-responsive.py after applying the patch.
"""
import os
import shutil
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
WEB = Path(os.environ.get('MERGECLIP_TEST_WEB', ROOT / 'apps/web/src'))
EDITOR = ROOT / 'apps/web/src/mergeclip'
CSS = (WEB / 'template/controls.css').read_text() + '\n' + (WEB / 'shell.css').read_text() + '\n' + (EDITOR / 'studio.css').read_text()


def button(label='X', size='icon-sm'):
    return f'<button class="ui-button" data-tpl-button data-tpl-size="{size}">{label}</button>'


def buttons(n):
    return ''.join(button() for _ in range(n))


def text_buttons(labels):
    return ''.join(button(label, 'sm') for label in labels)


# Fixture mirrors the structural children of Studio/Timeline/Browser/Inspector.
# Actual CSS, not a screenshot or a simulated CSS geometry calculation.
HTML = f'''<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>
*{{box-sizing:border-box}}body{{margin:0;font-family:Arial,sans-serif}}:root{{--surface:#fff;--surface-2:#eee;--border:#aaa;--muted:#555;--yt-header-height:48px;--yt-sidebar-width:262px}}
{CSS}</style></head><body><div class="yt-shell-body"><main class="yt-main"><section class="mc-studio">
<header class="mc-page-title"><div><h1>MergeClip</h1><p>Local processing</p></div><div class="mc-actions">{text_buttons(['Import media','Export','Download'])}</div></header>
<div class="mc-workspace" data-mobile-pane="media">
<div class="mc-panel mc-view"><div class="mc-panel-title"><div class="mc-actions">{text_buttons(['Project','Source'])}</div><small>1920 × 1080 · 30 FPS</small></div><div class="mc-monitor"><div class="mc-view-frame"><canvas class="mc-preview-canvas" width="960" height="540"></canvas></div></div><div class="mc-view-tools"><div class="mc-actions">{buttons(3)}</div><span class="mc-view-time">00:00:00:00</span><div class="mc-actions">{text_buttons(['I','O','تأیید'])}</div></div><div class="mc-transport" dir="ltr">{buttons(3)}<span class="ui-slider" data-slot="slider"></span></div></div>
<section class="mc-panel mc-timeline"><div class="mc-panel-title"><h2>Timeline</h2><div class="mc-actions">{buttons(7)}</div></div><div class="mc-edit-toolbar"><div class="mc-actions">{buttons(6)}</div><span class="mc-tool-label">Trim / roll / slip</span><div class="mc-actions mc-zoom">{buttons(2)}<svg width="15" height="15"></svg><span class="ui-slider" data-slot="slider"></span><svg width="15" height="15"></svg>{button('Fit','sm')}</div></div><div class="mc-magnetic-scroll" dir="ltr"><div class="mc-magnetic-stage" style="width:4000px;height:700px"><div class="mc-story-clip" style="left:0;width:1800px;top:100px"></div></div></div><div class="mc-time-status">00:00:00:00 / 00:01:00:00</div><div class="mc-actions mc-edit-shortcuts">{text_buttons(['Delete range','Add title'])}</div><div class="mc-timeline-foot"><span>12 · 01:00</span><span>Saved locally</span>{button('Clear all','sm')}</div></section>
<div class="mc-mobile-switch">{text_buttons(['Media / Effects','Inspector'])}</div>
<aside class="mc-panel mc-library"><div class="mc-panel-title"><h2>Event Browser</h2>{buttons(2)}</div><div class="mc-browser-tabs">{text_buttons(['Media','Titles','Effects'])}</div><div class="mc-browser-search"><input class="ui-input" data-slot="input" value="Search media"></div><div class="mc-browser-tabs">{text_buttons(['All','Video','Audio','Images','Animated'])}</div><div class="mc-browser-media">{''.join('<div class="mc-browser-card"><div class="mc-browser-thumb"></div><strong>long_filename_of_asset_123.mp4</strong></div>' for _ in range(25))}</div><div class="mc-browser-footer"><span>25 clips</span>{button('اتصال لایه (Q)','sm')}{button()}{button('Append (E)','sm')}</div></aside>
<aside class="mc-panel mc-inspector"><div class="mc-panel-title"><h2>Inspector</h2></div><div class="mc-tabs">{buttons(7)}</div><fieldset class="mc-inspector-body"><div class="mc-inspect-section"><div class="mc-two"><label class="mc-field">Position X<input data-slot="input" value="12345.678"></label><label class="mc-field">Position Y<input data-slot="input" value="12345.678"></label></div><div class="mc-fx-inspector"><div class="mc-fx-add"><button class="tpl-select-trigger"><span>Long effect name selection</span></button>{button()}</div><div class="mc-fx-card"><div class="mc-fx-heading">{button('Long effect name', 'sm')}{buttons(3)}</div><div class="mc-fx-toolbar">{buttons(5)}<small>Keyframes</small></div><div class="mc-fx-controls">{''.join('<div class="mc-range"><div><span>Parameter</span><output>100</output></div><span class="ui-slider" data-slot="slider"></span></div>' for _ in range(18))}</div></div></div></div></fieldset></aside>
</div></section></main><aside class="yt-sidebar"></aside></div></body></html>'''

CHECK = '''pane => {
 const q=s=>document.querySelector(s), r=e=>e.getBoundingClientRect(), visible=e=>e.getClientRects().length>0;
 const studio=q('.mc-studio'), ws=q('.mc-workspace'), sw=q('.mc-mobile-switch'), view=q('.mc-view'), tl=q('.mc-timeline'), lib=q('.mc-library'), insp=q('.mc-inspector'), sc=q('.mc-magnetic-scroll');
 const assert=(ok,message)=>{if(!ok)throw Error(message)};
 const within=(child,parent)=>{const a=r(child),b=r(parent);return a.left>=b.left-1&&a.right<=b.right+1};
 const actual=parseFloat(getComputedStyle(studio).width)-parseFloat(getComputedStyle(studio).paddingLeft)-parseFloat(getComputedStyle(studio).paddingRight);
 const narrow=actual<=900;
 assert(document.documentElement.scrollWidth<=innerWidth+1,'document horizontal overflow');
 assert(visible(sw)===narrow,'wrong switcher visibility');
 assert(visible(lib)===(!narrow||pane==='media'),'wrong media visibility');
 assert(visible(insp)===(!narrow||pane==='inspector'),'wrong inspector visibility');
 for(const p of [view,tl,lib,insp,sw])if(visible(p))assert(within(p,ws),'panel overflow '+p.className);
 if(narrow){assert(r(view).bottom<=r(tl).top+1,'viewer/timeline overlap');assert(r(tl).bottom<=r(sw).top+1,'timeline/switch overlap');assert(r(sw).bottom<=r(pane==='media'?lib:insp).top+1,'switch/panel overlap');}
 else {assert(r(view).bottom<=r(tl).top+1,'desktop timeline overlaps viewer');for(const a of [view,lib,insp])for(const b of [view,lib,insp])if(a!==b)assert(r(a).right<=r(b).left+1||r(b).right<=r(a).left+1,'desktop panels overlap');}
 assert(sc.scrollWidth>sc.clientWidth&&sc.scrollHeight>sc.clientHeight,'timeline not independently scrollable');sc.scrollLeft=400;sc.scrollTop=100;assert(sc.scrollLeft===400&&sc.scrollTop===100,'timeline scrolling broken');
 for(const el of document.querySelectorAll('.mc-studio [data-tpl-button]'))if(visible(el)){assert(r(el).height<=38,'oversized button '+r(el).height);const p=el.parentElement;assert(within(el,p),'button outside parent '+p.className+' '+el.textContent);}
 for(const sel of ['.mc-view-tools','.mc-transport','.mc-edit-toolbar','.mc-tabs','.mc-browser-tabs','.mc-browser-footer','.mc-fx-toolbar','.mc-fx-add'])for(const el of document.querySelectorAll(sel))if(visible(el))assert(el.scrollWidth<=el.clientWidth+1,'control overflow '+sel+' '+el.scrollWidth+'/'+el.clientWidth);
 const canvas=q('canvas');assert(within(canvas,q('.mc-monitor'))&&r(canvas).height<=r(q('.mc-monitor')).height+1,'canvas overflow');
 return {width:actual,narrow};
}'''

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.environ.get('CHROMIUM') or shutil.which('chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--disable-gpu','--disable-software-rasterizer','--disable-crash-reporter','--no-zygote'])
    page = browser.new_page()
    count=0
    for w,h in [(320,568),(360,640),(390,844),(430,932),(667,375),(768,1024),(1024,768),(1280,800),(1440,900),(1920,1080)]:
        page.set_viewport_size({'width':w,'height':h})
        page.set_content(HTML)
        for direction in ['ltr','rtl']:
            for density in ['compact','normal','comfortable']:
                for pane in ['media','inspector']:
                    page.evaluate('([d,v,p])=>{document.documentElement.dir=d;document.documentElement.dataset.density=v;document.querySelector(".mc-workspace").dataset.mobilePane=p}',[direction,density,pane])
                    try:
                        page.evaluate(CHECK,pane)
                    except Exception as exc:
                        raise RuntimeError(f'{w}x{h}, {direction}, {density}, {pane}: {exc}') from exc
                    count+=1
    print(f'PASS: {count} Chromium CSS geometry cases; both directions, three densities, both panes, ten viewport sizes.')
    browser.close()
