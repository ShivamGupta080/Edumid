// Wave 4C teacher home live proof (CDP over shared Edge :9222 -> console tab -> :8184).
const fs = require('fs');
const path = require('path');
const OUT = 'D:/_edumid_main_all/_visual_audit/teacher';
const APP = 'http://127.0.0.1:8184/';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function fetchJson(u){return (await fetch(u)).json();}
async function consoleWsUrl(){
  for(let i=0;i<60;i++){
    try{
      const l=await fetchJson('http://127.0.0.1:9222/json');
      const p=l.find(t=>t.type==='page' && t.url && t.url.startsWith('http://127.0.0.1:8184'));
      if(p&&p.webSocketDebuggerUrl) return p.webSocketDebuggerUrl;
    }catch(_){}
    await sleep(500);
  }
  throw new Error('no console page on CDP');
}
class C {
  constructor(ws){this.ws=ws;this.id=0;this.p=new Map();
    ws.addEventListener('message',e=>{
      const m=JSON.parse(e.data);
      if(m.id&&this.p.has(m.id)){
        const x=this.p.get(m.id);this.p.delete(m.id);
        m.error?x.reject(new Error(JSON.stringify(m.error))):x.resolve(m.result);
      }
    });
  }
  send(m,p={}){
    const id=++this.id;
    return new Promise((res,rej)=>{
      this.p.set(id,{resolve:res,reject:rej});
      this.ws.send(JSON.stringify({id,method:m,params:p}));
      setTimeout(()=>{if(this.p.has(id)){this.p.delete(id);rej(new Error('to '+m));}},30000);
    });
  }
  async eval(x){
    const r=await this.send('Runtime.evaluate',{expression:x,awaitPromise:true,returnByValue:true});
    if(r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails).slice(0,300));
    return r.result.value;
  }
  async shot(f){
    const r=await this.send('Page.captureScreenshot',{format:'png'});
    fs.mkdirSync(OUT,{recursive:true});
    const full=path.join(OUT,f);
    fs.writeFileSync(full,Buffer.from(r.data,'base64'));
    const st=fs.statSync(full);
    console.log('SHOT_BYTES:', f, st.size);
    return full;
  }
  async click(x,y){
    await this.send('Input.dispatchMouseEvent',{type:'mouseMoved',x,y});
    await this.send('Input.dispatchMouseEvent',{type:'mousePressed',x,y,button:'left',clickCount:1});
    await sleep(60);
    await this.send('Input.dispatchMouseEvent',{type:'mouseReleased',x,y,button:'left',clickCount:1});
    await sleep(1200);
  }
  async type(txt){
    for(const ch of txt){await this.send('Input.insertText',{text:ch});await sleep(8);}
    await sleep(300);
  }
  async sem(n=40){
    for(let k=0;k<3;k++){
      try{await this.eval(`(()=>{const p=document.querySelector('flt-semantics-placeholder');if(p)p.click();return 1})()`);}catch(_){}
      await sleep(1200);
      const t=await this.eval(`(()=>[...document.querySelectorAll('flt-semantics')].map(e=>(e.textContent||'').trim()).filter(x=>x&&x.length<140).slice(0,${n}))()`);
      if(t&&t.length) return t;
    }
    return [];
  }
  async boxExact(label){
    return this.eval(`(()=>{
      const want=${JSON.stringify(label)};
      const n=[...document.querySelectorAll('flt-semantics')].find(e=>(e.textContent||'').trim()===want);
      if(!n) return null;
      const r=n.getBoundingClientRect();
      return {x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2)};
    })()`);
  }
  async inputs(){return this.eval(`(()=>[...document.querySelectorAll('input')].map(i=>{const r=i.getBoundingClientRect();return {l:i.getAttribute('aria-label')||'',x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2)}}))()`); }
  async body(){return String(await this.eval('document.body.innerText||""')); }
}
(async()=>{
  const ws=new WebSocket(await consoleWsUrl());
  await new Promise((r,j)=>{ws.addEventListener('open',r);ws.addEventListener('error',j);});
  const c=new C(ws);
  await c.send('Page.enable'); await c.send('Runtime.enable');
  await c.send('Network.setCacheDisabled',{cacheDisabled:true});
  await c.send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:2,mobile:true});
  await c.eval('navigator.serviceWorker.getRegistrations().then(rs=>rs.forEach(r=>r.unregister()));');
  await c.send('Page.navigate',{url:APP});
  await sleep(7000);
  await c.eval('navigator.serviceWorker.getRegistrations().then(rs=>rs.forEach(r=>r.unregister()));');
  await c.eval('localStorage.clear(); sessionStorage.clear();');
  await c.send('Page.reload');
  await sleep(9000);
  // Wait for login screen or home (CanvasKit exposes text via flt-semantics; inputs expose aria-labels)
  let s = await c.sem(40);
  let ins = await c.inputs();
  const loginSignal = () => s.some(x=>/School code|Today's classes|Verify Students/.test(x)) || ins.some(i=>/School code/i.test(i.l));
  for(let i=0;i<20 && !loginSignal();i++){
    await sleep(1000);
    s = await c.sem(40);
    ins = await c.inputs();
  }
  console.log('STATE_SEM:', JSON.stringify(s));
  console.log('STATE_INPUTS:', JSON.stringify(ins));
  const onLogin = ins.some(i=>/School code/i.test(i.l)) || s.some(x=>/School code/.test(x));
  console.log('ON_LOGIN:', onLogin);
  if(onLogin){
    const ins = await c.inputs();
    const by=(re)=>ins.find(i=>re.test(i.l));
    const sc=by(/School code/i), id=by(/mobile|email|identifier/i), pw=by(/Password/i);
    console.log('INPUTS:', JSON.stringify(ins));
    for (const [box,val] of [[sc,'DEMO100'],[id,'teacher3231@demo.edumid'],[pw,'EdumidDemo@123']]) {
      if(!box) continue;
      await c.click(box.x,box.y); await sleep(500);
      await c.send('Input.dispatchKeyEvent',{type:'keyDown',modifiers:2,key:'a',code:'KeyA',windowsVirtualKeyCode:65});
      await c.send('Input.dispatchKeyEvent',{type:'keyUp',modifiers:2,key:'a',code:'KeyA',windowsVirtualKeyCode:65});
      await c.send('Input.dispatchKeyEvent',{type:'rawKeyDown',key:'Backspace',code:'Backspace',windowsVirtualKeyCode:8});
      await c.send('Input.dispatchKeyEvent',{type:'keyUp',key:'Backspace',code:'Backspace',windowsVirtualKeyCode:8});
      await c.type(val);
    }
    const go=await c.boxExact('Sign in');
    console.log('SIGNIN_BOX:', JSON.stringify(go));
    if(go && go.x != null){ await c.click(go.x,go.y); await sleep(22000); }
    s=await c.sem(60);
  }
  console.log('HOME_SEM:', JSON.stringify(s));
  const f1 = await c.shot('proof_w4c_home_a.png');
  await sleep(600);
  const f2 = await c.shot('proof_w4c_home_b.png');
  await c.send('Emulation.setEmulatedMedia',{colorScheme:'dark'});
  await sleep(1200);
  const f3 = await c.shot('proof_w4c_home_dark.png');
  ws.close(); process.exit(0);
})().catch(e=>{console.error('FAILED:',e.message);process.exit(1);});
