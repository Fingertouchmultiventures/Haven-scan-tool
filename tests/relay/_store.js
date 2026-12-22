const M=globalThis.__MEM=globalThis.__MEM||new Map();
exports.putObj=async(p,b)=>{M.set(p,{b:Buffer.from(b),t:Date.now()})};
exports.getObj=async p=>M.has(p)?M.get(p).b:null;
exports.listObj=async pre=>[...M].filter(([k])=>k.startsWith(pre)).map(([k,v])=>({pathname:k,size:v.b.length,uploadedAt:v.t}));
exports.delObj=async ps=>{for(const p of ps)M.delete(p)};
