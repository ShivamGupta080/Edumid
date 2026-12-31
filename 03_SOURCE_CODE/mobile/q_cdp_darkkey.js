const http = require('http');
const fs = require('fs');
function httpGet(url){return new Promise((res,rej)=>{http.get(url,(r)=>{let d='';r.on('data',c=>d+=c);r.on('end',()=>res(d));}).on('error',rej);});}
async function main(){
  const list=JSON.parse(await httpGet('http://127.0.0.1:9222/json'));
  const page=list.find(t=>t.type==='page'&&t.url.includes(':8197'));
  const ws=new WebSocket(page.webSocketDebuggerUrl);let id=0;const p=new Map();
  const send=(m,pr={})=>new Promise(r=>{const i=++id;p.set(i,r);ws.send(JSON.stringify({id:i,method:m,params:pr}));});
  await new Promise(r=>{ws.onopen=r;});
  ws.onmessage=ev=>{const m=JSON.parse(ev.data);if(m.id&&p.has(m.id)){p.get(m.id)(m.result);p.delete(m.id);}};
  const ej=async e=>{const r=await send('Runtime.evaluate',{expression:e,returnByValue:true,awaitPromise:true});if(r&&r.exceptionDetails){return undefined;}return r&&r.result?r.result.value:undefined;};
  const sleep=ms=>new Promise(r=>setTimeout(r,ms));
  await send('Runtime.enable');await send('Page.enable');
  // inspect current localStorage keys
  const keys=await ej('JSON.stringify(Object.keys(localStorage))');
  console.log('LS_KEYS',keys);
  // set both variants
  await ej('(()=>{localStorage.setItem("edumid.theme.mode","dark");localStorage.setItem("flutter.edumid.theme.mode","dark");return JSON.stringify([localStorage.getItem("edumid.theme.mode"),localStorage.getItem("flutter.edumid.theme.mode")]);})()');
  console.log('SET',await ej('JSON.stringify([localStorage.getItem("edumid.theme.mode"),localStorage.getItem("flutter.edumid.theme.mode")])'));
  await send('Page.reload',{ignoreCache:true});
  await sleep(12000);
  const t=await ej('(document.body.innerText||"").replace(/\\n+/g," | ").slice(0,80)');
  console.log('AFTER_RELOAD',JSON.stringify(t));
  ws.close();
}
main().catch(e=>{console.log('ERR',e.message);process.exit(1);});
