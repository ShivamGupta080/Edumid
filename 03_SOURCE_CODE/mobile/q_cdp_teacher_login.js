const http = require('http');
const fs = require('fs');
function httpGet(url){return new Promise((res,rej)=>{http.get(url,(r)=>{let d='';r.on('data',c=>d+=c);r.on('end',()=>res(d));}).on('error',rej);});}
async function getPage(){
  const list=JSON.parse(await httpGet('http://127.0.0.1:9222/json'));
  const p=list.find(t=>t.type==='page'&&t.url.includes(':8197'));
  if(p) return p;
  return new Promise((res,rej)=>{const r=http.request('http://127.0.0.1:9222/json/new?http://127.0.0.1:8197/',{method:'PUT'},resp=>{let d='';resp.on('data',c=>d+=c);resp.on('end',()=>res(JSON.parse(d)));});r.on('error',rej);r.end();});
}
async function main(){
  const page=await getPage();
  const ws=new WebSocket(page.webSocketDebuggerUrl);let id=0;const p=new Map();
  const send=(m,pr={})=>new Promise(r=>{const i=++id;p.set(i,r);ws.send(JSON.stringify({id:i,method:m,params:pr}));});
  await new Promise(r=>{ws.onopen=r;});
  ws.onmessage=ev=>{const m=JSON.parse(ev.data);if(m.id&&p.has(m.id)){p.get(m.id)(m.result);p.delete(m.id);}};
  const ej=async e=>{const r=await send('Runtime.evaluate',{expression:e,returnByValue:true,awaitPromise:true});if(r&&r.exceptionDetails){console.log('EVALERR',JSON.stringify(r.exceptionDetails).slice(0,200));return undefined;}return r&&r.result?r.result.value:undefined;};
  const sleep=ms=>new Promise(r=>setTimeout(r,ms));
  const click=async(x,y)=>{await send('Input.dispatchMouseEvent',{type:'mousePressed',x,y,button:'left',clickCount:1});await sleep(90);await send('Input.dispatchMouseEvent',{type:'mouseReleased',x,y,button:'left',clickCount:1});};
  const shot=async(name)=>{const r=await send('Page.captureScreenshot',{format:'png'});if(r&&r.data){fs.writeFileSync('D:/_edumid_main_all/_visual_audit/'+name,Buffer.from(r.data,'base64'));console.log('SHOT',name);}};
  const findInput=async label=>await ej(`(()=>{const all=[];const walk=r=>{for(const e of r.querySelectorAll('*')){if(e.tagName==='INPUT')all.push(e);if(e.shadowRoot)walk(e.shadowRoot);}if(r.shadowRoot)walk(r.shadowRoot);};walk(document);for(const i of all){if((i.getAttribute('aria-label')||'').includes(${JSON.stringify(label)})){const r=i.getBoundingClientRect();return{x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2)};}}return null;})()`);
  const clearAll=async()=>{for(let k=0;k<40;k++){await send('Input.dispatchKeyEvent',{type:'keyDown',key:'Backspace'});await send('Input.dispatchKeyEvent',{type:'keyUp',key:'Backspace'});}await sleep(120);};
  const typeInto=async(label,text)=>{
    const pos=await findInput(label);
    console.log('FIELD',label,JSON.stringify(pos));
    if(!pos)return;
    await click(pos.x,pos.y);await sleep(500);
    // select-all + delete
    await send('Input.dispatchKeyEvent',{type:'keyDown',key:'a',modifiers:2,text:'a'});await send('Input.dispatchKeyEvent',{type:'keyUp',key:'a',modifiers:2});
    await send('Input.dispatchKeyEvent',{type:'keyDown',key:'Delete'});await send('Input.dispatchKeyEvent',{type:'keyUp',key:'Delete'});
    await sleep(200);
    await clearAll();
    for(const ch of text){await send('Input.dispatchKeyEvent',{type:'keyDown',key:ch,text:ch,unmodifiedText:ch});await sleep(14);await send('Input.dispatchKeyEvent',{type:'keyUp',key:ch});}
    await sleep(250);
  };

  await send('Emulation.setDeviceMetricsOverride',{width:412,height:915,deviceScaleFactor:2,mobile:true});
  await send('Page.enable');
  await send('Page.reload',{ignoreCache:true});
  await sleep(9000);
  await sleep(3500);

  // select Teacher role
  await click(206,322);await sleep(1300);
  const teacherChip=await ej(`(()=>{const all=[];const walk=r=>{for(const e of r.querySelectorAll('*')){if(e.getAttribute&&e.getAttribute('role')==='button')all.push(e);if(e.shadowRoot)walk(e.shadowRoot);}if(r.shadowRoot)walk(r.shadowRoot);};walk(document);for(const e of all){const t=(e.textContent||'').trim();const a=e.getAttribute('aria-label')||'';if(t.includes('Teacher')||a.includes('Teacher')){const r=e.getBoundingClientRect();if(r.width>10&&r.height>10)return{x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2)};}}return null;})()`);
  console.log('TEACHER_CHIP',JSON.stringify(teacherChip));
  if(teacherChip){await click(teacherChip.x,teacherChip.y);}
  await sleep(1300);
  await shot('teacher_01_role_selected.png');

  await typeInto('School code','DEMO100');
  await typeInto('Registered mobile or school email','teacher3231@demo.edumid');
  await typeInto('Password','EdumidDemo@123');
  await shot('teacher_02_filled.png');
  const vals=await ej(`(()=>{const all=[];const walk=r=>{for(const e of r.querySelectorAll('*')){if(e.tagName==='INPUT')all.push(e);if(e.shadowRoot)walk(e.shadowRoot);}if(r.shadowRoot)walk(r.shadowRoot);};walk(document);return all.map(i=>({a:i.getAttribute('aria-label'),v:i.value})).slice(0,5);})()`);
  console.log('VALUES:',JSON.stringify(vals));

  const signin=await ej(`(()=>{const all=[];const walk=r=>{for(const e of r.querySelectorAll('*')){if(e.getAttribute&&e.getAttribute('role')==='button')all.push(e);if(e.shadowRoot)walk(e.shadowRoot);}if(r.shadowRoot)walk(r.shadowRoot);};walk(document);for(const e of all){const t=(e.textContent||'').trim();if(t==='Sign in'){const r=e.getBoundingClientRect();if(r.width>10&&r.height>10)return{x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2)};}}return null;})()`);
  console.log('SIGNIN',JSON.stringify(signin));
  if(signin){await click(signin.x,signin.y);}
  await sleep(9000);
  await shot('teacher_03_after_login.png');
  const txt=await ej('(document.body.innerText||"").replace(/\\n+/g," | ").slice(0,350)');
  console.log('TEXT:',txt);
  ws.close();
}
main().catch(e=>{console.log('ERR',e.message);process.exit(1);});
