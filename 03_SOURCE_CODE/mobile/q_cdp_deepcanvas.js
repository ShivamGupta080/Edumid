const http = require('http');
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
  await send('Runtime.enable');
  await sleep(2000);
  // count canvases inside shadow roots
  const deepCanvas=await ej(`(()=>{let n=0;const walk=r=>{if(!r)return;for(const e of r.querySelectorAll('*')){if(e.tagName==='CANVAS')n++;if(e.shadowRoot)walk(e.shadowRoot);}if(r.shadowRoot)walk(r.shadowRoot);};walk(document);return n;})()`);
  console.log('DEEP_CANVAS',deepCanvas);
  // flutter-view content
  const fv=await ej('document.querySelector("flutter-view")?document.querySelector("flutter-view").outerHTML.slice(0,400):"none"');
  console.log('FV',JSON.stringify(fv));
  // any error in window
  const err=await ej('window.__lastError||""');
  console.log('ERR',err);
  ws.close();
}
main().catch(e=>{console.log('ERR',e.message);process.exit(1);});
