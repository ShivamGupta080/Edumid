const http = require('http');
function httpGet(url){return new Promise((res,rej)=>{http.get(url,(r)=>{let d='';r.on('data',c=>d+=c);r.on('end',()=>res(d));}).on('error',rej);});}
async function main(){
  const list=JSON.parse(await httpGet('http://127.0.0.1:9222/json'));
  const page=list.find(t=>t.type==='page'&&t.url.includes(':8197'));
  const ws=new WebSocket(page.webSocketDebuggerUrl);let id=0;const p=new Map();
  const send=(m,pr={})=>new Promise(r=>{const i=++id;p.set(i,r);ws.send(JSON.stringify({id:i,method:m,params:pr}));});
  await new Promise(r=>{ws.onopen=r;});
  ws.onmessage=ev=>{const m=JSON.parse(ev.data);
    if(m.id&&p.has(m.id)){p.get(m.id)(m.result);p.delete(m.id);}
    else if(m.method==='Runtime.consoleAPICalled'){const args=(m.params.args||[]).map(a=>a.value||a.description||'').join(' ');if(!args.includes('getAllPromptList')&&!args.includes('chrome-extension'))console.log('CONSOLE['+m.params.type+']',args.slice(0,200));}
    else if(m.method==='Runtime.exceptionThrown'){const d=m.params.exceptionDetails;if(d&&d.url&&!d.url.includes('chrome-extension'))console.log('EXC',d.text,(d.url||'').split('/').pop(),d.lineNumber,JSON.stringify(d.exception&&d.exception.description||'').slice(0,200));}
  };
  await send('Runtime.enable');
  await send('Page.enable');
  const sleep=ms=>new Promise(r=>setTimeout(r,ms));
  await send('Page.reload',{ignoreCache:true});
  await sleep(15000);
  const c=await send('Runtime.evaluate',{expression:'document.querySelectorAll("canvas").length',returnByValue:true});
  console.log('CANVAS_FINAL',c&&c.result?c.result.value:'?');
  ws.close();
}
main().catch(e=>{console.log('ERR',e.message);process.exit(1);});
