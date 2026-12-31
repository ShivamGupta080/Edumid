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
  const findInput=async label=>await ej(`(()=>{for(const i of document.querySelectorAll('input')){if((i.getAttribute('aria-label')||'').includes(${JSON.stringify(label)})){const r=i.getBoundingClientRect();return {x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2),w:Math.round(r.width),h:Math.round(r.height),vis:r.width>0&&r.height>0};}}return null;})()`);
  const findText=async label=>await ej(`(()=>{for(const e of document.querySelectorAll('*')){const t=(e.textContent||'').trim();if(t===${JSON.stringify(label)}){const r=e.getBoundingClientRect();if(r.width>40&&r.height>20)return {x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2)};}}return null;})()`);
  await send('Emulation.setDeviceMetricsOverride',{width:412,height:915,deviceScaleFactor:2,mobile:true});
  // Reset fields by direct value clear + input event, then focus and type per input
  const vc=await findInput('Vendor code');
  const em=await findInput('Vendor email or mobile');
  const pw=await findInput('Password');
  console.log('VC',JSON.stringify(vc),'EM',JSON.stringify(em),'PW',JSON.stringify(pw));
  const typeInto=async (pos,text)=>{
    if(!pos)return;
    // focus the real input via click
    await click(pos.x,pos.y);await sleep(400);
    // select-all + delete
    await send('Input.dispatchKeyEvent',{type:'keyDown',key:'a',modifiers:2,text:'a'});await send('Input.dispatchKeyEvent',{type:'keyUp',key:'a',modifiers:2});
    await send('Input.dispatchKeyEvent',{type:'keyDown',key:'Backspace'});await send('Input.dispatchKeyEvent',{type:'keyUp',key:'Backspace'});
    await sleep(200);
    // type each char
    for(const ch of text){
      const code=ch.charCodeAt(0);
      const key=ch==='@'?'@':ch;
      await send('Input.dispatchKeyEvent',{type:'keyDown',key:ch,text:ch,unmodifiedText:ch});
      await sleep(15);
      await send('Input.dispatchKeyEvent',{type:'keyUp',key:ch});
    }
    await sleep(300);
  };
  await typeInto(vc,'DEMO100V');
  await typeInto(em,'mainvendor@demo.edumid');
  await typeInto(pw,'EdumidDemo@123');
  await shot('V4A_03_filled.png');
  // verify
  const vals=await ej('Array.from(document.querySelectorAll("input")).map(i=>({a:i.getAttribute("aria-label"),v:i.value})).slice(0,5)');
  console.log('VALUES:',JSON.stringify(vals));
  const signin=await findText('Sign in');
  console.log('SIGNIN',JSON.stringify(signin));
  if(signin){await click(signin.x,signin.y);}
  await sleep(7000);
  await shot('V4A_04_after_login.png');
  const dom=await ej('Array.from(document.querySelectorAll("[aria-label]")).map(e=>e.getAttribute("aria-label")).filter(t=>t&&t.trim()).slice(0,50)');
  console.log('AFTER_LOGIN:',JSON.stringify(dom));
  ws.close();
}
main().catch(e=>{console.log('ERR',e.message);process.exit(1);});
