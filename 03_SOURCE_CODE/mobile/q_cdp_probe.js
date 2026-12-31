const http = require('http');
function httpGet(url){return new Promise((res,rej)=>{http.get(url,(r)=>{let d='';r.on('data',c=>d+=c);r.on('end',()=>res(d));}).on('error',rej);});}
async function getPage(){
  const list=JSON.parse(await httpGet('http://127.0.0.1:9222/json'));
  let p=list.find(t=>t.type==='page'&&t.url.includes(':8184'));
  if(p) return p;
  // create new tab
  const r=await httpGet('http://127.0.0.1:9222/json/new?http://127.0.0.1:8184/');
  return JSON.parse(r);
}
async function main(){
  const page=await getPage();
  if(!page){console.log('NO_PAGE');return;}
  console.log('PAGE',page.url);
  const ws=new WebSocket(page.webSocketDebuggerUrl);let id=0;const p=new Map();
  const send=(m,pr={})=>new Promise(r=>{const i=++id;p.set(i,r);ws.send(JSON.stringify({id:i,method:m,params:pr}));});
  await new Promise(r=>{ws.onopen=r;});
  ws.onmessage=ev=>{const m=JSON.parse(ev.data);if(m.id&&p.has(m.id)){p.get(m.id)(m.result);p.delete(m.id);}};
  const ej=async e=>{const r=await send('Runtime.evaluate',{expression:e,returnByValue:true,awaitPromise:true});if(r&&r.exceptionDetails){console.log('EVALERR',JSON.stringify(r.exceptionDetails).slice(0,200));return undefined;}return r&&r.result?r.result.value:undefined;};
  const sleep=ms=>new Promise(r=>setTimeout(r,ms));
  await send('Emulation.setDeviceMetricsOverride',{width:412,height:915,deviceScaleFactor:2,mobile:true});
  await send('Page.enable');
  await sleep(3000);
  // dump inputs + buttons + aria labels
  const inputs=await ej('Array.from(document.querySelectorAll("input")).map(i=>({a:i.getAttribute("aria-label"),ph:i.getAttribute("placeholder"),x:Math.round(i.getBoundingClientRect().x),y:Math.round(i.getBoundingClientRect().y),w:Math.round(i.getBoundingClientRect().width),h:Math.round(i.getBoundingClientRect().height)})).slice(0,10)');
  console.log('INPUTS:',JSON.stringify(inputs));
  const btns=await ej('Array.from(document.querySelectorAll("button")).map(b=>({t:(b.textContent||"").trim().slice(0,30),a:b.getAttribute("aria-label"),x:Math.round(b.getBoundingClientRect().x),y:Math.round(b.getBoundingClientRect().y),w:Math.round(b.getBoundingClientRect().width),h:Math.round(b.getBoundingClientRect().height)})).filter(b=>b.w>0&&b.h>0).slice(0,25)');
  console.log('BUTTONS:',JSON.stringify(btns));
  // any semantics nodes
  const sem=await ej('Array.from(document.querySelectorAll("[aria-label]")).map(e=>e.getAttribute("aria-label")).filter(t=>t&&t.trim()).slice(0,30)');
  console.log('ARIA:',JSON.stringify(sem));
  // full text dump (HTML renderer)
  const txt=await ej('(document.body.innerText||"").replace(/\\n+/g," | ").slice(0,600)');
  console.log('TEXT:',txt);
  ws.close();
}
main().catch(e=>{console.log('ERR',e.message);process.exit(1);});
