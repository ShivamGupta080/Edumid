const http = require('http');
function httpGet(url){return new Promise((res,rej)=>{http.get(url,(r)=>{let d='';r.on('data',c=>d+=c);r.on('end',()=>res(d));}).on('error',rej);});}
async function main(){
  const list=JSON.parse(await httpGet('http://127.0.0.1:9222/json'));
  for(const t of list.filter(t=>t.type==='page')) console.log('TAB',t.url.slice(0,60),t.title);
  const page=list.find(t=>t.type==='page'&&t.url.includes(':8197'));
  if(!page){console.log('NO 8184 tab');return;}
  const ws=new WebSocket(page.webSocketDebuggerUrl);let id=0;const p=new Map();
  const send=(m,pr={})=>new Promise(r=>{const i=++id;p.set(i,r);ws.send(JSON.stringify({id:i,method:m,params:pr}));});
  await new Promise(r=>{ws.onopen=r;});
  ws.onmessage=ev=>{const m=JSON.parse(ev.data);if(m.id&&p.has(m.id)){p.get(m.id)(m.result);p.delete(m.id);}};
  const ej=async e=>{const r=await send('Runtime.evaluate',{expression:e,returnByValue:true,awaitPromise:true});if(r&&r.exceptionDetails){console.log('EVALERR',JSON.stringify(r.exceptionDetails).slice(0,200));return undefined;}return r&&r.result?r.result.value:undefined;};
  const sleep=ms=>new Promise(r=>setTimeout(r,ms));
  await sleep(2000);
  console.log('URL',page.url);
  console.log('BODY_LEN',await ej('document.body?document.body.innerHTML.length:-1'));
  console.log('FLUTTER?',await ej('typeof window._flutter_loaded'));
  console.log('CANVAS?',await ej('document.querySelectorAll("canvas").length'));
  console.log('FULLTEXT',await ej('(document.body.innerText||"").replace(/\\n+/g," | ").slice(0,300)'));
  ws.close();
}
main().catch(e=>{console.log('ERR',e.message);process.exit(1);});
