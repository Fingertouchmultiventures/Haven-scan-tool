import re
src=open('src/app.html').read()
head_reset=':root{color-scheme:light;padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}body{margin:0;font:14px system-ui,sans-serif}img{max-width:100%}[hidden]{display:none!important}'
html=f'''<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="#2457F5">
<link rel="manifest" href="manifest.webmanifest">
<link rel="icon" href="icon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="apple-touch-icon.png">
<meta name="apple-mobile-web-app-capable" content="yes"><meta name="mobile-web-app-capable" content="yes">
<style>{head_reset}</style></head><body>
{src}
</body></html>'''
open('dist/index.html','w').write(html)
open('dist/manifest.webmanifest','w').write('''{
  "name":"Haven Scan Tool",
  "short_name":"Haven Scan",
  "description":"Scan documents with your camera, merge pages, convert and share.",
  "start_url":"./index.html","scope":"./","display":"standalone","orientation":"portrait",
  "background_color":"#F2F5F9","theme_color":"#2457F5",
  "icons":[{"src":"icon-192.png","sizes":"192x192","type":"image/png"},{"src":"icon-512.png","sizes":"512x512","type":"image/png"},{"src":"icon-maskable-512.png","sizes":"512x512","type":"image/png","purpose":"maskable"}],
  "shortcuts":[{"name":"Scan","url":"./index.html#scan"},{"name":"Pages","url":"./index.html#pages"}]
}''')
open('dist/sw.js','w').write('''const V='haven-v6',SHELL=['./','index.html','manifest.webmanifest','icon.svg','icon-192.png','icon-512.png','apple-touch-icon.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==V).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{
  const r=e.request;if(r.method!=='GET')return;
  const u=new URL(r.url);
  if(u.origin===location.origin||['cdnjs.cloudflare.com','cdn.jsdelivr.net','tessdata.projectnaptha.com'].includes(u.hostname)){
    e.respondWith(caches.match(r).then(hit=>{
      const net=fetch(r).then(res=>{if(res&&res.ok){const cp=res.clone();caches.open(V).then(c=>c.put(r,cp))}return res}).catch(()=>hit);
      return hit||net;
    }));
  }
});''')
open('dist/README.txt','w').write('''Haven Scan Tool - installable web app (PWA)

HOW TO INSTALL
1. Put every file in this folder on any HTTPS host (Vercel, Netlify, GitHub Pages, Cloudflare Pages).
2. Open the site on your phone in Chrome.
3. Menu (three dots) > Install app, or Add to Home screen. It then opens full screen like a normal app.

WHAT IS INSIDE
- Scan: live camera (photo and panorama), green outline on the page it finds, auto-crop to the page edges,
  optional auto-shoot when held steady, auto enhance, import, merge bar for many pictures
- Crop & straighten: drag four corners or edge dots, Auto-detect, Whole page, Rotate (page editor or Tools tab)
- Convert: JPG, PNG, WEBP, PDF, Word, PowerPoint, TXT, Markdown, HTML, CSV, Excel, and "My scanned pages"
- Read text from scans (OCR), print, save
- Send hub: Gmail, Outlook, Yahoo, Zoho, WhatsApp, WhatsApp Business, Xender, Bluetooth, Quick Share, Files, print, save to device, PC guide
- Private send-to-PC link: encrypted on the phone, opens once on the computer, deleted within an hour (needs the web version with its api folder)
- QR scanner, page marks (pen, text, signature, erase), Prepare, Extract
- Studio: layered text, shapes, stickers, effects and export
- Copilot (sparkle button): type what you want, e.g. "Merge all my pages into a PDF"

NOTES
- The live camera and QR scanner need HTTPS. Allow the camera when the browser asks.
- After the first visit the app works offline, except the first-time download of text-recognition data.
- Pages, files and QR history are stored on the phone you use.
- To update the app, upload the new files; installed copies refresh on the next open.
''')
