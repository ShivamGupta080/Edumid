const http = require('http');
function httpGet(url){return new Promise((res,rej)=>{http.get(url,(r)=>{let d='';r.on('data',c=>d+=c);r.on('end',()=>res(d));}).on('error',rej);});}
async function main(){
  const list=JSON.parse(await httpGet('http://127.0.0.1:9222/json'));
  const page=list.find(t=>t.type==='page'&&t.url.includes(':8197'));
  const ws=new WebSocket(page.webSocketDebuggerUrl);let id=0;const p=new Map();
  const send=(m,pr={})=>new Promise(r=>{const i=++id;p.set(i,r);ws.send(JSON.stringify({id:i,method:m,params:pr}));});
  await new Promise(r=>{ws.onopen=r;});
  ws.onmessage=ev=>{const m=JSON.parse(ev.data);if(m.id&&p.has(m.id)){p.get(m.id)(m.result);p.delete(m.id);}};
  const sleep=ms=>new Promise(r=>setTimeout(r,ms));
  await send('Storage.clearDataForOrigin',{origin:'http://127.0.0.1:8197',storageTypes:'all'});
  console.log('cleared storage');
  await send('Network.enable');
  await send('Network.setCacheDisabled',{cacheDisabled:true});
  await send('Page.enable');
  await send('Page.reload',{ignoreCache:true});
  await sleep(15000);
  const c=await send('Runtime.evaluate',{expression:'document.querySelectorAll("canvas").length',returnByValue:true});
  console.log('CANVAS',c&&c.result?c.result.value:'?');
  const t=await send('Runtime.evaluate',{expression:'(document.body.innerText||"").slice(0,150)',returnByValue:true});
  console.log('TEXT',JSON.stringify(t&&t.result?t.result.value:''));
  ws.close();
}
main().catch(e=>{console.log('ERR',e.message);process.exit(1);});
