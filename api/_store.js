// Storage adapter: Vercel Blob (private store). Swapped for an in-memory one in tests.
async function sdk(){return await import('@vercel/blob')}
exports.putObj=async(path,buf)=>{const {put}=await sdk();await put(path,buf,{access:'private',addRandomSuffix:false,allowOverwrite:true,contentType:'application/octet-stream',cacheControlMaxAge:60})};
exports.getObj=async(path)=>{const {get}=await sdk();const r=await get(path,{access:'private',useCache:false});if(!r||!r.stream)return null;return Buffer.from(await new Response(r.stream).arrayBuffer())};
exports.listObj=async(prefix)=>{const {list}=await sdk();const out=[];let cursor;do{const r=await list({prefix,cursor,limit:1000});for(const b of r.blobs)out.push({pathname:b.pathname,size:b.size,uploadedAt:new Date(b.uploadedAt).getTime()});cursor=r.hasMore?r.cursor:undefined}while(cursor);return out};
exports.delObj=async(paths)=>{if(!paths.length)return;const {del}=await sdk();await del(paths)};
