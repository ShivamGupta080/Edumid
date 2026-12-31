const http=require('http');
const body=JSON.stringify({email:'mainvendor@demo.edumid',password:'EdumidDemo@123',vendorCode:'DEMO100V'});
const req=http.request({host:'192.168.29.233',port:3000,path:'/api/v1/auth/login',method:'POST',headers:{'Content-Type':'application/json','Content-Length':Buffer.byteLength(body)}},res=>{let d='';res.on('data',c=>d+=c);res.on('end',()=>console.log(res.statusCode, d.slice(0,400)));});
req.write(body);req.end();
