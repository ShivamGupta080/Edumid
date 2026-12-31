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
  // Dump the full semantics tree nodes with role/action/flags
  const tree=await ej(`(()=>{
    const out=[];
    function walk(el,depth){
      if(!el)return;
      const r=el.getAttribute('role');
      const a=el.getAttribute('aria-label');
      const fl=el.getAttribute('flt-tappable')||el.getAttribute('flt-semantics-identifier');
      const rect=el.getBoundingClientRect();
      if(r||a){
        out.push({d:depth,r:r,a:(a||'').slice(0,60),x:Math.round(rect.x),y:Math.round(rect.y),w:Math.round(rect.width),h:Math.round(rect.height)});
      }
      for(const c of el.children)walk(c,depth+1);
    }
    walk(document.querySelector('flt-semantics-host'),0);
    return out.slice(0,80);
  })()`);
  console.log(JSON.stringify(tree,null,1));
  ws.close();
}
main().catch(e=>{console.log('ERR',e.message);process.exit(1);});
