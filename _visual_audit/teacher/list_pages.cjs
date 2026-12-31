fetch('http://127.0.0.1:9222/json').then(r=>r.json()).then(l=>l.forEach(p=>console.log(p.type+' | '+p.title+' | '+p.url+' | '+p.webSocketDebuggerUrl)));
