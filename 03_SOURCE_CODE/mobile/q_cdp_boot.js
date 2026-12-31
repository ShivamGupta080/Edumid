const http = require('http');
function httpGet(url){return new Promise((res,rej)=>{http.get(url,(r)=>{let d='';r.on('data',c=>d+=c);r.on('end',()=>res(d));}).on('error',rej);});}
async function main(){
  const list=JSON.parse(await httpGet('http://127.0.0.1:9222/json'));
  const page=list.find(t=>t.type==='page'&&t.url.includes(':8197'));
  const ws=new WebSocket(page.webSocketDebuggerUrl);let id=0;const p=new Map();
  const send=(m,pr={})=>new Promise(r=>{const i=++id;p.set(i,r);ws.send(JSON.stringify({id:i,method:m,params:pr}));});
  await new Promise(r=>{ws.onopen=r;});
  ws.onmessage=ev=>{const m=JSON.parse(ev.data);if(m.id&&p.has(m.id)){p.get(m.id)(m.result);p.delete(m.id);}};
  const ej=async e=>{const r=await send('Runtime.evaluate',{expression:e,returnByValue:true,awaitPromise:true});if(r&&r.exceptionDetails){console.log('EVALERR',JSON.stringify(r.exceptionDetails).slice(0,250));return undefined;}return r&&r.result?r.result.value:undefined;};
  const sleep=ms=>new Promise(r=>setTimeout(r,ms));
  await send('Runtime.enable');
  console.log('flutter-view',await ej('document.querySelectorAll("flutter-view").length'));
  console.log('glass-pane',await ej('document.querySelectorAll("flt-glass-pane,flt-scene-host").length'));
  console.log('canvas',await ej('document.querySelectorAll("canvas").length'));
  console.log('bodyHtmlLen',await ej('document.body.innerHTML.length'));
  console.log('scriptCount',await ej('document.querySelectorAll("script").length'));
  console.log('perf',await ej('JSON.stringify(performance.getEntriesByType("resource").map(r=>r.name.split("/").pop()).filter(Boolean).slice(-15))'));
  ws.close();
}
main().catch(e=>{console.log('ERR',e.message);process.exit(1);});
