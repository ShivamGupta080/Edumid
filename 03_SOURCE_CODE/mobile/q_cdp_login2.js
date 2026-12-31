const http = require('http');
const fs = require('fs');
const path = require('path');
const OUT = 'D:/_edumid_main_all/_visual_audit/vendor';
function httpGet(url){return new Promise((res,rej)=>{http.get(url,(r)=>{let d='';r.on('data',c=>d+=c);r.on('end',()=>res(d));}).on('error',rej);});}
async function getPage(){const list=JSON.parse(await httpGet('http://127.0.0.1:9222/json'));return list.find(t=>t.type==='page'&&t.url.includes(':8184'));}
async function main(){
  let page=await getPage();
  if(!page){const c=JSON.parse(await httpGet('http://127.0.0.1:9222/json/new?http://127.0.0.1:8184/'));await new Promise(r=>setTimeout(r,6000));page=await getPage();}
  if(!page){console.log('NO_PAGE');return;}
  const ws=new WebSocket(page.webSocketDebuggerUrl);let id=0;const p=new Map();
  const send=(m,pr={})=>new Promise(r=>{const i=++id;p.set(i,r);ws.send(JSON.stringify({id:i,method:m,params:pr}));});
  await new Promise(r=>{ws.onopen=r;});
  ws.onmessage=ev=>{const m=JSON.parse(ev.data);if(m.id&&p.has(m.id)){p.get(m.id)(m.result);p.delete(m.id);}};
  const ej=async e=>{const r=await send('Runtime.evaluate',{expression:e,returnByValue:true,awaitPromise:true});if(r&&r.exceptionDetails){console.log('EVALERR',JSON.stringify(r.exceptionDetails).slice(0,150));return undefined;}return r&&r.result?r.result.value:undefined;};
  const sleep=ms=>new Promise(r=>setTimeout(r,ms));
  const shot=async name=>{const r=await send('Page.captureScreenshot',{format:'png'});if(r&&r.data){fs.writeFileSync(path.join(OUT,name),Buffer.from(r.data,'base64'));console.log('SHOT',name);}else console.log('NOSHOT',name);};
  const click=async (x,y)=>{await send('Input.dispatchMouseEvent',{type:'mousePressed',x,y,button:'left',clickCount:1});await sleep(80);await send('Input.dispatchMouseEvent',{type:'mouseReleased',x,y,button:'left',clickCount:1});};
  const typeText=async (x,y,text)=>{await click(x,y);await sleep(300);await send('Input.insertText',{text});await sleep(250);};
  const findText=async(label,exact=false)=>await ej(`(()=>{for(const e of document.querySelectorAll('*')){const t=(e.textContent||'').trim();if(${exact}?t===${JSON.stringify(label)}:t.includes(${JSON.stringify(label)})){const r=e.getBoundingClientRect();if(r.width>40&&r.height>20)return {x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2)};}}return null;})()`);
  await send('Emulation.setDeviceMetricsOverride',{width:412,height:915,deviceScaleFactor:2,mobile:true});
  // Clear any leftover
  await ej('localStorage.clear(); "ok"');
  // Reload to login
  await send('Page.reload');
  await sleep(7000);
  // enable semantics
  await ej('document.querySelector("flt-semantics-placeholder")?.click(); "ok"');
  await sleep(1500);
  await shot('V4A_01_login.png');
  // Open role dropdown: click "Principal"
  const roleSel=await ej(`(()=>{for(const e of document.querySelectorAll('*')){const t=(e.textContent||'').trim();if(t==='Principal'&&e.getBoundingClientRect().width>50){const r=e.getBoundingClientRect();return {x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2)};}}return null;})()`);
  console.log('ROLE_SEL',JSON.stringify(roleSel));
  if(roleSel){await click(roleSel.x,roleSel.y);await sleep(1000);}
  // Click Vendor option
  const vendor=await findText('Vendor',true);
  console.log('VENDOR_OPT',JSON.stringify(vendor));
  if(vendor){await click(vendor.x,vendor.y);await sleep(800);}
  await shot('V4A_02_role_vendor.png');
  // Now fields: School code (for vendor, this becomes vendor email field?) Actually _vendorScoped changes fields.
  // Dump current labeled inputs
  const fields=await ej(`(()=>{const out=[];for(const e of document.querySelectorAll('[aria-label]')){const a=e.getAttribute('aria-label');const r=e.getBoundingClientRect();if(r.width>100&&r.height>20)out.push({a,x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2)});}return out;})()`);
  console.log('FIELDS:',JSON.stringify(fields));
  ws.close();
}
main().catch(e=>{console.log('ERR',e.message);process.exit(1);});
