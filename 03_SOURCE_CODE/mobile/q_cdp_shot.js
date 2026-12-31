const http = require('http');
const fs = require('fs');
const path = require('path');
function httpGet(url){return new Promise((res,rej)=>{http.get(url,(r)=>{let d='';r.on('data',c=>d+=c);r.on('end',()=>res(d));}).on('error',rej);});}
async function getPage(){
  const list=JSON.parse(await httpGet('http://127.0.0.1:9222/json'));
  return list.find(t=>t.type==='page'&&t.url.includes(':8184')) || JSON.parse(await httpGet('http://127.0.0.1:9222/json/new?http://127.0.0.1:8184/'));
}
async function main(){
  const page=await getPage();
  const ws=new WebSocket(page.webSocketDebuggerUrl);let id=0;const p=new Map();
  const send=(m,pr={})=>new Promise(r=>{const i=++id;p.set(i,r);ws.send(JSON.stringify({id:i,method:m,params:pr}));});
  await new Promise(r=>{ws.onopen=r;});
  ws.onmessage=ev=>{const m=JSON.parse(ev.data);if(m.id&&p.has(m.id)){p.get(m.id)(m.result);p.delete(m.id);}};
  const sleep=ms=>new Promise(r=>setTimeout(r,ms));
  await send('Emulation.setDeviceMetricsOverride',{width:412,height:915,deviceScaleFactor:2,mobile:true});
  await send('Page.enable');
  await sleep(1500);
  const shot=await send('Page.captureScreenshot',{format:'png'});
  if(shot&&shot.data){fs.writeFileSync('D:/_edumid_main_all/_visual_audit/teacher_login_before.png',Buffer.from(shot.data,'base64'));console.log('SHOT saved');}
  ws.close();
}
main().catch(e=>{console.log('ERR',e.message);process.exit(1);});
