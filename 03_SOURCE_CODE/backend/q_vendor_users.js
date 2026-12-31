const {Pool}=require('pg');
const p=new Pool({host:'localhost',port:5433,database:'edumid',user:'edumid',password:''});
(async()=>{
  try{
    const r=await p.query(`
      SELECT r.key AS role, p.key AS perm
      FROM users u JOIN user_roles ur ON ur.user_id=u.id JOIN roles r ON r.id=ur.role_id
      JOIN role_permissions rp ON rp.role_id=r.id JOIN permissions p ON p.id=rp.permission_id
      WHERE u.email='mainvendor@demo.edumid'
        AND p.key IN ('dispatch.mark_ready','dispatch.record_courier','student.view','student.edit','student.card.send_print','student.photo.upload')
      ORDER BY p.key`);
    console.log('VENDOR_ADMIN_DISPATCH_PERMS',JSON.stringify(r.rows,null,1));
  }catch(e){console.log('ERR',e.message)}
  await p.end();
})();
