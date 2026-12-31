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
  const click=async(x,y)=>{await send('Input.dispatchMouseEvent',{type:'mousePressed',x,y,button:'left',clickCount:1});await sleep(120);await send('Input.dispatchMouseEvent',{type:'mouseReleased',x,y,button:'left',clickCount:1});};
  const shot=async name=>{const r=await send('Page.captureScreenshot',{format:'png'});if(r&&r.data){fs.writeFileSync('D:/_edumid_main_all/_visual_audit/'+name,Buffer.from(r.data,'base64'));console.log('SHOT',name);}};
  await send('Runtime.enable');await send('Page.enable');
  // find Product Gallery on More screen
  await ej('(()=>{const p=document.querySelector("flt-semantics-placeholder");if(p){p.focus();p.dispatchEvent(new MouseEvent("click",{bubbles:true}));}return true;})()');
  await sleep(1500);
  const pg=await ej(`(()=>{const all=[];const walk=r=>{if(!r)return;for(const e of r.querySelectorAll('*')){if(e.tagName&&e.tagName.toLowerCase().includes('semantics'))all.push(e);if(e.shadowRoot)walk(e.shadowRoot);}if(r.shadowRoot)walk(r.shadowRoot);};walk(document);for(const e of all){const t=(e.textContent||'').trim();const r=e.getBoundingClientRect();if(t.includes('Product Gallery')&&r.width>100)return{x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2),t:t.slice(0,20)};}return null;})()`);
  console.log('PG',JSON.stringify(pg));
  if(pg){await click(pg.x,pg.y);}
  await sleep(2500);
  console.log('AFTER',JSON.stringify(await ej('(document.body.innerText||"").slice(0,20)')));
  await shot('teacher_products_dark.png');
  await sleep(600);
  await shot('teacher_products_dark2.png');
  ws.close();
}
main().catch(e=>{console.log('ERR',e.message);process.exit(1);});
