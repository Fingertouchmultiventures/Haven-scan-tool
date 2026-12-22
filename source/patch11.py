s=open('src/app.html').read()
js=open('src/seg11.js').read();css=open('src/seg11.css').read()
def rep(old,new,cnt=1):
    global s
    assert s.count(old)==cnt,(old[:60],s.count(old));s=s.replace(old,new)
rep("async function boot(){",js+"\nasync function boot(){")
i=s.index("</style>");s=s[:i]+css+s[i:]
# PC panel: private-link button first
rep('<div class="shpc" id="shPc" hidden>\n    <ol>','<div class="shpc" id="shPc" hidden>\n    <div class="rlgo"><button class="btn primary sm" id="shRelay">🔒 Send with a private link</button><p class="note" style="margin:6px 0 0">Locked on this phone, opens once on the PC, deleted in 1 hour at most.</p></div>\n    <ol>')
rep("  $('#shSys',sc).onclick=()=>sysShare(items);","  $('#shSys',sc).onclick=()=>sysShare(items);\n  $('#shRelay',sc).onclick=()=>{close();rlSend(items)};")
rep(" ['📲','Scan QR','Read a code or barcode',()=>go('qr')],"," ['📥','Receive from phone','Open a private link or code',()=>openReceive()],\n ['📲','Scan QR','Read a code or barcode',()=>go('qr')],")
rep("  buildNav();buildTools();cvFillFrom();wire();wireExtra();cvFill();","  buildNav();buildTools();cvFillFrom();wire();wireExtra();cvFill();rlAuto();")
rep("Send to my PC lists ways to reach a computer (Quick Share, email yourself, cloud, cable, Bluetooth).","Send to my PC makes a private link: the file is locked on your phone, opens once on the computer and is deleted within an hour. It also lists other ways (Quick Share, email yourself, cloud, cable, Bluetooth). On the PC, open the link, or tap Tools then Receive from phone and paste the code.")
rep("window.__docket={openSend,sysShare,printItem,cpVia,","window.__docket={rlSend,openReceive,rlPack,openSend,sysShare,printItem,cpVia,")
open('src/app.html','w').write(s);print('ok',len(s))
