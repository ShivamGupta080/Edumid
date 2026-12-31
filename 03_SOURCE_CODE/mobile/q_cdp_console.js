const http = require('http');
function httpGet(url){return new Promise((res,rej)=>{http.get(url,(r)=>{let d='';r.on('data',c=>d+=c);r.on('end',()=>res(d));}).on('error',rej);});}
async function main(){
  const list=JSON.parse(await httpGet('http://127.0.0.1:9222/json'));
  const page=list.find(t=>t.type==='page'&&t.url.includes(':8197'));
  if(!page){console.log('NO 8197');return;}
  const ws=new WebSocket(page.webSocketDebuggerUrl);let id=0;const p=new Map();
  const send=(m,pr={})=>new Promise(r=>{const i=++id;p.set(i,r);ws.send(JSON.stringify({id:i,method:m,params:pr}));});
  await new Promise(r=>{ws.onopen=r;});
  ws.onmessage=ev=>{const m=JSON.parse(ev.data);if(m.id&&p.has(m.id)){p.get(m.id)(m.result);p.delete(m.id);}else if(m.method==='Runtime.consoleAPICalled'){console.log('CONSOLE',m.params.type,JSON.stringify((m.params.args||[]).map(a=>a.value||a.description).slice(0,3)));}else if(m.method==='Runtime.exceptionThrown'){console.log('EXC',JSON.stringify(m.params.exceptionDetails).slice(0,300));}};
  await send('Runtime.enable');
  await send('Page.enable');
  const sleep=ms=>new Promise(r=>setTimeout(r,ms));
  await send('Page.reload',{ignoreCache:true});
  await sleep(12000);
  const st=await send('Runtime.evaluate',{expression:'({canvas:document.querySelectorAll("canvas").length, text:(document.body.innerText||"").slice(0,200), scripts:Array.from(document.querySelectorAll("script")).map(s=>s.src).filter(Boolean).length})',returnByValue:true});
  console.log('STATE',JSON.stringify(st&&st.result?st.result.value:null));
  ws.close();
}
main().catch(e=>{console.log('ERR',e.message);process.exit(1);});
