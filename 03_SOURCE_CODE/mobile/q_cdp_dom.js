const http = require('http');
function httpGet(url){return new Promise((res,rej)=>{http.get(url,(r)=>{let d='';r.on('data',c=>d+=c);r.on('end',()=>res(d));}).on('error',rej);});}
async function main(){
  const list=JSON.parse(await httpGet('http://127.0.0.1:9222/json'));
  const page=list.find(t=>t.type==='page'&&t.url.includes(':8184'));
  if(!page){console.log('NO_PAGE');return;}
  const ws=new WebSocket(page.webSocketDebuggerUrl);let id=0;const p=new Map();
  const send=(m,pr={})=>new Promise(r=>{const i=++id;p.set(i,r);ws.send(JSON.stringify({id:i,method:m,params:pr}));});
  await new Promise(r=>{ws.onopen=r;});
  ws.onmessage=ev=>{const m=JSON.parse(ev.data);if(m.id&&p.has(m.id)){p.get(m.id)(m.result);p.delete(m.id);}};
  const ej=async e=>{const r=await send('Runtime.evaluate',{expression:e,returnByValue:true,awaitPromise:true});return r&&r.result?r.result.value:undefined;};
  const info=await ej('({canvas:!!document.querySelector("canvas"),sem:!!document.querySelector("flt-semantics"),semHost:!!document.querySelector("flt-semantics-host"),bodyLen:document.body?document.body.innerHTML.length:0})');
  console.log('INFO',JSON.stringify(info));
  const sem=await ej('document.querySelector("flt-semantics-host")?document.querySelector("flt-semantics-host").outerHTML.slice(0,2000):"NO_SEM"');
  console.log('SEM:',JSON.stringify(sem));
  ws.close();
}
main().catch(e=>{console.log('ERR',e.message);process.exit(1);});
