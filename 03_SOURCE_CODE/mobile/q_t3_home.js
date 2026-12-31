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
  // 1) login via backend API to get real tokens
  const lr=await postJSON('http://127.0.0.1:3000/api/v1/auth/login',{email:'teacher3231@demo.edumid',password:'EdumidDemo@123',schoolCode:'DEMO100'});
  const lb=JSON.parse(lr.body);
  console.log('LOGIN',lr.status,'role',lb.role,'access',lb.accessToken&&lb.accessToken.slice(0,12),'refresh',lb.refreshToken&&lb.refreshToken.slice(0,12));
  if(!lb.accessToken){console.log('NO TOKEN');process.exit(1);}
  // 2) CDP to the 8185 page
  const page=await getPage();
  console.log('PAGE',page.id,page.url);
  const ws=new WS(page.webSocketDebuggerUrl);let id=0;const p=new Map();
  const send=(m,pr={})=>new Promise(r=>{const i=++id;p.set(i,r);ws.send(JSON.stringify({id:i,method:m,params:pr}));});
  await new Promise(r=>{ws.onopen=r;});
  ws.onmessage=ev=>{const m=JSON.parse(ev.data);if(m.id&&p.has(m.id)){p.get(m.id)(m.result);p.delete(m.id);}};
  const ej=async e=>{const r=await send('Runtime.evaluate',{expression:e,returnByValue:true,awaitPromise:true});if(r&&r.exceptionDetails){console.log('EVALERR',JSON.stringify(r.exceptionDetails).slice(0,300));return undefined;}return r&&r.result?r.result.value:undefined;};
  const sleep=ms=>new Promise(r=>setTimeout(r,ms));
  const shot=async(name)=>{const r=await send('Page.captureScreenshot',{format:'png'});if(r&&r.data){fs.writeFileSync('D:/_edumid_main_all/_visual_audit/teacher/'+name,Buffer.from(r.data,'base64'));console.log('SHOT',name);return r;}return null;};
  await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
  await send('Page.enable');
  await send('Page.reload',{ignoreCache:true});
  await sleep(3000);
  // ensure page is interactive, then set tokens on the 8185 origin
  const ready=await ej('document.readyState');
  console.log('readyState',ready);
  await ej(`localStorage.setItem('session.accessToken',${JSON.stringify(lb.accessToken)});localStorage.setItem('session.refreshToken',${JSON.stringify(lb.refreshToken)});`);
  console.log('tokens set');
  await ej('location.reload();');
  await sleep(20000);
  await shot('t3_home.png');
  const info=await ej(`{canvas:!!document.querySelector('canvas'),flt:!!document.querySelector('flt-glass-pane,flt-scene-host'),title:document.title,url:location.href,innerTextLen:(document.body.innerText||'').length}`);
  console.log('INFO',JSON.stringify(info));
  const txt=await ej('(document.body.innerText||"").slice(0,1500)');
  console.log('TEXT::'+txt);
  ws.close();
}
main().catch(e=>{console.log('ERR',e.message);process.exit(1);});
