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
  await send('Page.enable');
  await sleep(2000);
  // find all elements that have 'Teacher' in their text/aria, with bounding rects
  const elems=await ej(`(()=>{
    const out=[];
    for(const e of document.querySelectorAll('*')){
      const t=(e.textContent||'').trim();
      const a=(e.getAttribute&&e.getAttribute('aria-label'))||'';
      if((t==='Teacher'||a==='Teacher'||t.includes('Teacher')) && e.children.length<6){
        const r=e.getBoundingClientRect();
        if(r.width>20&&r.height>15&&r.width<400) out.push({tag:e.tagName,t:t.slice(0,30),a,role:e.getAttribute('role'),x:Math.round(r.x),y:Math.round(r.y),w:Math.round(r.width),h:Math.round(r.height)});
      }
    }
    return out.slice(0,20);
  })()`);
  console.log('TEACHER_EL:',JSON.stringify(elems));
  // find all chips/segments in the sign-in-as row
  const chips=await ej(`(()=>{
    const out=[];
    for(const e of document.querySelectorAll('[role="button"],button,[role="radio"],[role="tab"]')){
      const t=(e.textContent||'').trim().slice(0,30);
      if(['Teacher','Principal','Student','Parent','Staff','Driver','Vendor'].some(r=>t.includes(r))){
        const r=e.getBoundingClientRect();
        out.push({tag:e.tagName,t,a:e.getAttribute('aria-label'),role:e.getAttribute('role'),x:Math.round(r.x),y:Math.round(r.y),w:Math.round(r.width),h:Math.round(r.height)});
      }
    }
    return out.slice(0,30);
  })()`);
  console.log('CHIPS:',JSON.stringify(chips));
  ws.close();
}
main().catch(e=>{console.log('ERR',e.message);process.exit(1);});
