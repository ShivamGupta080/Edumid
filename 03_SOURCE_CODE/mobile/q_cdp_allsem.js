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
  await send('Runtime.enable');
  // trigger semantics by clicking the placeholder
  await ej('(()=>{const p=document.querySelector("flt-semantics-placeholder");if(p){p.focus();p.dispatchEvent(new MouseEvent("click",{bubbles:true}));}return !!p;})()');
  await new Promise(r=>setTimeout(r,1500));
  const n=await ej('document.querySelectorAll("flt-semantics").length');
  console.log('SEMCOUNT',n);
  const s=await ej(`(()=>{const all=[];const walk=r=>{if(!r)return;for(const e of r.querySelectorAll('*')){if(e.tagName&&e.tagName.toLowerCase().includes('semantics'))all.push(e);if(e.shadowRoot)walk(e.shadowRoot);}if(r.shadowRoot)walk(r.shadowRoot);};walk(document);return all.map(e=>{const r=e.getBoundingClientRect();return{t:(e.textContent||'').trim().slice(0,24),x:Math.round(r.x),y:Math.round(r.y),w:Math.round(r.width),h:Math.round(r.height)}}).filter(v=>v.t&&v.w>10&&v.h>8).slice(0,50);})()`);
  console.log(JSON.stringify(s));
  ws.close();
}
main().catch(e=>{console.log('ERR',e.message);process.exit(1);});
