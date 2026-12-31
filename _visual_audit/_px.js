const fs=require('fs'),zlib=require('zlib');
function readPng(path){
  const b=fs.readFileSync(path);
  let pos=8, idat=[], w=0,h=0,bitDepth=0,colorType=0;
  while(pos<b.length){
    const len=b.readUInt32BE(pos), type=b.toString('ascii',pos+4,pos+8);
    if(type==='IHDR'){w=b.readUInt32BE(pos+8);h=b.readUInt32BE(pos+12);bitDepth=b[pos+16];colorType=b[pos+17];}
    if(type==='IDAT'){idat.push(b.slice(pos+8,pos+8+len));}
    pos+=12+len;
  }
  const raw=zlib.inflateSync(Buffer.concat(idat));
  return {w,h,bitDepth,colorType,raw};
}
function px(img,x,y){
  const {w,h,bitDepth,colorType,raw}=img;
  const bpp = colorType===6?4:(colorType===2?3:1);
  const stride = w*bpp;
  // unfilter
  const out=Buffer.alloc(h*stride);
  for(let row=0;row<h;row++){
    const ft=raw[row*(stride+1)];
    for(let col=0;col<stride;col++){
      const i=row*(stride+1)+1+col;
      let v=raw[i];
      const a=col>=bpp?out[row*stride+col-bpp]:0;
      const bb=row>0?out[(row-1)*stride+col]:0;
      const c=(row>0&&col>=bpp)?out[(row-1)*stride+col-bpp]:0;
      let val;
      if(ft===1)val=v+a;else if(ft===2)val=v+bb;else if(ft===3)val=v+((a+bb)>>1);else if(ft===4){const p=a+bb-c,pa=Math.abs(p-a),pb=Math.abs(p-bb),pc=Math.abs(p-c);val=v+(pa<=pb&&pa<=pc?a:(pb<=pc?bb:c));}else val=v;
      out[row*stride+col]=val&0xff;
    }
  }
  const i=y*stride+x*bpp;
  return [out[i],out[i+1],out[i+2]];
}
for(const f of ['teacher_products_1.png','teacher_products_dark.png','teacher_home_dark.png']){
  try{const img=readPng('D:/_edumid_main_all/_visual_audit/'+f);
  console.log(f, img.w+'x'+img.h, 'pixel(10,20)=',px(img,10,20), 'center=',px(img,Math.floor(img.w/2),Math.floor(img.h/2)));
  }catch(e){console.log(f,'ERR',e.message);}
}
