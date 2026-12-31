const http = require('http');
const WS = WebSocket;
function httpGet(url){return new Promise((res,rej)=>{http.get(url,(r)=>{let d='';r.on('data',c=>d+=c);r.on('end',()=>res(d));}).on('error',rej);});}
async function getPage(){
  const list=JSON.parse(await httpGet('http://127.0.0.1:9222/json'));
  const p=list.find(t=>t.type==='page'&&t.url.includes(':8185'));
  return p;
}
async function main(){
  const page=await getPage();
  if(!page){console.log('no page');return;}
  console.log('PAGE',page.id,page.url);
  const ws=new WS(page.webSocketDebuggerUrl);let id=0;const p=new Map();
  const send=(m,pr={})=>new Promise(r=>{const i=++id;p.set(i,r);ws.send(JSON.stringify({id:i,method:m,params:pr}));});
  await new Promise(r=>{ws.onopen=r;});
  ws.onmessage=ev=>{const m=JSON.parse(ev.data);if(m.id&&p.has(m.id)){p.get(m.id)(m.result);p.delete(m.id);}};
  const ej=async e=>{const r=await send('Runtime.evaluate',{expression:e,returnByValue:true,awaitPromise:true});if(r&&r.exceptionDetails){return 'EVALERR:'+String(r.exceptionDetails.exceptionDetails&&r.exceptionDetails.exceptionDetails.text||'').slice(0,200);}return r&&r.result?r.result.value:undefined;};
  const at=await ej('localStorage.getItem("session.accessToken")');
  const rt=await ej('localStorage.getItem("session.refreshToken")');
  const role=await ej('localStorage.getItem("session.role")');
  console.log('LS access',at?at.slice(0,8)+'...':'NONE','refresh',rt?rt.slice(0,8)+'...':'NONE','role',role);
  const probe1=await ej(`fetch('http://192.168.29.233:3000/api/v1/auth/refresh',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({refreshToken:${JSON.stringify(rt)}})}).then(r=>'REFRESH '+r.status).catch(e=>'REFRESH_ERR:'+String(e).slice(0,150))`);
  console.log(probe1);
  const probe2=await ej(`fetch('http://192.168.29.233:3000/api/v1/school/overview',{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer ${at}'}}).then(r=>'OVERVIEW '+r.status).catch(e=>'OVERVIEW_ERR:'+String(e).slice(0,150))`);
  console.log(probe2);
  ws.close();
}
main().catch(e=>{console.log('ERR',e.message);process.exit(1);});
