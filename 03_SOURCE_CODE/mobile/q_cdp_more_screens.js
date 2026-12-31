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
  const txt=async()=>await ej('(document.body.innerText||"").slice(0,18)');
  await send('Runtime.enable');await send('Page.enable');
  // classes tab (73,435)
  await click(73,435);await sleep(2200);
  console.log('CLASSES',JSON.stringify(await txt()));
  await shot('teacher_classes.png');
  // attendance tab (218,435)
  await click(218,435);await sleep(2200);
  console.log('ATT',JSON.stringify(await txt()));
  await shot('teacher_attendance.png');
  // back to home (0,435) then timetable via home? timetable is a card on home. Let me just capture home.
  await click(0,435);await sleep(2200);
  console.log('HOME',JSON.stringify(await txt()));
  await shot('teacher_home_final.png');
  ws.close();
}
main().catch(e=>{console.log('ERR',e.message);process.exit(1);});
