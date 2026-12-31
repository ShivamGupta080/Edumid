const http = require('http');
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
  const ej=async e=>{const r=await send('Runtime.evaluate',{expression:e,returnByValue:true,awaitPromise:true});if(r&&r.exceptionDetails){console.log('EVALERR',JSON.stringify(r.exceptionDetails).slice(0,200));return undefined;}return r&&r.result?r.result.value:undefined;};
  const sleep=ms=>new Promise(r=>setTimeout(r,ms));
  await send('Emulation.setDeviceMetricsOverride',{width:412,height:915,deviceScaleFactor:2,mobile:true});
  await sleep(1500);
  // dump flt-semantics
  const sem=await ej(`(()=>{
    const out=[];
    for(const e of document.querySelectorAll('flt-semantics, [id^="flt-semantics"], [role]')){
      const r=e.getBoundingClientRect();
      const t=(e.textContent||'').trim().slice(0,25);
      const a=e.getAttribute('aria-label')||'';
      if(r.width>5&&r.height>5) out.push({tag:e.tagName,t,a,role:e.getAttribute('role'),x:Math.round(r.x),y:Math.round(r.y),w:Math.round(r.width),h:Math.round(r.height)});
    }
    return out.slice(0,50);
  })()`);
  console.log('SEM:',JSON.stringify(sem));
  ws.close();
}
main().catch(e=>{console.log('ERR',e.message);process.exit(1);});
