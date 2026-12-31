const http = require('http');
const fs = require('fs');
function httpGet(url){return new Promise((res,rej)=>{http.get(url,(r)=>{let d='';r.on('data',c=>d+=c);r.on('end',()=>res(d));}).on('error',rej);});}
async function getPage(){
  const list=JSON.parse(await httpGet('http://127.0.0.1:9222/json'));
  return list.find(t=>t.type==='page'&&t.url.includes(':8197')) || (await new Promise((res,rej)=>{const r=http.request('http://127.0.0.1:9222/json/new?http://127.0.0.1:8197/',{method:'PUT'},resp=>{let d='';resp.on('data',c=>d+=c);resp.on('end',()=>res(JSON.parse(d)));});r.on('error',rej);r.end();}));
}
async function main(){
  const page=await getPage();
  const ws=new WebSocket(page.webSocketDebuggerUrl);let id=0;const p=new Map();
  const send=(m,pr={})=>new Promise(r=>{const i=++id;p.set(i,r);ws.send(JSON.stringify({id:i,method:m,params:pr}));});
  await new Promise(r=>{ws.onopen=r;});
  ws.onmessage=ev=>{const m=JSON.parse(ev.data);if(m.id&&p.has(m.id)){p.get(m.id)(m.result);p.delete(m.id);}};
  const ej=async e=>{const r=await send('Runtime.evaluate',{expression:e,returnByValue:true,awaitPromise:true});if(r&&r.exceptionDetails){return undefined;}return r&&r.result?r.result.value:undefined;};
  const sleep=ms=>new Promise(r=>setTimeout(r,ms));
  const click=async(x,y)=>{await send('Input.dispatchMouseEvent',{type:'mousePressed',x,y,button:'left',clickCount:1});await sleep(90);await send('Input.dispatchMouseEvent',{type:'mouseReleased',x,y,button:'left',clickCount:1});};
  const shot=async name=>{const r=await send('Page.captureScreenshot',{format:'png'});if(r&&r.data){fs.writeFileSync('D:/_edumid_main_all/_visual_audit/'+name,Buffer.from(r.data,'base64'));console.log('SHOT',name);}};
  const inputs=async()=>await ej(`(()=>{const all=[];const walk=r=>{if(!r)return;for(const e of r.querySelectorAll('*')){if(e.tagName==='INPUT')all.push(e);if(e.shadowRoot)walk(e.shadowRoot);}if(r.shadowRoot)walk(r.shadowRoot);};walk(document);return all.map(i=>{const r=i.getBoundingClientRect();return{ph:i.placeholder||i.getAttribute('aria-label')||'',v:i.value,x:Math.round(r.x),y:Math.round(r.y),w:Math.round(r.width),h:Math.round(r.height)}});})()`);
  await send('Runtime.enable');await send('Page.enable');
  // 1. set dark theme in localStorage + reload
  await ej('(()=>{try{localStorage.setItem("edumid.theme.mode","dark");}catch(e){}return true;})()');
  await send('Page.reload',{ignoreCache:true});
  await sleep(12000);
  // 2. login (role likely already Teacher / Coordinator; fill campus code,email,pw)
  await ej('(()=>{const p=document.querySelector("flt-semantics-placeholder");if(p){p.focus();p.dispatchEvent(new MouseEvent("click",{bubbles:true}));}return true;})()');
  await sleep(1500);
  // scroll down to reveal fields
  await send('Input.dispatchMouseEvent',{type:'mouseWheel',x:180,y:400,deltaX:0,deltaY:-350});await sleep(800);
  let cur=await inputs();
  console.log('LOGIN_FIELDS',JSON.stringify(cur.map(i=>i.ph)));
  const setJS=async(idx,text)=>{let c=await inputs();if(!c[idx])return;const f=c[idx];await click(Math.round(f.x+f.w/2),Math.round(f.y+f.h/2));await sleep(500);await ej(`(()=>{const i=document.activeElement||document.querySelectorAll('input')[${idx}];if(!i)return;const st=Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value');if(st&&st.set)st.set.call(i,${JSON.stringify(text)});i.dispatchEvent(new InputEvent('input',{bubbles:true,data:${JSON.stringify(text)},inputType:'insertText'}));i.dispatchEvent(new Event('change',{bubbles:true}));return i.value;})()`);await sleep(250);};
  // use keyboard for password (empty field)
  const typePw=async(idx,text)=>{let c=await inputs();if(!c[idx])return;const f=c[idx];await click(Math.round(f.x+f.w/2),Math.round(f.y+f.h/2));await sleep(500);for(const ch of text){await send('Input.dispatchKeyEvent',{type:'keyDown',key:ch,text:ch,unmodifiedText:ch});await sleep(12);await send('Input.dispatchKeyEvent',{type:'keyUp',key:ch});}await sleep(250);};
  await setJS(0,'DEMO100');
  await setJS(1,'teacher3231@demo.edumid');
  await typePw(2,'EdumidDemo@123');
  await sleep(500);
  let v=await inputs();
  console.log('VALS',JSON.stringify(v.map(i=>i.v)));
  // sign in
  const si=await ej(`(()=>{const all=[];const walk=r=>{if(!r)return;for(const e of r.querySelectorAll('*')){if(e.getAttribute&&e.getAttribute('role')==='button')all.push(e);if(e.shadowRoot)walk(e.shadowRoot);}if(r.shadowRoot)walk(r.shadowRoot);};walk(document);for(const e of all){const t=(e.textContent||'').trim();if(t.startsWith('Sign in')){const r=e.getBoundingClientRect();if(r.width>10&&r.height>10&&r.y<440)return{x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2)};}}return null;})()`);
  if(si){await click(si.x,si.y);}
  await sleep(10000);
  // navigate: More tab (328,411) then Product Gallery
  await click(328,411);await sleep(2000);
  await ej('(()=>{const p=document.querySelector("flt-semantics-placeholder");if(p){p.focus();p.dispatchEvent(new MouseEvent("click",{bubbles:true}));}return true;})()');
  await sleep(1200);
  await click(182,304);await sleep(2500);
  await shot('teacher_products_dark.png');
  const t2=await ej('(document.body.innerText||"").replace(/\\n+/g," | ").slice(0,120)');
  console.log('SCREEN',JSON.stringify(t2));
  ws.close();
}
main().catch(e=>{console.log('ERR',e.message);process.exit(1);});
