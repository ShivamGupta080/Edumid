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
  const lr=await postJSON('http://127.0.0.1:3000/api/v1/auth/login',{email:'teacher3231@demo.edumid',password:'EdumidDemo@123',schoolCode:'DEMO100'});
  const lb=JSON.parse(lr.body);
  console.log('LOGIN',lr.status);
  console.log('access',lb.accessToken);
  console.log('refresh',lb.refreshToken);
  const rr=await postJSON('http://127.0.0.1:3000/api/v1/auth/refresh',{refreshToken:lb.refreshToken});
  console.log('REFRESH',rr.status,JSON.stringify(rr.body).slice(0,400));
})();
