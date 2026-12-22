// Haven relay: holds ENCRYPTED chunks for a short time so a phone can hand a file to a PC.
// The server never sees the key (it lives in the link's # part) or the file names.
const store=require('./_store.js');
const TTL=60*60*1000;            // 1 hour
const MAX_CHUNK=3.3*1024*1024;   // under the 4.5 MB function body limit
const MAX_CHUNKS=9;              // about 25 MB per transfer
const MAX_TOTAL=400*1024*1024;   // everything stored at once
const ID=/^[a-f0-9]{32}$/;
const send=(res,code,body,type)=>{res.statusCode=code;res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');
  if(Buffer.isBuffer(body)){res.setHeader('Content-Type',type||'application/octet-stream');res.end(body)}
  else{res.setHeader('Content-Type','application/json');res.end(JSON.stringify(body))}};
const readBody=async(req,limit)=>{const parts=[];let n=0;for await(const c of req){n+=c.length;if(n<=limit)parts.push(c)}if(n>limit)throw Object.assign(new Error('too big'),{code:413});return Buffer.concat(parts)};
async function sweep(){
  const all=await store.listObj('relay/');const now=Date.now();const kill=[];let total=0;
  const metaAge={};
  for(const o of all){total+=o.size;if(o.pathname.endsWith('/meta.json'))metaAge[o.pathname.split('/')[1]]=o.uploadedAt}
  for(const o of all){const id=o.pathname.split('/')[1];const t=metaAge[id]||o.uploadedAt;if(now-t>TTL)kill.push(o.pathname)}
  await store.delObj(kill);return {total:total,removed:kill.length};
}
module.exports=async function handler(req,res){
  try{
    const u=new URL(req.url,'http://x');const op=u.searchParams.get('op');const id=u.searchParams.get('id')||'';
    if(op==='sweep'){return send(res,200,await sweep())}
    if(!ID.test(id))return send(res,400,{error:'bad id'});
    if(op==='put'&&req.method==='POST'){
      const n=parseInt(u.searchParams.get('n'),10);if(!(n>=0&&n<MAX_CHUNKS))return send(res,400,{error:'bad chunk'});
      const body=await readBody(req,MAX_CHUNK);if(body.length<29)return send(res,400,{error:'empty'});
      const s=await sweep().catch(()=>({total:0}));if(s.total>MAX_TOTAL)return send(res,507,{error:'busy'});
      await store.putObj(`relay/${id}/${n}`,body);return send(res,200,{ok:true});
    }
    if(op==='done'&&req.method==='POST'){
      const count=parseInt(u.searchParams.get('count'),10);if(!(count>=1&&count<=MAX_CHUNKS))return send(res,400,{error:'bad count'});
      await store.putObj(`relay/${id}/meta.json`,Buffer.from(JSON.stringify({count,created:Date.now()})));
      return send(res,200,{ok:true,expires:Date.now()+TTL});
    }
    if(op==='meta'||op==='get'){
      const raw=await store.getObj(`relay/${id}/meta.json`);if(!raw)return send(res,404,{error:'gone'});
      const m=JSON.parse(raw.toString());if(Date.now()-m.created>TTL){await store.delObj((await store.listObj(`relay/${id}/`)).map(o=>o.pathname));return send(res,404,{error:'gone'})}
      if(op==='meta')return send(res,200,{count:m.count,expires:m.created+TTL});
      const n=parseInt(u.searchParams.get('n'),10);if(!(n>=0&&n<m.count))return send(res,400,{error:'bad chunk'});
      const c=await store.getObj(`relay/${id}/${n}`);if(!c)return send(res,404,{error:'gone'});return send(res,200,c);
    }
    if(op==='del'&&req.method==='POST'){await store.delObj((await store.listObj(`relay/${id}/`)).map(o=>o.pathname));return send(res,200,{ok:true})}
    return send(res,404,{error:'unknown'});
  }catch(e){return send(res,e&&e.code===413?413:500,{error:e&&e.code===413?'too big':'server error'})}
};
