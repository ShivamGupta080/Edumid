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
  const ej=async e=>{const r=await send('Runtime.evaluate',{expression:e,returnByValue:true,awaitPromise:true});if(r&&r.exceptionDetails){console.log('E',JSON.stringify(r.exceptionDetails).slice(0,120));return undefined;}return r&&r.result?r.result.value:undefined;};
  const sleep=ms=>new Promise(r=>setTimeout(r,ms));
  const click=async(x,y)=>{await send('Input.dispatchMouseEvent',{type:'mousePressed',x,y,button:'left',clickCount:1});await sleep(90);await send('Input.dispatchMouseEvent',{type:'mouseReleased',x,y,button:'left',clickCount:1});};
  const scroll=async(dy)=>{await send('Input.dispatchMouseEvent',{type:'mouseWheel',x:180,y:400,deltaX:0,deltaY:dy});await sleep(600);};
  const shot=async name=>{const r=await send('Page.captureScreenshot',{format:'png'});if(r&&r.data){fs.writeFileSync('D:/_edumid_main_all/_visual_audit/'+name,Buffer.from(r.data,'base64'));console.log('SHOT',name);}};
  await send('Runtime.enable');
  const inputs=async()=>await ej(`(()=>{const all=[];const walk=r=>{if(!r)return;for(const e of r.querySelectorAll('*')){if(e.tagName==='INPUT')all.push(e);if(e.shadowRoot)walk(e.shadowRoot);}if(r.shadowRoot)walk(r.shadowRoot);};walk(document);return all.map(i=>{const r=i.getBoundingClientRect();return{ph:i.placeholder||i.getAttribute('aria-label')||'',v:i.value,x:Math.round(r.x),y:Math.round(r.y),w:Math.round(r.width),h:Math.round(r.height)}});})()`);
  // scroll down to reveal password + sign in
  await scroll(-350);
  await sleep(800);
  let cur=await inputs();
  console.log('AFTER_SCROLL',JSON.stringify(cur.map(i=>({ph:i.ph,v:i.v,y:i.y}))));
  // password is now visible
  if(cur[2]){
    const f=cur[2];
    if(f.y<440){
      await click(Math.round(f.x+f.w/2),Math.round(f.y+f.h/2));await sleep(600);
      for(const ch of 'EdumidDemo@123'){await send('Input.dispatchKeyEvent',{type:'keyDown',key:ch,text:ch,unmodifiedText:ch});await sleep(14);await send('Input.dispatchKeyEvent',{type:'keyUp',key:ch});}
      await sleep(300);
    } else { console.log('PW still below', f.y); }
  }
  const v2=await inputs();
  console.log('FINAL',JSON.stringify(v2.map(i=>({ph:i.ph,v:i.v,y:i.y}))));
  await shot('teacher_k1.png');
  // Sign in (now visible after scroll)
  const si=await ej(`(()=>{const all=[];const walk=r=>{if(!r)return;for(const e of r.querySelectorAll('*')){if(e.getAttribute&&e.getAttribute('role')==='button')all.push(e);if(e.shadowRoot)walk(e.shadowRoot);}if(r.shadowRoot)walk(r.shadowRoot);};walk(document);for(const e of all){const t=(e.textContent||'').trim();if(t.startsWith('Sign in')){const r=e.getBoundingClientRect();if(r.width>10&&r.height>10&&r.y<440)return{x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2)};}}return null;})()`);
  console.log('SIGNIN',JSON.stringify(si));
  if(si){await click(si.x,si.y);}
  await sleep(10000);
  await shot('teacher_after_login.png');
  const t2=await ej('(document.body.innerText||"").replace(/\\n+/g," | ").slice(0,300)');
  console.log('TEXT',JSON.stringify(t2));
  ws.close();
}
main().catch(e=>{console.log('ERR',e.message);process.exit(1);});
