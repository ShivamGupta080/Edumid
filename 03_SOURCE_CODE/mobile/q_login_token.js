const http = require('http');
function postJSON(url, body){
  return new Promise((res,rej)=>{
    const d=JSON.stringify(body||{});
    const u=new URL(url);
    const req=http.request({hostname:u.hostname,port:u.port,path:u.pathname,method:'POST',headers:{'Content-Type':'application/json','Content-Length':Buffer.byteLength(d)}},r=>{
      let b='';r.on('data',c=>b+=c);r.on('end',()=>res({status:r.statusCode,body:b}));
    });
    req.on('error',rej);req.write(d);req.end();
  });
}
(async()=>{
  try{
    const r=await postJSON('http://127.0.0.1:3000/api/v1/auth/login',{email:'teacher3231@demo.edumid',password:'EdumidDemo@123',schoolCode:'DEMO100'});
    console.log('STATUS',r.status);
    console.log('BODY',JSON.stringify(r.body).slice(0,1500));
  }catch(e){console.log('ERR',e.message);}
})();
