const http = require('http');
const fs = require('fs');
const WS = WebSocket;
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
function httpGet(url){return new Promise((res,rej)=>{http.get(url,(r)=>{let d='';r.on('data',c=>d+=c);r.on('end',()=>res(d));}).on('error',rej);});}
async function getPage(){
  const list=JSON.parse(await httpGet('http://127.0.0.1:9222/json'));
  const p=list.find(t=>t.type==='page'&&t.url.includes(':8185'));
  if(p) return p;
  return new Promise((res,rej)=>{const r=http.request('http://127.0.0.1:9222/json/new?http://127.0.0.1:8185/',{method:'PUT'},resp=>{let d='';resp.on('data',c=>d+=c);resp.on('end',()=>res(JSON.parse(d)));});r.on('error',rej);r.end();});
}
async function main(){
  const lr=await postJSON('http://127.0.0.1:3000/api/v1/auth/login',{email:'teacher3231@demo.edumid',password:'EdumidDemo@123',schoolCode:'DEMO100'});
  const lb=JSON.parse(lr.body);
  console.log('LOGIN',lr.status,'role',lb.role);
  const page=await getPage();
  console.log('PAGE',page.id,page.url);
  const ws=new WS(page.webSocketDebuggerUrl);let id=0;const p=new Map();
  const send=(m,pr={})=>new Promise(r=>{const i=++id;p.set(i,r);ws.send(JSON.stringify({id:i,method:m,params:pr}));});
  await new Promise(r=>{ws.onopen=r;});
  ws.onmessage=ev=>{const m=JSON.parse(ev.data);if(m.id&&p.has(m.id)){p.get(m.id)(m.result);p.delete(m.id);}};
  const ej=async e=>{const r=await send('Runtime.evaluate',{expression:e,returnByValue:true,awaitPromise:true});if(r&&r.exceptionDetails){console.log('EVALERR',String(r.exceptionDetails.exceptionDetails&&r.exceptionDetails.exceptionDetails.text||'').slice(0,200));return undefined;}return r&&r.result?r.result.value:undefined;};
  const sleep=ms=>new Promise(r=>setTimeout(r,ms));
  const shot=async(name)=>{const r=await send('Page.captureScreenshot',{format:'png'});if(r&&r.data){fs.writeFileSync('D:/_edumid_main_all/_visual_audit/teacher/'+name,Buffer.from(r.data,'base64'));console.log('SHOT',name);}return null;};
  await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
  await send('Page.enable');
  await send('Page.navigate',{url:'http://127.0.0.1:8185/'});
  await sleep(2500);
  // set tokens on the 8185 origin BEFORE Flutter reads them
  await ej(`localStorage.setItem('session.accessToken',${JSON.stringify(lb.accessToken)});localStorage.setItem('session.refreshToken',${JSON.stringify(lb.refreshToken)});localStorage.setItem('session.role','teacher');`);
  console.log('tokens set, stored=',await ej('localStorage.getItem("session.accessToken")?1:0, localStorage.getItem("session.role")'));
  // test API reachability from browser origin
  const probe=await ej(`fetch('http://192.168.29.233:3000/api/v1/school/overview',{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer ${lb.accessToken}'}}).then(r=>r.status+':'+r.text().slice(0,120)).catch(e=>'FETCH_ERR:'+String(e).slice(0,120))`);
  console.log('PROBE',probe);
  await send('Page.navigate',{url:'http://127.0.0.1:8185/'});
  await sleep(25000);
  await shot('t3_home2.png');
  const info=await ej(`{canvas:!!document.querySelector('canvas'),storage:!!localStorage.getItem('session.accessToken'),url:location.href}`);
  console.log('INFO',JSON.stringify(info));
  ws.close();
}
main().catch(e=>{console.log('ERR',e.message);process.exit(1);});
