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
  await send('Emulation.setDeviceMetricsOverride',{width:412,height:915,deviceScaleFactor:2,mobile:true});
  // Focus each field by clicking semantic input, then insertText (types into Flutter's text editing host)
  const focusField=async(label)=>{
    const pos=await ej(`(()=>{for(const el of document.querySelectorAll('input')){if((el.getAttribute('aria-label')||'').includes(${JSON.stringify(label)})){const r=el.getBoundingClientRect();return {x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2)};}}return null;})()`);
    if(!pos)return false;
    await click(pos.x,pos.y);await sleep(500);
    // clear existing
    await send('Input.dispatchKeyEvent',{type:'keyDown',key:'a',modifiers:2,text:'a'});await send('Input.dispatchKeyEvent',{type:'keyUp',key:'a',modifiers:2});
    await send('Input.dispatchKeyEvent',{type:'keyDown',key:'Backspace'});await send('Input.dispatchKeyEvent',{type:'keyUp',key:'Backspace'});
    await sleep(200);
    return true;
  };
  const typeText=async(text)=>{await send('Input.insertText',{text});await sleep(300);};
  // Vendor code
  await focusField('Vendor code');
  await typeText('DEMO100V');
  await sleep(200);
  // Email
  await focusField('Vendor email or mobile');
  await typeText('mainvendor@demo.edumid');
  await sleep(200);
  // Password
  await focusField('Password');
  await typeText('EdumidDemo@123');
  await sleep(300);
  const vals=await ej('Array.from(document.querySelectorAll("input")).map(i=>({a:i.getAttribute("aria-label"),v:i.value})).slice(0,5)');
  console.log('VALUES:',JSON.stringify(vals));
  await shot('V4A_03_filled.png');
  // Click Sign in button
  await click(206,747);
  await sleep(8000);
  await shot('V4A_04_after_login.png');
  const dom=await ej('Array.from(document.querySelectorAll("[aria-label]")).map(e=>e.getAttribute("aria-label")).filter(t=>t&&t.trim()).slice(0,50)');
  console.log('AFTER_LOGIN:',JSON.stringify(dom));
  ws.close();
}
main().catch(e=>{console.log('ERR',e.message);process.exit(1);});
