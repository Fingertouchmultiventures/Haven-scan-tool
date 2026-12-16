/* ---------- Copilot: an assistant that knows every part of the app ---------- */
const CPL={msgs:[],busy:false,noClaude:false,ctl:null};
const CP_INTRO='I am the Haven Copilot. I know every screen in this app and I can do things for you. Try one of these:\n• "Merge all my pages into a PDF"\n• "Turn page 2 into text and save it as Word"\n• "Rotate pages 1-3 to the right"\n• "Make everything black and white"\n• "Add page numbers"\n• "Open Studio and write Grand Opening in 3D"\n• "How do I scan a QR code?"';
const CP_GUIDE=`You are Copilot inside Haven Scan Tool, a phone app (PWA) for scanning documents. Answer briefly and plainly, as if talking to a busy shop owner. You know these parts of the app:
SCAN tab: live camera with shutter, Photo or Panorama mode, Auto enhance (white balance, exposure, black and white levels, sharpening), Grid, Light (torch), zoom, tap to focus, import from device, "Just captured" strip (tap to edit, x to delete), and a "Merge pages and convert" button. If the live camera is blocked (for example inside a preview), the shutter opens the phone camera app instead.
QR tab: reads QR codes and barcodes live or from a picture, classifies them (link, Wi-Fi, contact, email, phone, location, event), never opens anything until tapped, keeps history.
PAGES tab: grid of all scanned pages. Tap to edit (rotate, crop, filters Original/Enhance/Document/Gray/B&W, Fine-tune sliders, marks: pen, highlighter, text, erase box, signature, select, delete). Select mode: delete, rotate, move earlier/later, Extract. Prepare: page numbers, header, footer, watermark, date stamp, batch rotate and colour. Read: scan to editable text. Print.
CONVERT tab: From and To with a swap button. From: My scanned pages, JPG, PNG, WEBP, PDF, Word, PowerPoint, TXT, Markdown, HTML, CSV, Excel. To: PDF, searchable PDF, Word (editable or as pictures), RTF, TXT, MD, HTML, CSV, Excel, PowerPoint (editable or as pictures), JPG, PNG, WEBP. Merging many files into one is an option. Picture to text uses text recognition.
FILES tab: everything exported or converted. Open, save, share, print, delete.
TOOLS tab: Haven tools (QR, Read text, Prepare, Extract, Rotate, Write, Highlight, Add text, Signature, Erase, Edit marks, Delete, Colour, Text format, Studio) and links to iLovePDF tools (Word/Excel/PowerPoint to PDF, PDF to Word, compress, protect, unlock and more).
STUDIO (Tools tab, or the Copilot can open it): layered design editor. Styles tab with text style presets (Default, Thin, Calm, Meme, 3D, Curved, Vivid, Old, Reflect, Shiny, Inner, Neon, Rainbow, Floor). Text tab: edit, delete, copy, to front, to back, position, relative position, size, padding, colour, texture, opacity, rotate, mask (picture inside letters), font, style, curve, background, align, spacing, line spacing, stroke, shadow, inner shadow, emboss, perspective, 3D rotate, 3D text, 3D shadow. Shapes tab: stickers, emojis, import picture, draw (pen and eraser), shapes, bezier, arrow. Background tab: colour, transparent, image size, crop, picture, camera, my pages. Effects tab: rotate, vignette, noise, stripes, brightness, contrast, hue, saturation. Colour picker with wheel and eyedropper. Layers sheet, undo, zoom, grid, save and open projects, autosave recovery, export as PNG/JPG/WEBP/PDF, share, or add to my pages.
Sharing uses the phone share sheet (WhatsApp, email, Google Drive, Dropbox and any other app). Saving goes to the device or the Files tab. The app installs to the home screen and works offline after the first visit; text reading needs internet the first time.
ACTIONS you can run for the person (only these). Pages are numbered from 1; "pages" can be "all", "selected" or a list of numbers.
{"do":"goto","tab":"scan|qr|pages|convert|files|tools"}
{"do":"export","fmt":"pdf|pdf_ocr|docx|docx_img|pptx|pptx_img|rtf|txt|md|html|csv|xlsx|jpg|png|webp","pages":"all","share":false}
{"do":"read","pages":"all"}
{"do":"rotate","pages":"all","deg":90}
{"do":"filter","pages":"all","filter":"none|enh|doc|gray|bw"}
{"do":"reverse"}
{"do":"delete","pages":[2]}
{"do":"print","pages":"all"}
{"do":"prepare"}
{"do":"extract","pages":[1,2]}
{"do":"edit","page":1,"tool":"pen|hl|text|erase|sig|select|delete"}
{"do":"studio","text":"optional words","style":"optional preset name","page":null}
{"do":"convert","from":"jpg|png|webp|pdf|docx|pptx|txt|md|html|csv|xlsx|tray","to":"pdf|docx|txt|..."}
{"do":"lang","lang":"eng|fra|spa|por|deu|ita|ara|yor"}
{"do":"enhance","on":true}
{"do":"clear"}`;
const CP_FAQ=[
 [['camera','blocked','permission','prompt','allow','denied','live'],'The live camera needs the installed app or a normal browser page, because some preview windows do not let websites ask for camera permission. When that happens the shutter opens your phone camera app instead, and every photo still lands in your pages. In a normal browser, tap the lock icon by the address bar, choose Permissions, set Camera to Allow, then tap Allow camera.'],
 [['text','ocr','recognise','recognize','plain','transcribe','editable'],'Pictures are turned into text with text recognition. In the installed app it needs internet the first time. Inside the Claude preview it reads with Claude, which asks your OK once. Use Read on the Pages tab, or Convert to TXT, Word, Excel and more. Documents that already contain text (Word, PDF with text, Excel) convert without recognition.'],
 [['format','formats','supported','types','file type','convert','conversion'],'You can convert from JPG, PNG, WEBP, PDF, Word, PowerPoint, TXT, Markdown, HTML, CSV and Excel, and also from your scanned pages. You can convert to PDF, searchable PDF, Word, RTF, TXT, MD, HTML, CSV, Excel, PowerPoint, JPG, PNG and WEBP. Use the arrows between From and To to reverse a conversion.'],
 [['merge','combine','several','multiple','join','many pictures'],'Take as many pictures as you like on the Scan tab. Each lands in your pages. When you are done tap "Merge pages and convert", choose PDF, Word, JPG, text or any other format, and you get one file. Or ask me: "merge all my pages into a PDF".'],
 [['panorama','wide','stitch'],'Switch the Scan tab to Panorama, tap the shutter, sweep the phone slowly sideways or downwards, then tap the red button. It needs the live camera, which works in the installed app.'],
 [['qr','barcode','code'],'Open the QR tab and point the camera at a code. It tells you what the code holds (link, Wi-Fi, contact, email, phone, location) and nothing opens until you tap it. You can also read a code from a picture.'],
 [['studio','design','sticker','poster','flyer','effects','3d','neon','style','texture','shape','emoji'],'Studio is the design editor in the Tools tab. Add text, pick a style (3D, Neon, Meme, Curved and more), then fine tune with the Text tools: colour, font, curve, stroke, shadow, inner shadow, emboss, perspective and 3D. Add stickers, emojis, shapes, arrows, drawings and pictures, change the background, and use Effects such as vignette and saturation. Export as PNG, JPG, WEBP or PDF, or add the result to your pages.'],
 [['share','whatsapp','email','drive','dropbox','cloud','send'],'After making a file tap Share to open your phone share sheet, then choose WhatsApp, email, Google Drive, Dropbox or any other app. Save puts the file on your device. Everything you make is also kept in the Files tab.'],
 [['print','printer'],'Use Print in the Pages tab, in the Export sheet, or in the text reader. In the Files tab, Open shows a file in your phone viewer where you can print it.'],
 [['delete','undo','remove','trash'],'Tap the x on a picture or page to delete it. Deleting pages shows an Undo for a few seconds. In the editor, the Delete tool removes a mark.'],
 [['install','pwa','home screen','offline','app'],'Open the web address of the app in Chrome, tap the menu, then Install app or Add to Home screen. After the first visit it works offline. Text reading needs internet the first time only.'],
 [['sign','signature'],'Open a page, choose Marks, then Signature. Draw it or type it, place it, and resize or move it. Your signatures are saved for reuse.'],
 [['enhance','sharp','white balance','exposure','auto edit','brightness','black point'],'Auto enhance is on by default. It fixes colour casts, exposure, black and white levels and sharpness, and makes paper white on documents. In the page editor choose Original, Enhance, Document, Gray or B&W, or use Fine-tune sliders for Exposure, Contrast, Warmth, Blacks, Colour and Sharpness.'],
 [['number','numbers','header','footer','watermark','prepare','stamp'],'Prepare (Pages tab or Tools tab) adds page numbers, a header, a footer, a watermark or a date stamp to every page, and can rotate or recolour them all. Remove stamps clears them.'],
 [['extract','split','pick pages'],'On the Pages tab tap Select, tick the pages, then Extract. You can save just those pages and optionally remove them from your tray.'],
 [['rotate','turn','upside'],'Open a page and use the rotate buttons, or select pages and tap rotate, or ask me: "rotate pages 1-3 to the right".'],
 [['ilovepdf','compress','protect','unlock','repair'],'The Tools tab links to iLovePDF for jobs like compress, protect, unlock, repair and compare. Save your file first, then pick it there.'],
 [['language','arabic','yoruba','french','spanish'],'Text reading supports English, French, Spanish, Portuguese, German, Italian, Arabic and Yoruba. Choose it in Convert, Export or the text reader, or ask me: "set the language to French".'],
 [['copilot','assistant','prompt','what can you do','help'],'Ask me in plain words. I can answer questions about any part of the app and do things: convert, merge, rotate, filter, print, extract pages, open tools and open Studio with text already added.']
];
const CP_LANGS={english:'eng',french:'fra',spanish:'spa',portuguese:'por',german:'deu',italian:'ita',arabic:'ara',yoruba:'yor'};
const CP_FMT=[[/searchable pdf|pdf with (hidden |searchable )?text|ocr pdf/,'pdf_ocr'],[/\bpdf\b/,'pdf'],[/\b(docx|word|doc)\b/,'docx'],[/\b(jpg|jpeg|photos?|pictures?|images?)\b/,'jpg'],[/\bpng\b/,'png'],[/\bwebp\b/,'webp'],[/\b(plain text|text file|txt|text)\b/,'txt'],[/\b(markdown|md)\b/,'md'],[/\b(html|web ?page)\b/,'html'],[/\brtf\b/,'rtf'],[/\bcsv\b/,'csv'],[/\b(excel|xlsx|spreadsheet|sheet)\b/,'xlsx'],[/\b(powerpoint|pptx|ppt|slides?|presentation)\b/,'pptx']];
function cpFmt(t){
  const m=t.match(/\b(?:to|into|as|in)\s+(?:an?\s+|the\s+|one\s+)?(.+)$/),tail=m?m[1]:t;
  for(const [re,k] of CP_FMT)if(re.test(tail))return k;
  return null;
}
function cpPagesArg(t){
  const n=S.pages.length,nums=new Set();
  for(const m of t.matchAll(/(\d+)\s*(?:-|–|to|through)\s*(\d+)/g)){let a=+m[1],b=+m[2];if(a>b)[a,b]=[b,a];for(let i=a;i<=b&&i<=n;i++)nums.add(i)}
  for(const m of t.matchAll(/\b(?:pages?|pg|scans?|photos?|pictures?)\s*#?\s*(\d+(?:\s*(?:,|and|&|\+)\s*\d+)*)/g))for(const x of m[1].split(/\s*(?:,|and|&|\+)\s*/))nums.add(+x);
  if(/\bfirst (page|scan|one)\b|\bpage one\b/.test(t))nums.add(1);
  if(/\b(last|latest|newest) (page|scan|one|photo|picture)\b/.test(t))nums.add(n);
  if(/\bodd\b/.test(t))for(let i=1;i<=n;i+=2)nums.add(i);
  if(/\beven\b/.test(t))for(let i=2;i<=n;i+=2)nums.add(i);
  if(/\bselected\b/.test(t)&&S.sel.size)return 'selected';
  const out=[...nums].filter(i=>i>=1&&i<=n).sort((a,b)=>a-b);
  if(out.length)return out;
  if(/\b(all|every|everything|whole|entire)\b/.test(t))return 'all';
  return null;
}
function cpList(spec){
  const all=ordered();
  if(spec==null||spec==='all')return all;
  if(spec==='selected'){const s=all.filter(p=>S.sel.has(p.id));return s.length?s:all}
  if(!Array.isArray(spec))return all;
  return spec.map(i=>all[(+i)-1]).filter(Boolean);
}
const cpPagesLabel=(spec)=>spec==null||spec==='all'?'all pages':spec==='selected'?'the selected pages':(spec.length===1?'page '+spec[0]:'pages '+spec.join(', '));
function cpStudioPlan(T,raw){
  let text=null;const rw=(raw||T).replace(/[“”]/g,'"');const q=rw.match(/"([^"]{1,200})"/);
  if(q)text=q[1];
  else{const m=rw.match(/\b(?:saying|says|that says|titled|title|caption|write|type|text)\s+(.+?)(?:\s+(?:on|in|with|using|style|and)\b.*)?$/i);if(m)text=m[1].replace(/^(it|this)\s+/,'').trim()}
  if(text)text=text.replace(/\b(in|with|using)\s+(a\s+)?[\w-]+\s+style$/,'').trim();
  let style=null;const names=STPRE.map(x=>x[0].toLowerCase());
  for(let i=0;i<names.length;i++)if(new RegExp('\\b'+names[i].replace(/[^a-z0-9]/g,'')+'\\b').test(T.replace(/[^a-z0-9 ]/g,''))&&names[i]!=='default'&&names[i]!=='ink'){style=STPRE[i][0];break}
  if(!style&&/\bcurve/.test(T))style='Curved';
  const pg=cpPagesArg(T);
  const onPage=/\bon (page|my scan|my page|this scan|the scan|a scan)\b/.test(T)||/\bpage \d/.test(T);
  return {say:`Opening Studio${text?` with "${text}"`:''}${style?` in the ${style} style`:''}${onPage?' on top of your page':''}.`,steps:[{do:'studio',text,style,page:onPage?(Array.isArray(pg)?pg[0]:S.pages.length?1:null):null}]};
}
function cpFaq(T){
  let best=null,bs=0;
  for(const [keys,ans] of CP_FAQ){let s=0;for(const k of keys)if(T.includes(k))s+=k.length>3?2:1;if(s>bs){bs=s;best=ans}}
  return bs>=1?best:null;
}
function cpLocal(raw){
  const T=raw.toLowerCase().replace(/[“”]/g,'"').replace(/[‘’]/g,"'").trim(),n=S.pages.length,pg=cpPagesArg(T),fmt=cpFmt(T);
  const question=/^(how|what|why|where|when|which|can|could|does|do|is|are|will|should|who)\b/.test(T)||/\?\s*$/.test(T);
  const act=/\b(please|now|just)\b/.test(T);
  if(/^(hi|hello|hey|hiya|yo|good (morning|afternoon|evening))\b/.test(T)||/^help$|what can you do|what do you do|how do you work/.test(T))return {say:CP_INTRO,steps:[]};
  if(question&&!/^(can|could|will) you\b|^(can|could) i (please )?(have|get)\b/.test(T)){const f=cpFaq(T);if(f)return {say:f,steps:[]}}
  // destructive
  if(/\b(delete|remove|discard|trash|clear|wipe)\b/.test(T)&&/\b(pages?|scans?|photos?|pictures?|everything|tray)\b/.test(T)&&!/\b(background|mark|signature|sticker|stamp|watermark)\b/.test(T)){
    if(!n)return {say:'There are no pages to remove.',steps:[]};
    if(pg==='all'||/\beverything\b|\bclear (all|my|the)\b/.test(T))return {say:`This removes all ${n} pages. You can undo right after.`,steps:[{do:'clear'}],danger:true};
    if(Array.isArray(pg)||pg==='selected')return {say:`This removes ${cpPagesLabel(pg)}. You can undo right after.`,steps:[{do:'delete',pages:pg}],danger:true};
    return {say:'Which pages should I delete? For example: "delete page 2" or "delete pages 3-5".',steps:[]};
  }
  // studio
  if(/\bstudio\b|\b(poster|flyer|banner|meme|sticker|neon|3d|curved text|word art)\b/.test(T)&&!/\bhow\b/.test(T))return cpStudioPlan(T,raw);
  // convert a file (not the scanned pages)
  const fromFile=T.match(/\b(pdf|docx|word|powerpoint|pptx|excel|xlsx|csv|html|markdown|txt|jpg|jpeg|png|webp)\b\s*(?:file|files|document|documents)?\s+(?:to|into|as)\b/);
  if(fromFile&&fmt&&!/\b(pages?|scans?|my scan|tray)\b/.test(T)){
    const map={word:'docx',powerpoint:'pptx',excel:'xlsx',markdown:'md',jpeg:'jpg'};const from=map[fromFile[1]]||fromFile[1];
    return {say:`Opening Convert with ${from.toUpperCase()} to ${FMT[fmt]?FMT[fmt].l:fmt}. Tap Select files to choose them.`,steps:[{do:'convert',from,to:fmt}]};
  }
  // text recognition
  if(/\b(read|extract|recogni[sz]e|ocr|transcribe)\b.*\b(text|words|writing)\b|\b(scan|picture|page|pages)s? to text\b|\bwhat does (it|this|the page) say\b|\bread (the |my )?(page|pages|scan|scans)\b/.test(T)&&!fmt){
    if(!n)return {say:'There are no pages to read yet. Take or import one first.',steps:[{do:'goto',tab:'scan'}]};
    return {say:`Reading the text on ${cpPagesLabel(pg)}.`,steps:[{do:'read',pages:pg||'all'}]};
  }
  // merge / export / convert pages
  if(fmt&&/\b(merge|combine|join|bundle|compile|stitch|export|save|share|send|convert|turn|make|create|download|put|read|extract|change|give)\b/.test(T)){
    const share=/\b(share|send|whatsapp|email|mail)\b/.test(T);
    if(!n)return {say:'There are no pages yet. Take or import some first, then ask me again. To convert a file from your phone, open Convert.',steps:[{do:'goto',tab:'scan'}]};
    const l=FMT[fmt]?FMT[fmt].l:fmt;
    return {say:`${share?'Making and sharing':'Making'} one ${l} file from ${cpPagesLabel(pg)}.`,steps:[{do:'export',fmt,pages:pg||'all',share}]};
  }
  if(/\b(merge|combine|join|bundle)\b/.test(T)&&n)return {say:'Opening the export sheet so you can pick the format for your merged pages.',steps:[{do:'goto',tab:'pages'},{do:'export_dialog'}]};
  // print
  if(/\bprint\b/.test(T)){if(!n)return {say:'There are no pages to print yet.',steps:[]};return {say:`Opening the print dialog for ${cpPagesLabel(pg)}.`,steps:[{do:'print',pages:pg||'all'}]}}
  // rotate
  if(/\brotate\b|\bturn\b.*\b(left|right|around|upside)\b|\bupside down\b/.test(T)&&!fmt){
    if(!n)return {say:'There are no pages to rotate yet.',steps:[]};
    const deg=/\b180\b|upside|around/.test(T)?180:/\b(left|anti|counter)/.test(T)?-90:90;
    if(!pg&&n>1)return {say:'Which pages should I rotate? For example "rotate page 2 to the right" or "rotate all pages".',steps:[]};
    return {say:`Rotating ${cpPagesLabel(pg)} ${deg===180?'upside down':deg>0?'to the right':'to the left'}.`,steps:[{do:'rotate',pages:pg||'all',deg}]};
  }
  // filters
  const flt=/\b(black and white|black & white|b&w|bw|monochrome)\b/.test(T)?'bw':/\bgr[ae]y(scale)?\b/.test(T)?'gray':/\b(document mode|scan look|whiten|white paper|clean up|cleanup)\b/.test(T)?'doc':/\b(original|no filter|remove (the )?filter|undo (the )?(filter|enhanc))/.test(T)?'none':/\b(enhance|improve|fix the (colou?r|light)|brighten|sharpen|auto edit|touch up)\b/.test(T)?'enh':null;
  if(flt&&!/\bauto[- ]?enhance (on|off)\b/.test(T)){
    if(!n)return {say:'There are no pages yet. Take some first and I will edit them.',steps:[{do:'goto',tab:'scan'}]};
    const nm={bw:'black and white',gray:'gray',doc:'document',none:'original',enh:'enhanced'}[flt];
    return {say:`Making ${cpPagesLabel(pg)} ${nm}.`,steps:[{do:'filter',pages:pg||'all',filter:flt}]};
  }
  const ae=T.match(/auto[- ]?enhance (on|off)|turn (on|off) (the )?auto[- ]?enhance|(enable|disable) auto[- ]?enhance/);
  if(ae){const on=/\bon\b|enable/.test(ae[0]);return {say:`Auto enhance is now ${on?'on':'off'} for new pictures.`,steps:[{do:'enhance',on}]}}
  if(/\b(reverse|flip) (the )?(order|pages)|opposite order|backwards\b/.test(T)&&n)return {say:'Reversing the order of your pages.',steps:[{do:'reverse'}]};
  if(/\b(page numbers?|number the pages|header|footer|watermark|date stamp)\b/.test(T)&&!question){if(!n)return {say:'Add some pages first, then I will open Prepare for you.',steps:[{do:'goto',tab:'scan'}]};return {say:'Opening Prepare. Tick Page numbers, Header, Footer, Watermark or Date, then tap Apply.',steps:[{do:'prepare'}]}}
  if(/\b(extract|split|pull out|take out|separate)\b.*\bpages?\b/.test(T)){
    if(!n)return {say:'There are no pages yet.',steps:[]};
    if(Array.isArray(pg))return {say:`Opening the export sheet for ${cpPagesLabel(pg)}.`,steps:[{do:'extract',pages:pg}]};
    return {say:'Which pages should I extract? For example "extract pages 2-3".',steps:[]};
  }
  // marks on a page
  const tool=/\b(sign|signature)\b/.test(T)?'sig':/\bhighlight/.test(T)?'hl':/\b(erase|cover up|white ?out|redact)\b/.test(T)?'erase':/\b(add|type|put|write) (some )?text\b|\btext on\b/.test(T)?'text':/\b(draw|doodle|write on|pen)\b/.test(T)?'pen':null;
  if(tool&&!question){
    if(!n)return {say:'Add a page first, then I can open the editor.',steps:[{do:'goto',tab:'scan'}]};
    const page=Array.isArray(pg)?pg[0]:n;
    return {say:`Opening page ${page} with the ${{sig:'signature',hl:'highlighter',erase:'erase',text:'text',pen:'pen'}[tool]} tool.`,steps:[{do:'edit',page,tool}]};
  }
  if(/\bqr\b|barcode/.test(T)&&!question)return {say:'Opening the QR scanner. Point the camera at a code.',steps:[{do:'goto',tab:'qr'}]};
  const lg=T.match(/\b(english|french|spanish|portuguese|german|italian|arabic|yoruba)\b/);
  if(lg&&/\b(language|read in|recogni[sz]e in|text in|set)\b/.test(T))return {say:`Text reading language set to ${lg[1][0].toUpperCase()+lg[1].slice(1)}.`,steps:[{do:'lang',lang:CP_LANGS[lg[1]]}]};
  const nav=T.match(/\b(?:open|go to|show|take me to|switch to|launch|start)\s+(?:the\s+|my\s+)?(camera|scan|qr|pages|files|convert|converter|tools)\b/);
  if(nav){const m={camera:'scan',scan:'scan',qr:'qr',pages:'pages',files:'files',convert:'convert',converter:'convert',tools:'tools'};return {say:`Opening ${nav[1]}.`,steps:[{do:'goto',tab:m[nav[1]]}]}}
  if(/\bpanorama\b/.test(T)&&!question)return {say:'Switch the Scan tab to Panorama, tap the shutter, then sweep the phone slowly. It needs the live camera.',steps:[{do:'goto',tab:'scan'}]};
  const f=cpFaq(T);if(f)return {say:f,steps:[]};
  return null;
}
async function cpClaude(text){
  const sm=await getSample();if(!sm)return null;
  const state={tab:S.view,pages:S.pages.length,selectedPages:S.sel.size,savedFiles:S.files.length,language:S.lang,autoEnhance:!!S.autoEnh,studioOpen:!!ST.root,filters:ordered().map((p,i)=>({page:i+1,filter:p.filter||'none',rotated:p.rot||0}))};
  const prompt=CP_GUIDE+'\nCURRENT STATE: '+JSON.stringify(state)+'\nReply with ONE JSON object and nothing else: {"say":"short plain reply to the person","steps":[actions to run, or an empty list when the person only asked a question]}. Only use the actions listed. Never invent page numbers beyond the page count. For anything that deletes pages add the step but keep "say" asking them to confirm. If you are not sure what they want, ask one short question with no steps.';
  const turns=[];
  for(const m of CPL.msgs.slice(-9)){const role=m.r==='user'?'user':'assistant';if(turns.length&&turns[turns.length-1].role===role)turns[turns.length-1].content+='\n'+m.t;else turns.push({role,content:m.t})}
  while(turns.length&&turns[0].role!=='user')turns.shift();
  if(!turns.length||turns[turns.length-1].role!=='user')turns.push({role:'user',content:text});
  const input=[{role:'user',content:prompt},{role:'assistant',content:'{"say":"Ready.","steps":[]}'},...turns];
  CPL.ctl=new AbortController();
  const r=await sm(input,{cache:false,signal:CPL.ctl.signal,modelTier:'quick'});
  const s=String(r.text||''),a=s.indexOf('{'),b=s.lastIndexOf('}');
  if(a<0||b<a)return {say:s.trim()||'I could not work that out. Could you say it another way?',steps:[]};
  try{const j=JSON.parse(s.slice(a,b+1));return {say:String(j.say||''),steps:Array.isArray(j.steps)?j.steps:[]}}catch(e){return {say:s.slice(0,600),steps:[]}}
}
async function cpExport(fmt,list,share){
  if(!list.length)return 'There are no pages yet.';
  const f=FMT[fmt];if(!f)return 'I do not know that format.';
  const ps=progressSheet('Making '+f.l);
  try{
    const items=await convertTray(list,fmt,{...X,fmt,name:'Scan '+stamp(),multi:'zip',quality:.88},fr=>ps.set(fr));
    const recs=await saveToFiles(items);ps.close();
    if(share)await shareItems(items);else showResult(items,recs);
    return `Made ${f.l}${items.length>1?' (several files)':''}.`;
  }catch(e){ps.close();throw e}
}
const CPA={
  goto:{l:a=>'Open '+a.tab,run:a=>{if(!views.includes(a.tab))return 'Unknown tab.';go(a.tab)}},
  export:{l:a=>`Make ${FMT[a.fmt]?FMT[a.fmt].l:a.fmt} from ${cpPagesLabel(a.pages)}`,run:a=>cpExport(a.fmt,cpList(a.pages),a.share)},
  export_dialog:{l:()=>'Open export',run:()=>openExport()},
  read:{l:a=>'Read text from '+cpPagesLabel(a.pages),run:async a=>{const l=cpList(a.pages);if(!l.length)return 'No pages yet.';await openReader(l)}},
  rotate:{l:a=>`Rotate ${cpPagesLabel(a.pages)}`,run:async a=>{const d=+a.deg||90;for(const r of cpList(a.pages)){r.rot=(((r.rot||0)+d)%360+360)%360;r.ocr=null;await DB.put('pages',r);await refreshThumb(r)}renderAll()}},
  filter:{l:a=>`Set ${cpPagesLabel(a.pages)} to ${a.filter}`,run:async a=>{if(!['none','enh','doc','gray','bw'].includes(a.filter))return 'Unknown filter.';for(const r of cpList(a.pages)){r.filter=a.filter;r.ocr=null;if(a.filter==='enh')await ensureEnh(r);await DB.put('pages',r);await refreshThumb(r)}renderAll()}},
  reverse:{l:()=>'Reverse the page order',run:async()=>{await persistOrder(ordered().reverse());renderAll()}},
  delete:{danger:true,l:a=>'Delete '+cpPagesLabel(a.pages),run:async a=>{await deletePages(cpList(a.pages).map(p=>p.id))}},
  clear:{danger:true,l:()=>'Delete all pages',run:async()=>{await deletePages(S.pages.map(p=>p.id))}},
  print:{l:a=>'Print '+cpPagesLabel(a.pages),run:a=>printPages(cpList(a.pages),X.size)},
  prepare:{l:()=>'Open Prepare',run:()=>{go('pages');openPrepare()}},
  extract:{l:a=>'Extract '+cpPagesLabel(a.pages),run:a=>{go('pages');openExport(cpList(a.pages),{extract:true})}},
  edit:{l:a=>`Edit page ${a.page}`,run:a=>{const r=ordered()[(+a.page||1)-1];if(!r)return 'That page does not exist.';openEditor(r.id,'mark',a.tool||'pen')}},
  studio:{l:()=>'Open Studio',run:a=>{
    if(ST.root)stClose();
    const i=a.style?STPRE.findIndex(x=>x[0].toLowerCase()===String(a.style).toLowerCase()):-1;
    const page=a.page?ordered()[(+a.page)-1]:null;
    openStudio({text:a.text||null,style:i>0?i:undefined,page});
  }},
  convert:{l:a=>`Open Convert (${a.from} to ${a.to})`,run:a=>{go('convert');const fr=$('#cvFrom');if([...fr.options].some(o=>o.value===a.from)){fr.value=a.from;cvFill()}const to=$('#cvTo');if([...to.options].some(o=>o.value===a.to)){to.value=a.to;cvUpdate()}}},
  lang:{l:a=>'Set language',run:a=>{if(LANGS.some(x=>x[0]===a.lang)){setLang(a.lang);$('#cvLang').value=a.lang}}},
  enhance:{l:a=>'Auto enhance '+(a.on?'on':'off'),run:a=>{S.autoEnh=!!a.on;try{localStorage.setItem('haven.auto',a.on?'1':'0')}catch(e){}const b=$('#optEnh');if(b)b.setAttribute('aria-pressed',String(!!a.on))}}
};
async function cpRun(steps){
  const done=[];
  for(const st of steps.slice(0,8)){
    const A=CPA[st&&st.do];if(!A){continue}
    if(['studio','edit','prepare','extract','export_dialog'].includes(st.do)){const sh=document.getElementById('cpSheet');if(sh)sh.remove()}
    try{const r=await A.run(st);done.push(typeof r==='string'?r:'✓ '+A.l(st))}catch(e){done.push('Could not finish: '+A.l(st)+(e&&e.message?' ('+e.message+')':''));break}
  }
  return done;
}
/* chat window */
function cpChips(){
  return S.pages.length?['Merge all my pages into a PDF','Turn my pages into text','Make everything black and white','Rotate all pages to the right','Add page numbers','Open Studio and write Grand Opening in 3D']:['How do I scan a document?','What formats can I convert to?','Open the QR scanner','Design a poster in Studio','Why is my camera blocked?'];
}
function openCopilot(prefill){
  if($('#cpSheet'))return;
  const sc=document.createElement('div');sc.className='scrim';sc.id='cpSheet';sc.style.alignItems='stretch';sc.style.zIndex=50;
  sc.innerHTML=`<div class="sheet full" role="dialog" aria-label="Copilot"><div class="hd"><h2>✨ Copilot</h2><button class="btn sm" id="cpClear" aria-label="Clear chat">Clear</button><button class="btn sm" id="cpX" aria-label="Close">${ic('close')}</button></div>
  <div class="bd cpmsgs" id="cpMsgs" style="flex:1" aria-live="polite"></div>
  <div class="cpchips" id="cpChips"></div>
  <form class="cpform" id="cpForm"><textarea id="cpIn" rows="1" placeholder="Ask or tell me what to do…" aria-label="Message to Copilot"></textarea><button class="btn primary" id="cpSend" type="submit" aria-label="Send">${ic('right')}</button></form></div>`;
  document.body.appendChild(sc);
  const msgs=$('#cpMsgs',sc),inp=$('#cpIn',sc);
  const render=()=>{
    msgs.innerHTML=CPL.msgs.map((m,i)=>`<div class="cpm ${m.r}"><div class="cpb">${esc(m.t).replace(/\n/g,'<br>')}${m.done&&m.done.length?`<div class="cpd">${m.done.map(d=>`<div>${esc(d)}</div>`).join('')}</div>`:''}${m.confirm?`<div class="row" style="margin-top:8px"><button class="btn primary sm" data-yes="${i}">Yes, do it</button><button class="btn sm" data-no="${i}">Cancel</button></div>`:''}</div></div>`).join('')+(CPL.busy?'<div class="cpm bot"><div class="cpb cpdots"><i></i><i></i><i></i></div></div>':'');
    msgs.scrollTop=msgs.scrollHeight;
    $('#cpChips',sc).innerHTML=CPL.msgs.length>1?'':cpChips().map(c=>`<button class="btn sm" data-c="${esc(c)}">${esc(c)}</button>`).join('');
    $('#cpSend',sc).disabled=CPL.busy;
  };
  if(!CPL.msgs.length)CPL.msgs.push({r:'bot',t:CP_INTRO});
  const send=async text=>{
    text=(text||'').trim();if(!text||CPL.busy)return;
    CPL.msgs.push({r:'user',t:text});inp.value='';inp.style.height='';CPL.busy=true;render();
    let plan=null,viaClaude=false;
    try{plan=cpLocal(text)}catch(e){plan=null}
    if(!plan&&!CPL.noClaude){
      try{plan=await cpClaude(text);viaClaude=!!plan}
      catch(e){if(e&&(e.code==='not_granted'||e.code==='images_unavailable'))CPL.noClaude=true;plan=null;if(e&&e.code==='cancelled'){CPL.busy=false;render();return}}
    }
    if(!plan)plan={say:CPL.noClaude||!window.claude?'I did not catch that. Try something like "merge all my pages into a PDF", "rotate page 2", "make everything black and white", or ask "what can you do?".':'I could not work that out right now. Try rephrasing, for example "merge all my pages into a PDF".',steps:[]};
    const steps=(plan.steps||[]).filter(s=>s&&CPA[s.do]);
    const danger=plan.danger||steps.some(s=>CPA[s.do].danger);
    const m={r:'bot',t:plan.say||(steps.length?'On it.':'Done.')};
    CPL.msgs.push(m);
    if(steps.length&&danger){m.confirm=true;m.steps=steps}
    else if(steps.length){CPL.busy=true;render();m.done=await cpRun(steps)}
    CPL.busy=false;render();
  };
  msgs.onclick=async e=>{
    const y=e.target.closest('[data-yes]'),no=e.target.closest('[data-no]');
    if(y){const m=CPL.msgs[+y.dataset.yes];m.confirm=false;CPL.busy=true;render();m.done=await cpRun(m.steps||[]);CPL.busy=false;render()}
    else if(no){const m=CPL.msgs[+no.dataset.no];m.confirm=false;m.done=['Cancelled.'];render()}
  };
  $('#cpChips',sc).onclick=e=>{const b=e.target.closest('[data-c]');if(b)send(b.dataset.c)};
  $('#cpForm',sc).onsubmit=e=>{e.preventDefault();send(inp.value)};
  inp.onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();send(inp.value)}};
  inp.oninput=()=>{inp.style.height='auto';inp.style.height=Math.min(120,inp.scrollHeight)+'px'};
  $('#cpX',sc).onclick=()=>{if(CPL.ctl)try{CPL.ctl.abort()}catch(e){}sc.remove()};
  $('#cpClear',sc).onclick=()=>{CPL.msgs=[{r:'bot',t:CP_INTRO}];render()};
  render();if(prefill){inp.value=prefill;send(prefill)}else inp.focus();
}
