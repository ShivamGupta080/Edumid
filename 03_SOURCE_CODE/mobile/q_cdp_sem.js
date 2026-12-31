const http = require('http');
const fs = require('fs');
const path = require('path');
const OUT = 'D:/_edumid_main_all/_visual_audit/vendor';
if (!fs.existsSync(OUT)) fs.mkdirSync(OUT, { recursive: true });
function httpGet(url){return new Promise((res,rej)=>{http.get(url,(r)=>{let d='';r.on('data',c=>d+=c);r.on('end',()=>res(d));}).on('error',rej);});}
async function getPage(){const list=JSON.parse(await httpGet('http://127.0.0.1:9222/json'));return list.find(t=>t.type==='page'&&t.url.includes(':8184'));}
async function main(){
  let page=await getPage();
  if(!page){console.log('NO_PAGE');return;}
  const ws=new WebSocket(page.webSocketDebuggerUrl);let id=0;const p=new Map();
  const send=(m,pr={})=>new Promise(r=>{const i=++id;p.set(i,r);ws.send(JSON.stringify({id:i,method:m,params:pr}));});
  await new Promise(r=>{ws.onopen=r;});
  ws.onmessage=ev=>{const m=JSON.parse(ev.data);if(m.id&&p.has(m.id)){p.get(m.id)(m.result);p.delete(m.id);}};
  const ej=async e=>{const r=await send('Runtime.evaluate',{expression:e,returnByValue:true,awaitPromise:true});if(r&&r.exceptionDetails){console.log('EVALERR',JSON.stringify(r.exceptionDetails).slice(0,200));return undefined;}return r&&r.result?r.result.value:undefined;};
  const sleep=ms=>new Promise(r=>setTimeout(r,ms));
  const shot=async name=>{const r=await send('Page.captureScreenshot',{format:'png'});if(r&&r.data){fs.writeFileSync(path.join(OUT,name),Buffer.from(r.data,'base64'));console.log('SHOT',name);}else console.log('NOSHOT',name);};
  await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride',{width:412,height:915,deviceScaleFactor:2,mobile:true});
  // Enable semantics by clicking the placeholder
  await ej('document.querySelector("flt-semantics-placeholder")?.click(); "ok"');
  await sleep(2500);
  // Dump semantics tree text
  const semText=await ej('Array.from(document.querySelectorAll("flt-semantics, [aria-label]")).map(e=>e.getAttribute("aria-label")||e.textContent).filter(t=>t&&t.trim()).slice(0,60)');
  console.log('SEM_TEXTS:',JSON.stringify(semText));
  ws.close();
}
main().catch(e=>{console.log('ERR',e.message);process.exit(1);});
