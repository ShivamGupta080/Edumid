const fs = require('fs');
const content = fs.readFileSync('D:/_edumid_main_all/02_DESIGN/Mobile_Design/school_owner_app_hermes.html', 'utf8');
const m = content.match(/<script type="text\/plain" id="src">([\s\S]*?)<\/script>/);
if (!m) { console.error('NO BASE64 FOUND'); process.exit(1); }
const b64 = m[1].trim();
const decoded = Buffer.from(b64, 'base64').toString('utf8');
fs.writeFileSync('D:/_edumid_main_all/02_DESIGN/Mobile_Design/_owner_decoded_app.html', decoded);
console.log('DECODED LEN:', decoded.length);
const screens = [...new Set(decoded.match(/data-screen="([^"]*)"/g))].map(x => x.match(/data-screen="([^"]*)"/)[1]).sort();
console.log('DATA-SCREEN:', JSON.stringify(screens));
const acts = [...new Set(decoded.match(/data-(?:act|hp)="([^"]*)"/g))].map(x => x.match(/data-(?:act|hp)="([^"]*)"/)[1]).sort();
console.log('DATA-ACT/HP:', JSON.stringify(acts));
// Print section headings
const heads = [...decoded.matchAll(/<h2[^>]*class="[^"]*headline-small[^"]*"[^>]*>(.*?)<\/h2>/gi)].map(m => m[1].replace(/<[^>]+>/g,'').trim());
console.log('HEADLINES:', JSON.stringify(heads.slice(0,60)));
