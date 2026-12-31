// Probe whatever page is open on Edge :9222.
const sleep=(ms)=>new Promise((r)=>setTimeout(r,ms));
async function wsUrl(){
  for(let i=0;i<60;i++){
    try{const l=await (await fetch('http://127.0.0.1:9222/json')).json();const p=l.find(t=>t.type==='page');if(p&&p.webSocketDebuggerUrl)return p.webSocketDebuggerUrl;}catch(_){}
    await sleep(500);
  }
  throw new Error('no CDP');
}
class C{
  constructor(ws){this.ws=ws;this.id=0;this.p=new Map();ws.addEventListener('message',e=>{const m=JSON.parse(e.data);if(m.id&&this.p.has(m.id)){const x=this.p.get(m.id);this.p.delete(m.id);m.error?x.reject(new Error(JSON.stringify(m.error))):x.resolve(m.result);}});}
  send(m,p={}){const id=++this.id;return new Promise((res,rej)=>{this.p.set(id,{resolve:res,reject:rej});this.ws.send(JSON.stringify({id,method:m,params:p}));setTimeout(()=>{if(this.p.has(id)){this.p.delete(id);rej(new Error('to '+m));}},30000);});}
  async eval(x){const r=await this.send('Runtime.evaluate',{expression:x,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)throw new Error(JSON.stringify(r.exceptionDetails).slice(0,400));return r.result.value;}
}
(async()=>{
  const ws=new WebSocket(await wsUrl());
  await new Promise((r,j)=>{ws.addEventListener('open',r);ws.addEventListener('error',j);});
  const c=new C(ws);
  await c.send('Page.enable');await c.send('Runtime.enable');
  console.log('URL:', await c.eval('location.href'));
  console.log('READYSTATE:', await c.eval('document.readyState'));
  console.log('TITLE:', await c.eval('document.title'));
  console.log('SEM_COUNT:', await c.eval('document.querySelectorAll("flt-semantics").length'));
  const bt=await c.eval('document.body.innerText||""');
  console.log('BODY_TEXT:', JSON.stringify(String(bt).slice(0,1500)));
  console.log('CANVAS_COUNT:', await c.eval('document.querySelectorAll("canvas").length'));
  ws.close();process.exit(0);
})().catch(e=>{console.error('FAILED:',e.message);process.exit(1);});
