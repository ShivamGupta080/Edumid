const http = require('http');
function get(url){
  return new Promise((res,rej)=>{
    const u=new URL(url);
    const req=http.get({hostname:u.hostname,port:u.port,path:u.pathname},r=>{
      let b='';r.on('data',c=>b+=c);r.on('end',()=>res({status:r.statusCode,headers:r.headers,body:b}));
    });
    req.on('error',rej);req.end();
  });
}
(async()=>{
  for(const p of ['/','/index.html','/main.dart.js','/flutter_service_worker.js']){
    try{
      const r=await get('http://127.0.0.1:8185'+p);
      console.log(p,'->',r.status,'ctype',r.headers['content-type'],'len',r.body.length,'head',JSON.stringify(r.body.slice(0,80)));
    }catch(e){console.log(p,'ERR',e.message);}
  }
})();
