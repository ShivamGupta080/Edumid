const fs=require('fs'),crypto=require('crypto');
const dir='D:/_edumid_main_all/_visual_audit/';
for(const f of ['teacher_products_1.png','teacher_products_2.png','teacher_products_dark.png','teacher_home_1.png','teacher_home_2.png','teacher_more.png']){
  try{const b=fs.readFileSync(dir+f);console.log(f, b.length+'B', crypto.createHash('md5').update(b).digest('hex').slice(0,10));}catch(e){console.log(f,'ERR');}
}
