const http = require('http');
function httpGet(url){return new Promise((res,rej)=>{http.get(url,(r)=>{let d='';r.on('data',c=>d+=c);r.on('end',()=>res(d));}).on('error',rej);});}
async function main(){
  const list=JSON.parse(await httpGet('http://127.0.0.1:9222/json'));
  const page=list.find(t=>t.type==='page'&&t.url.includes(':8197'));
  const ws=new WebSocket(page.webSocketDebuggerUrl);let id=0;const p=new Map();
  const send=(m,pr={})=>new Promise(r=>{const i=++id;p.set(i,r);ws.send(JSON.stringify({id:i,method:m,params:pr}));});
  await new Promise(r=>{ws.onopen=r;});
  ws.onmessage=ev=>{const m=JSON.parse(ev.data);if(m.id&&p.has(m.id)){p.get(m.id)(m.result);p.delete(m.id);}};
  const ej=async e=>{const r=await send('Runtime.evaluate',{expression:e,returnByValue:true,awaitPromise:true});if(r&&r.exceptionDetails){console.log('E',JSON.stringify(r.exceptionDetails).slice(0,150));return undefined;}return r&&r.result?r.result.value:undefined;};
  const sleep=ms=>new Promise(r=>setTimeout(r,ms));
  await send('Runtime.enable');
  // find the placeholder
  const ph=await ej('(()=>{const p=document.querySelector("flt-semantics-placeholder, flutter-view");if(!p)return null;const r=p.getBoundingClientRect();return{x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2),tag:p.tagName};})()');
  console.log('PLACEHOLDER',JSON.stringify(ph));
  // try dispatching focus / click on the placeholder
  await ej('(()=>{const p=document.querySelector("flt-semantics-placeholder");if(p){p.focus();p.dispatchEvent(new MouseEvent("click",{bubbles:true}));}return true;})()');
  await sleep(2000);
  const c=await ej('document.querySelectorAll("flt-semantics").length');
  console.log('SEM_AFTER',c);
  const inputs=await ej('document.querySelectorAll("input").length');
  console.log('INPUT_AFTER',inputs);
  // also try clicking on the flutter view
  const fv=await ej('(()=>{const p=document.querySelector("flutter-view");if(!p)return null;const r=p.getBoundingClientRect();return{x:Math.round(r.x+r.width/2),y:Math.round(r.y+100)};})()');
  if(fv){await send('Input.dispatchMouseEvent',{type:'mousePressed',x:fv.x,y:fv.y,button:'left',clickCount:1});await send('Input.dispatchMouseEvent',{type:'mouseReleased',x:fv.x,y:fv.y,button:'left',clickCount:1});}
  await sleep(1500);
  console.log('SEM_AFTER_CLICK',await ej('document.querySelectorAll("flt-semantics").length'));
  console.log('INPUT_AFTER_CLICK',await ej('document.querySelectorAll("input").length'));
  ws.close();
}
main().catch(e=>{console.log('ERR',e.message);process.exit(1);});
