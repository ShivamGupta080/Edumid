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
  const ej=async e=>{const r=await send('Runtime.evaluate',{expression:e,returnByValue:true,awaitPromise:true});if(r&&r.exceptionDetails){console.log('E',JSON.stringify(r.exceptionDetails).slice(0,150));return undefined;}return r&&r.result?r.result.value:undefined;};
  const sleep=ms=>new Promise(r=>setTimeout(r,ms));
  const click=async(x,y)=>{await send('Input.dispatchMouseEvent',{type:'mousePressed',x,y,button:'left',clickCount:1});await sleep(90);await send('Input.dispatchMouseEvent',{type:'mouseReleased',x,y,button:'left',clickCount:1});};
  const shot=async name=>{const r=await send('Page.captureScreenshot',{format:'png'});if(r&&r.data){fs.writeFileSync('D:/_edumid_main_all/_visual_audit/'+name,Buffer.from(r.data,'base64'));console.log('SHOT',name);}};
  // dump all semantics with text/aria and rects
  const dump=async()=>await ej(`(()=>{const all=[];const walk=r=>{if(!r)return;for(const e of r.querySelectorAll('*')){if(e.tagName&&e.tagName.toLowerCase().includes('semantics'))all.push(e);if(e.shadowRoot)walk(e.shadowRoot);}if(r.shadowRoot)walk(r.shadowRoot);};walk(document);return all.map(e=>{const r=e.getBoundingClientRect();const a=e.getAttribute&&(e.getAttribute('aria-label')||'');return{t:(e.textContent||'').trim().slice(0,24),a,role:e.getAttribute&&e.getAttribute('role'),x:Math.round(r.x),y:Math.round(r.y),w:Math.round(r.width),h:Math.round(r.height)}}).filter(s=>(s.t||s.a)&&s.w>8&&s.h>8);})()`);
  const findByText=async(txt)=>{const s=await dump();return s.find(v=>v.t.includes(txt)||v.a.includes(txt));};
  const typeAt=async(pos,text)=>{if(!pos)return;await click(pos.x,pos.y);await sleep(500);
    for(let k=0;k<30;k++){await send('Input.dispatchKeyEvent',{type:'keyDown',key:'Backspace'});await send('Input.dispatchKeyEvent',{type:'keyUp',key:'Backspace'});}
    await sleep(150);
    for(const ch of text){await send('Input.dispatchKeyEvent',{type:'keyDown',key:ch,text:ch,unmodifiedText:ch});await sleep(14);await send('Input.dispatchKeyEvent',{type:'keyUp',key:ch});}
    await sleep(250);
  };

  await send('Runtime.enable');
  // Ensure semantics active
  await ej('(()=>{const p=document.querySelector("flt-semantics-placeholder");if(p){p.focus();p.dispatchEvent(new MouseEvent("click",{bubbles:true}));}return true;})()');
  await sleep(1500);

  // If role dialog not open (no Teacher chip visible), open it by clicking the role dropdown
  let s=await dump();
  let teacher=s.find(v=>v.t==='Teacher');
  if(!teacher){
    // role dropdown is the "Vendor"/"Principal" selected node; click it
    const drop=s.find(v=>/^(Vendor|Principal|Teacher|Student)$/.test(v.t)&&v.w>200);
    if(drop){await click(Math.round(drop.x+drop.w/2),Math.round(drop.y+drop.h/2));await sleep(1200);}
  }
  s=await dump();
  teacher=s.find(v=>v.t==='Teacher');
  console.log('TEACHER',JSON.stringify(teacher));
  if(teacher){await click(Math.round(teacher.x+teacher.w/2),Math.round(teacher.y+teacher.h/2));await sleep(1500);}
  await shot('teacher_01_role.png');

  // Now find fields: School code, identifier (mobile/email), Password, Sign in
  s=await dump();
  console.log('FIELDS',JSON.stringify(s.filter(v=>/code|email|mobile|password|sign in|registered/i.test(v.t+v.a))));
  const sc=await findByText('School code');
  const idf=await findByText('Registered mobile');
  const pw=await findByText('Password');
  const si=await findByText('Sign in');
  await typeAt(sc&&{x:Math.round(sc.x+sc.w/2),y:Math.round(sc.y+sc.h/2)},'DEMO100');
  await typeAt(idf&&{x:Math.round(idf.x+idf.w/2),y:Math.round(idf.y+idf.h/2)},'teacher3231@demo.edumid');
  await typeAt(pw&&{x:Math.round(pw.x+pw.w/2),y:Math.round(pw.y+pw.h/2)},'EdumidDemo@123');
  await shot('teacher_02_filled.png');
  if(si){await click(Math.round(si.x+si.w/2),Math.round(si.y+si.h/2));}
  console.log('CLICKED SIGNIN',JSON.stringify(si));
  await sleep(9000);
  await shot('teacher_03_after_login.png');
  const t2=await ej('(document.body.innerText||"").replace(/\\n+/g," | ").slice(0,300)');
  console.log('TEXT',JSON.stringify(t2));
  ws.close();
}
main().catch(e=>{console.log('ERR',e.message);process.exit(1);});
