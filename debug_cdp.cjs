async function main() {
  const ws = new WebSocket('ws://127.0.0.1:9222/devtools/browser/dee1af66-1fa5-4c60-942b-31927adbde62');
  await new Promise((r,j)=>{ws.addEventListener('open',r);ws.addEventListener('error',j)});
  await new Promise(r=>ws.addEventListener('message',e=>{const m=JSON.parse(e.data);if(m.method=='Page.loadEventFired'){r();}}));
  const C = function(ws){this.ws=ws;this.id=0;this.p=new Map();ws.addEventListener('message',e=>{const m=JSON.parse(e.data);if(m.id&&this.p.has(m.id)){const x=this.p.get(m.id);this.p.delete(m.id);m.error?x.reject(new Error(JSON.stringify(m.error))):x.resolve(m.result);}});};const c=new C(ws);await c.send('Page.enable');await c.send('Runtime.enable');try{const t=await c.eval('document.title');console.log('TITLE:',t);}catch(e){console.log('ERR:',e.message);}ws.close();process.exit(0);
}main();