const {Client}=require('pg');
const argon2=require('argon2');
const PWD='EdumidDemo@123';
(async()=>{
  const c=new Client({host:'localhost',port:5433,user:'edumid',password:PWD,database:'edumid'});
  await c.connect();
  const hash=await argon2.hash(PWD);
  const C1='db3e60e5-1a34-4012-bb45-04b5c81aca78'; // DEMO100 EdumID Demo Public School

  // 1. Clean BULK_ campuses (leftover test data). FK triggers are disabled for the
  //    delete so the deep cascade (proofs->projects->...) can't block test-data cleanup.
  const bulkIds=(await c.query(`SELECT id FROM clients WHERE school_code LIKE 'BULK_%'`)).rows.map(r=>r.id);
  if(bulkIds.length){
    const bulkUsers=(await c.query(`SELECT id FROM users WHERE client_id = ANY($1::uuid[])`,[bulkIds])).rows.map(r=>r.id);
    try{ await c.query(`SET session_replication_role = replica`); }catch(e){ console.log('[CLEAN] cannot disable FK triggers:',e.message.split('\n')[0]); }
    if(bulkUsers.length){
      const du=await c.query(`DELETE FROM users WHERE id = ANY($1::uuid[])`,[bulkUsers]);
      console.log('[CLEAN] bulk users deleted =',du.rowCount);
    }
    const refTables=['proofs','proof_reviews','projects','students','form_settings','sync_receipts','import_batches',
      'photo_assets','templates','invoices','wallets','user_campuses','delegations','notices','complaints',
      'complaint_categories','attendance','tasks','transport_drivers','driver_locations','public_orders',
      'notifications','gate_scans'];
    for(const t of refTables){
      try{ const d=await c.query(`DELETE FROM ${t} WHERE client_id = ANY($1::uuid[])`,[bulkIds]); if(d.rowCount) console.log(`[CLEAN] ${t}: ${d.rowCount}`);}catch(e){}
    }
    const bulk=await c.query(`DELETE FROM clients WHERE id = ANY($1::uuid[]) RETURNING id`,[bulkIds]);
    console.log('[CLEAN] deleted BULK_ campuses =',bulk.rowCount);
    try{ await c.query(`SET session_replication_role = DEFAULT`); }catch(e){}
  } else console.log('[CLEAN] no BULK_ campuses');

  // 2. Create campus2 (DEMO200) if absent
  let c2=await c.query(`SELECT id FROM clients WHERE school_code='DEMO200'`);
  if(!c2.rows.length){
    const v=await c.query(`SELECT owner_vendor_id, servicing_vendor_id FROM clients WHERE id=$1`,[C1]);
    c2=await c.query(`INSERT INTO clients (school_code,name,status,owner_vendor_id,servicing_vendor_id,created_at,updated_at)
      VALUES ('DEMO200','EdumID Demo School 2','active',$1,$2,now(),now()) RETURNING id`,
      [v.rows[0].owner_vendor_id, v.rows[0].servicing_vendor_id]);
    console.log('[CAMPUS2] created',c2.rows[0].id);
  } else console.log('[CAMPUS2] exists',c2.rows[0].id);
  const C2=c2.rows[0].id;

  // role ids
  const roler=await c.query(`SELECT id,key FROM roles WHERE key IN ('super_principal','school_admin')`);
  const R={}; roler.rows.forEach(r=>R[r.key]=r.id);

  async function ensureUser(email,name,roleId,clientId,isSuper){
    let u=await c.query(`SELECT id FROM users WHERE email=$1`,[email]);
    if(!u.rows.length){
      u=await c.query(`INSERT INTO users (email,password_hash,full_name,status,email_verified,phone_verified,is_super_admin,client_id,created_at,updated_at)
        VALUES ($1,$2,$3,'active',true,true,$4,$5,now(),now()) RETURNING id`,[email,hash,name,isSuper,clientId]);
    } else {
      await c.query(`UPDATE users SET password_hash=$2,full_name=$3,status='active',email_verified=true,phone_verified=true,is_super_admin=$4,client_id=$5,deleted_at=NULL,updated_at=now() WHERE id=$1`,
        [u.rows[0].id,hash,name,isSuper,clientId]);
    }
    const uid=u.rows[0].id;
    // role
    const ex=await c.query(`SELECT 1 FROM user_roles WHERE user_id=$1 AND role_id=$2`,[uid,roleId]);
    if(!ex.rows.length) await c.query(`INSERT INTO user_roles (user_id,role_id) VALUES ($1,$2)`,[uid,roleId]);
    // clear cached role/client scope (table may not exist in older schema versions)
    try{ await c.query(`DELETE FROM user_cache WHERE user_id=$1`,[uid]); }catch(e){}
    return uid;
  }

  // 3. SP (super_principal, campus1) — super_principal reads resolve via user_campuses.
  const sp=await ensureUser('campusowner@demo.edumid','Demo Multi-Campus Owner',R['super_principal'],C1,false);
  // Explicit campus set for the SP: campus1 + campus2 (cross-campus read/write source of truth).
  for(const cid of [C1,C2]){
    const ex=await c.query(`SELECT 1 FROM user_campuses WHERE user_id=$1 AND client_id=$2`,[sp,cid]);
    if(!ex.rows.length) await c.query(`INSERT INTO user_campuses (user_id,client_id,assigned_by) VALUES ($1,$2,$3)`,[sp,cid,sp]);
  }
  console.log('[SP] campusowner@demo.edumid uid=',sp,'+ user_campuses rows for campus1+campus2');

  // 4. campus owners
  const o1=await ensureUser('owner@campus1demo.edumid','Campus1 Owner',R['school_admin'],C1,false);
  const o2=await ensureUser('owner@campus2demo.edumid','Campus2 Owner',R['school_admin'],C2,false);
  console.log('[OWN] c1=',o1,'c2=',o2);

  // 5. classes per campus
  async function ensureClass(clientId,name){
    const ex=await c.query(`SELECT c.id FROM classes c JOIN projects p ON p.id=c.project_id WHERE c.name=$1 AND p.client_id=$2 AND c.deleted_at IS NULL`,[name,clientId]);
    if(ex.rows.length) return ex.rows[0].id;
    let pr=await c.query(`SELECT id FROM projects WHERE client_id=$1 ORDER BY created_at LIMIT 1`,[clientId]);
    if(!pr.rows.length){
      pr=await c.query(`INSERT INTO projects (client_id,name,product_kind,status,created_by,created_at,updated_at) VALUES ($1,'Default Project','ID_CARD','active',$2,now(),now()) RETURNING id`,[clientId,sp]);
    }
    const r=await c.query(`INSERT INTO classes (project_id,name,class_scope,created_at) VALUES ($1,$2,'FULL',now()) RETURNING id`,[pr.rows[0].id,name]);
    return r.rows[0].id;
  }
  const c1clsA=await ensureClass(C1,'Class 10-A');
  const c1clsB=await ensureClass(C1,'Class 10-B');
  const c2clsA=await ensureClass(C2,'Class 9-A');
  console.log('[CLASS] c1A=',c1clsA,'c1B=',c1clsB,'c2A=',c2clsA);

  // 6. students per campus (a couple)
  async function ensureStudent(clientId,name,adm,classId){
    const ex=await c.query(`SELECT id FROM students WHERE admission_no=$1 AND client_id=$2 AND deleted_at IS NULL`,[adm,clientId]);
    if(ex.rows.length) return ex.rows[0].id;
    const r=await c.query(`INSERT INTO students (client_id,full_name,admission_no,class_id,status,created_at,updated_at) VALUES ($1,$2,$3,$4,'active',now(),now()) RETURNING id`,[clientId,name,adm,classId]);
    return r.rows[0].id;
  }
  const s1=await ensureStudent(C1,'Aarav Sharma','DEMOADM001',c1clsA);
  const s2=await ensureStudent(C1,'Diya Patel','DEMOADM002',c1clsB);
  const s3=await ensureStudent(C2,'Kabir Singh','C2ADM001',c2clsA);
  const s4=await ensureStudent(C2,'Anaya Rao','C2ADM002',c2clsA);
  console.log('[STUDENT] c1=',s1,s2,'c2=',s3,s4);

  await c.end();
  console.log('DONE');
})().catch(e=>{console.error('ERR',e.message);process.exit(1);});
