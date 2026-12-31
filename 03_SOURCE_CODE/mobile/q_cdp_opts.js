const http = require('http');
function httpGet(url){return new Promise((res,rej)=>{http.get(url,(r)=>{let d='';r.on('data',c=>d+=c);r.on('end',()=>res(d));}).on('error',rej);});}
async function getPage(){const list=JSON.parse(await httpGet('http://127.0.0.1:9222/json'));return list.find(t=>t.type==='page'&&t.url.includes(':8184'));}
async function main(){
  const page=await getPage();if(!page){console.log('NO_PAGE');return;}
  const ws=new WebSocket(page.webSocketDebuggerUrl);let id=0;const p=new Map();
  const send=(m,pr={})=>new Promise(r=>{const i=++id;p.set(i,r);ws.send(JSON.stringify({id:i,method:m,params:pr}));});
  await new Promise(r=>{ws.onopen=r;});
  ws.onmessage=ev=>{const m=JSON.parse(ev.data);if(m.id&&p.has(m.id)){p.get(m.id)(m.result);p.delete(m.id);}};
  const ej=async e=>{const r=await send('Runtime.evaluate',{expression:e,returnByValue:true,awaitPromise:true});return r&&r.result?r.result.value:undefined;};
  // Dump all text elements and their centers to find "Vendor" option
  const items=await ej(`(()=>{
    const out=[];
    for(const e of document.querySelectorAll('*')){
      const t=(e.textContent||'').trim();
      if(['Vendor','Principal','Teacher','Parent','Staff','Driver','School Owner','Student'].includes(t)){
        const r=e.getBoundingClientRect();
        if(r.width>40&&r.height>20)out.push({t,x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2)});
      }
    }
    return out.slice(0,20);
  })()`);
  console.log('OPTIONS:',JSON.stringify(items));
  ws.close();
}
main().catch(e=>{console.log('ERR',e.message);process.exit(1);});
