// Live CDP verification of the 5 P1 fixes on :8184 (teacher app).
const http = require('http');
const fs = require('fs');
function httpGet(url){return new Promise((res,rej)=>{http.get(url,(r)=>{let d='';r.on('data',c=>d+=c);r.on('end',()=>res(d));}).on('error',rej);});}
async function main(){
  const list=JSON.parse(await httpGet('http://127.0.0.1:9222/json'));
  const page=list.find(t=>t.type==='page'&&t.url.includes(':8184'));
  if(!page){console.log('NO PAGE on :8184');process.exit(1);}
  const ws=new WebSocket(page.webSocketDebuggerUrl);let id=0;const p=new Map();
  const send=(m,pr={})=>new Promise(r=>{const i=++id;p.set(i,r);ws.send(JSON.stringify({id:i,method:m,params:pr}));});
  await new Promise(r=>{ws.onopen=r;});
  ws.onmessage=ev=>{const m=JSON.parse(ev.data);if(m.id&&p.has(m.id)){p.get(m.id)(m.result);p.delete(m.id);}};
  const ej=async e=>{const r=await send('Runtime.evaluate',{expression:e,returnByValue:true,awaitPromise:true});if(r&&r.exceptionDetails){console.log('EVALERR',(r.exceptionDetails.exception&&r.exceptionDetails.exception.description||'').slice(0,150));return undefined;}return r&&r.result?r.result.value:undefined;};
  const sleep=ms=>new Promise(r=>setTimeout(r,ms));
  const click=async(x,y)=>{await send('Input.dispatchMouseEvent',{type:'mousePressed',x,y,button:'left',clickCount:1});await sleep(110);await send('Input.dispatchMouseEvent',{type:'mouseReleased',x,y,button:'left',clickCount:1});};
  const shot=async(name)=>{const r=await send('Page.captureScreenshot',{format:'png'});if(r&&r.data){fs.writeFileSync('D:/_edumid_main_all/_visual_audit/teacher/'+name,Buffer.from(r.data,'base64'));}};
  const bodyText=async()=>await ej('(document.body.innerText||"").replace(/\\n+/g," | ").slice(0,500)');
  // Find exact position of a text substring in the DOM (Text node via TreeWalker).
  const findTextPos=async(sub)=>await ej(`(()=>{const s=${JSON.stringify(sub)};const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT,{acceptNode:n=>n.textContent&&n.textContent.includes(s)?NodeFilter.FILTER_ACCEPT:NodeFilter.FILTER_REJECT});while(walker.nextNode()){const n=walker.currentNode;const idx=n.textContent.indexOf(s);if(idx<0)continue;const rr=document.createRange();rr.setStart(n,idx);rr.setEnd(n,idx+s.length);const r=rr.getBoundingClientRect();if(r.width>5&&r.height>5&&r.x>=0&&r.y>=0){return{x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2),t:n.textContent.trim().slice(0,24)};}}return null;})()`);
  // Find bottom-nav item (flt-semantics near bottom) whose text includes label.
  const findNav=async(label)=>await ej(`(()=>{const H=window.innerHeight||915;const all=[];const walk=r=>{for(const e of r.querySelectorAll('flt-semantics, [role], [aria-label]')){all.push(e);if(e.shadowRoot)walk(e.shadowRoot);}if(r.shadowRoot)walk(r.shadowRoot);};walk(document);let best=null,ba=1e9;for(const e of all){const t=(e.textContent||'').trim();const a=e.getAttribute('aria-label')||'';if(t.includes(${JSON.stringify(label)})||a.includes(${JSON.stringify(label)})){const r=e.getBoundingClientRect();if(r.width>10&&r.height>10&&r.y>H*0.72&&r.y<H+5){const ar=r.width*r.height;if(ar<ba){ba=ar;best={x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2),t:t.slice(0,20)};}}}}return best;})()`);
  const findInput=async label=>await ej(`(()=>{const all=[];const walk=r=>{for(const e of r.querySelectorAll('*')){if(e.tagName==='INPUT')all.push(e);if(e.shadowRoot)walk(e.shadowRoot);}if(r.shadowRoot)walk(r.shadowRoot);};walk(document);for(const i of all){if((i.getAttribute('aria-label')||'').includes(${JSON.stringify(label)})){const r=i.getBoundingClientRect();return{x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2)};}}return null;})()`);
  const clearAll=async()=>{for(let k=0;k<40;k++){await send('Input.dispatchKeyEvent',{type:'keyDown',key:'Backspace'});await send('Input.dispatchKeyEvent',{type:'keyUp',key:'Backspace'});}await sleep(120);};
  const typeInto=async(label,text)=>{const pos=await findInput(label);if(!pos)return false;await click(pos.x,pos.y);await sleep(400);await clearAll();for(const ch of text){await send('Input.dispatchKeyEvent',{type:'keyDown',key:ch,text:ch,unmodifiedText:ch});await sleep(14);await send('Input.dispatchKeyEvent',{type:'keyUp',key:ch});}await sleep(200);return true;};
  const tapNav=async(label)=>{const e=await findNav(label);if(!e){console.log('NAV not found:',label);return false;}await click(e.x,e.y);await sleep(2600);return true;};
  const tapText=async(sub)=>{const e=await findTextPos(sub);console.log('TAP '+sub+':',JSON.stringify(e));if(!e)return false;await click(e.x,e.y);await sleep(2600);return true;};

  await send('Emulation.setDeviceMetricsOverride',{width:412,height:915,deviceScaleFactor:2,mobile:true});
  await send('Page.enable');
  await send('Page.reload',{ignoreCache:true});
  await sleep(9000);
  await ej(`(()=>{const el=document.querySelector('flt-semantics-placeholder');if(el)el.click();return 'x';})()`);
  await sleep(3000);

  const results=[]; const report=(n,ok,ex='')=>{results.push({n,ok,ex});console.log((ok?'PASS':'FAIL')+' | '+n+' | '+ex);};

  // ── LOGIN ──────────────────────────────────────────────────────────────
  const boot=await bodyText();
  if(boot.includes('Sign in')||boot.includes('Principal')){
    const roleSel=await findTextPos('Principal'); if(roleSel){await click(roleSel.x,roleSel.y);await sleep(1500);}
    const tch=await findTextPos('Teacher'); if(tch){await click(tch.x,tch.y);await sleep(1200);}
    if(!tch){await click(206,322);await sleep(1500);const t2=await findTextPos('Teacher');if(t2)await click(t2.x,t2.y);await sleep(1200);}
    await typeInto('School code','DEMO100');
    await typeInto('Registered mobile or school email','teacher3231@demo.edumid');
    await typeInto('Password','EdumidDemo@123');
    const si=await findTextPos('Sign in'); if(si) await click(si.x,si.y);
    await sleep(9000);
  }
  // Wait for home screen + semantics population.
  let navMore=null;
  for(let i=0;i<20&&!navMore;i++){navMore=await findNav('More');if(!navMore)await sleep(700);}
  console.log('NAV MORE:',JSON.stringify(navMore));
  const homeTxt=await bodyText();
  report('login (home reached)', !!navMore || homeTxt.includes("Today's classes"), homeTxt.slice(0,60));
  if(!navMore){ console.log('Cannot find More nav; aborting.'); ws.close(); process.exit(0); }

  // ── FIX 1: More -> profile header -> profile screen ────────────────────
  await tapNav('More');
  const moreTxt=await bodyText();
  console.log('MORE:',moreTxt.slice(0,110));
  const hero=await findTextPos('Rajesh');
  console.log('HERO:',JSON.stringify(hero));
  // The merged hero text node is centered on the block; the name line is above
  // the center. Try a few y offsets until the screen changes.
  let profTxt=moreTxt, heroTapped=false;
  if(hero){
    for(const dy of [0,-18,-36,-54]){
      await click(hero.x, hero.y+dy); await sleep(1800);
      profTxt=await bodyText();
      if(profTxt!==moreTxt){heroTapped=true;break;}
    }
  }
  report('FIX1 More profile header -> profile screen', heroTapped && (profTxt.includes('Full name')||profTxt.includes('Designation')||profTxt.includes('My profile')), profTxt.slice(0,60));
  await shot('fix1_profile.png');
  await tapNav('More'); // go back to More (profile screen may have its own nav)

  // ── FIX 4: More menu mapping ───────────────────────────────────────────
  const menuMap=[['Product Gallery','Product Gallery'],['Social & Recognition','Recognition'],['Verify Students','Verify Students'],['Proof Review','Proof Review'],['Reprint Requests','Reprint Requests'],['Corrections','Correction Requests'],['Timetable','Timetable'],['Reports','Reports'],['Support','Support'],['Receive cards','Receive cards'],['Notifications','Notifications']];
  for(const [label,exp] of menuMap){
    await tapNav('More');
    const okTap=await tapText(label);
    const t=await bodyText();
    const ok=okTap && (t.includes(exp));
    report('FIX4 '+label+' -> '+label, ok, t.slice(0,40));
    // back to More
    await tapNav('More');
  }

  // ── FIX 2: Product Gallery -> card -> product detail ───────────────────
  await tapNav('More');
  await tapText('Product Gallery');
  const prodBefore=await bodyText();
  const pcard=await findTextPos('Smart NFC')||await findTextPos('₹120');
  console.log('PRODUCT CARD:',JSON.stringify(pcard));
  if(pcard){await click(pcard.x,pcard.y);await sleep(2600);}
  const prodAfter=await bodyText();
  report('FIX2 product card -> product detail', prodAfter!==prodBefore, prodAfter.slice(0,60));
  await shot('fix2_product.png');
  await tapNav('More');

  // ── FIX 3: Classes -> Add Student -> addstudent ────────────────────────
  await tapNav('Classes');
  const classesBefore=await bodyText();
  const okAdd=await tapText('Add Student');
  const addAfter=await bodyText();
  report('FIX3 Classes -> Add Student -> addstudent', okAdd && addAfter!==classesBefore && (addAfter.includes('Add student')||addAfter.includes('Admission')), addAfter.slice(0,60));
  await shot('fix3_addstudent.png');
  await tapNav('Classes');

  // ── FIX 5: Corrections detail -> Endorse standalone ────────────────────
  await tapNav('More');
  await tapText('Corrections');
  const corrTxt=await bodyText();
  console.log('CORRECTIONS:',corrTxt.slice(0,90));
  // The corrections list cards open detail on tap (onOpenDetail). Find the
  // first correction card (a tall element containing Approve/Reject) and tap
  // its top (requestId) area — NOT the Approve/Reject buttons.
  const corrCard=await ej(`(()=>{const all=[];const walk=r=>{for(const e of r.querySelectorAll('flt-semantics, [role], [aria-label]')){const t=(e.textContent||'').trim();if(t.includes('Approve')||t.includes('Reject'))all.push(e);if(e.shadowRoot)walk(e.shadowRoot);}if(r.shadowRoot)walk(r.shadowRoot);};walk(document);let best=null,ba=1e9;for(const e of all){const r=e.getBoundingClientRect();if(r.width>100&&r.height>120&&r.y>80&&r.y<700){const ar=r.width*r.height;if(ar<ba){ba=ar;best={x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2),w:Math.round(r.width),h:Math.round(r.height)};}}}return best;})()`);
  console.log('CORR CARD:',JSON.stringify(corrCard));
  if(corrCard){await click(corrCard.x, corrCard.y - corrCard.h/2 + 30);await sleep(2600);}
  const corrDetail=await bodyText();
  const endorseN=await ej(`(()=>{let n=0;const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT,{acceptNode:n=>n.textContent&&n.textContent.trim()==='Endorse'?NodeFilter.FILTER_ACCEPT:NodeFilter.FILTER_REJECT});while(walker.nextNode()){const r=document.createRange();r.selectNodeContents(walker.currentNode);const rr=r.getBoundingClientRect();if(rr.width>5&&rr.height>5)n++;}return n;})()`);
  const rejectN=await ej(`(()=>{let n=0;const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT,{acceptNode:n=>n.textContent&&n.textContent.trim()==='Reject'?NodeFilter.FILTER_ACCEPT:NodeFilter.FILTER_REJECT});while(walker.nextNode()){const r=document.createRange();r.selectNodeContents(walker.currentNode);const rr=r.getBoundingClientRect();if(rr.width>5&&rr.height>5)n++;}return n;})()`);
  report('FIX5 corrections detail Endorse standalone', endorseN>=1 && rejectN>=1, 'endorse='+endorseN+' reject='+rejectN+' detail='+corrDetail.slice(0,50));
  await shot('fix5_endorse.png');

  const passed=results.filter(r=>r.ok).length;
  console.log('\n==== SUMMARY '+passed+'/'+results.length+' PASS ====');
  for(const r of results){console.log((r.ok?'  OK ':'  XX ')+r.n+' | '+r.ex);}
  ws.close();
}
main().catch(e=>{console.log('ERR',e.message);process.exit(1);});
