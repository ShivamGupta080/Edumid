const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
(async()=>{
  const t=await (await fetch('http://127.0.0.1:9222/json/new?about:blank',{method:'PUT'})).json();
  const ws=new WebSocket(t.webSocketDebuggerUrl); await new Promise((r,j)=>{ws.addEventListener('open',r);ws.addEventListener('error',j);});
  let id=0; const pend=new Map();
  ws.addEventListener('message',e=>{const m=JSON.parse(e.data);if(m.id&&pend.has(m.id)){const x=pend.get(m.id);pend.delete(m.id);m.error?x.reject(new Error(JSON.stringify(m.error))):x.resolve(m.result);}});
  const send=(m,p={})=>{const i=++id;return new Promise((res,rej)=>{pend.set(i,{resolve:res,reject:rej});ws.send(JSON.stringify({id:i,method:m,params:p}));setTimeout(()=>{if(pend.has(i)){pend.delete(i);rej(new Error('timeout '+m));}},20000);});};
  const ev=async(x)=>{const r=await send('Runtime.evaluate',{expression:x,awaitPromise:true,returnByValue:true});return r.result&&r.result.value;};
  await send('Page.enable');await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
  await send('Page.navigate',{url:'http://127.0.0.1:8184/'});await sleep(12000);
  await ev(`(()=>{const p=document.querySelector('flt-semantics-placeholder');if(p)p.click();return 1})()`);await sleep(1200);
  const txt=await ev(`(()=>[...document.querySelectorAll('flt-semantics')].map(e=>(e.textContent||'').trim()).filter(Boolean).slice(0,25))()`);
  console.log('SEMANTICS:', JSON.stringify(txt));
  const ls=await ev(`(()=>{try{return Object.keys(localStorage)}catch(e){return 'ERR:'+e.message}})()`);
  console.log('LOCALSTORAGE_KEYS:', JSON.stringify(ls));
  await fetch('http://127.0.0.1:9222/json/close/'+t.id).catch(()=>{});ws.close();process.exit(0);
})().catch(e=>{console.error('ERR',e.message);process.exit(1);});
