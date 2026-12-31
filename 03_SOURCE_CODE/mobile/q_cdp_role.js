const http = require('http');
const fs = require('fs');
const path = require('path');
const OUT = 'D:/_edumid_main_all/_visual_audit/vendor';
function httpGet(url){return new Promise((res,rej)=>{http.get(url,(r)=>{let d='';r.on('data',c=>d+=c);r.on('end',()=>res(d));}).on('error',rej);});}
async function getPage(){const list=JSON.parse(await httpGet('http://127.0.0.1:9222/json'));return list.find(t=>t.type==='page'&&t.url.includes(':8184'));}
async function main(){
  const page=await getPage();if(!page){console.log('NO_PAGE');return;}
  const ws=new WebSocket(page.webSocketDebuggerUrl);let id=0;const p=new Map();
  const send=(m,pr={})=>new Promise(r=>{const i=++id;p.set(i,r);ws.send(JSON.stringify({id:i,method:m,params:pr}));});
  await new Promise(r=>{ws.onopen=r;});
  ws.onmessage=ev=>{const m=JSON.parse(ev.data);if(m.id&&p.has(m.id)){p.get(m.id)(m.result);p.delete(m.id);}};
  const ej=async e=>{const r=await send('Runtime.evaluate',{expression:e,returnByValue:true,awaitPromise:true});if(r&&r.exceptionDetails){console.log('EVALERR',JSON.stringify(r.exceptionDetails).slice(0,150));return undefined;}return r&&r.result?r.result.value:undefined;};
  const sleep=ms=>new Promise(r=>setTimeout(r,ms));
  const shot=async name=>{const r=await send('Page.captureScreenshot',{format:'png'});if(r&&r.data){fs.writeFileSync(path.join(OUT,name),Buffer.from(r.data,'base64'));console.log('SHOT',name);}else console.log('NOSHOT',name);};
  const click=async (x,y)=>{await send('Input.dispatchMouseEvent',{type:'mousePressed',x,y,button:'left',clickCount:1});await sleep(80);await send('Input.dispatchMouseEvent',{type:'mouseReleased',x,y,button:'left',clickCount:1});};
  const type=async (x,y,text)=>{await click(x,y);await sleep(200);for(const ch of text){await send('Input.dispatchKeyEvent',{type:'keyDown',text:ch,key:ch});await send('Input.dispatchKeyEvent',{type:'keyUp',key:ch});await sleep(10);}await sleep(200);};
  await send('Emulation.setDeviceMetricsOverride',{width:412,height:915,deviceScaleFactor:2,mobile:true});
  // find a labeled element by aria-label
  const findLabel=async(label)=>{return await ej(`(()=>{const els=document.querySelectorAll('[aria-label]');for(const e of els){if((e.getAttribute('aria-label')||'').includes(${JSON.stringify(label)})){const r=e.getBoundingClientRect();return {x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2)};}}return null;})()`);};
  const findRole=async(role)=>{return await ej(`(()=>{const els=document.querySelectorAll('[role]');for(const e of els){if(e.getAttribute('role')===${JSON.stringify(role)}){const r=e.getBoundingClientRect();return {x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2)};}}return null;})()`);};
  // Step: click role dropdown to open, then pick Vendor
  const roleSel=await ej(`(()=>{const els=document.querySelectorAll('*');for(const e of els){const t=e.textContent||'';if(t.trim()==='Principal'&&e.getBoundingClientRect().width>50){const r=e.getBoundingClientRect();return {x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2)};}}return null;})()`);
  console.log('ROLE_SELECT:',JSON.stringify(roleSel));
  if(roleSel){await click(roleSel.x,roleSel.y);await sleep(1000);}
  await shot('V4A_01_role_open.png');
  ws.close();
}
main().catch(e=>{console.log('ERR',e.message);process.exit(1);});
