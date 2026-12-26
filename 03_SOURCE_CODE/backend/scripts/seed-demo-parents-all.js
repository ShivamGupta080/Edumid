#!/usr/bin/env node
/**
 * Create Parent demo accounts for ALL 131 students from DEMO100 school CSV data.
 *
 * Uses the actual father's phone number from the Excel export.
 * Handles duplicate phone numbers (siblings sharing one phone).
 * Links each student to their parent via students.parent_user_id.
 *
 * Usage:
 *   DATABASE_URL=postgres://postgres@localhost:5433/edumid node scripts/seed-demo-parents-all.js
 */

const argon2 = require('argon2');
const { Client } = require('pg');

const SCHOOL_CODE = 'DEMO100';
const PASSWORD = 'EdumidDemo@123';
const ROLE_KEY = 'parent';

// All 131 students from CSV with actual father's phone number
const STUDENTS = [
  { admNo: '583', name: 'PARAS KUMAR', father: 'Mr. Shiv Kumar', phone: '8115091787' },
  { admNo: '685', name: 'JANU PAL', father: 'Mr. Dashrath Pal', phone: '7041111601' },
  { admNo: '696', name: 'DIKSHA SHAKYA', father: 'Mr. Avnish Shakya', phone: '8009007269' },
  { admNo: '697', name: 'GEETANJALI CHAUHAN', father: 'Mr. Atul Singh Chauhan', phone: '9198662717' },
  { admNo: '698', name: 'REETESH SHKAYA', father: 'Mr. Sudheer Kumar', phone: '8922818596' },
  { admNo: '699', name: 'PRIYANSHU SHAKYA', father: 'Mr. Parmanand', phone: '9559186318' },
  { admNo: '700', name: 'VISHNU SHUKLA', father: 'Mr. Anand Shukla', phone: '9793445095' },
  { admNo: '701', name: 'DEVANSH SHUKLA', father: 'Mr. Santosh Shukla', phone: '9076973083' },
  { admNo: '702', name: 'AFJAL KHAN', father: 'Mr. Sajid', phone: '7678841131' },
  { admNo: '703', name: 'VANSHIKA CHAUHAN', father: 'Mr. Arvind', phone: '8506906827' },
  { admNo: '704', name: 'PRIYANSHI', father: 'Mr. Deepak', phone: '7267963272' },
  { admNo: '705', name: 'SIDDI', father: 'Mr. Deepak', phone: '7267963272' },
  { admNo: '706', name: 'ANAS KHAN', father: 'Mr. Najruddin', phone: '6388038737' },
  { admNo: '707', name: 'SUNDARI', father: 'Mr. Bablu', phone: '8127189668' },
  { admNo: '708', name: 'ALIYA', father: 'Mr. Khalil Khan', phone: '9650224516' },
  { admNo: '709', name: 'JAINAV', father: 'Mr. Sajid', phone: '7678841131' },
  { admNo: '710', name: 'PRIYANSHI', father: 'Mr. Pankaj Kumar', phone: '9236209119' },
  { admNo: '711', name: 'KAJAL', father: 'Mr. Sunil', phone: '9305770821' },
  { admNo: '712', name: 'CAISH MOHAMMAD', father: 'Mr. Jamaluddin', phone: '7753914139' },
  { admNo: '713', name: 'AYUSH', father: 'Mr. Sugreev', phone: '9695866121' },
  { admNo: '714', name: 'ALI MURATAZA', father: 'Mr. Khalid', phone: '7607985902' },
  { admNo: '715', name: 'ARPIT', father: 'Mr. Arun', phone: '6350571421' },
  { admNo: '716', name: 'HASAN', father: 'Mr. Sabban', phone: '6392437124' },
  { admNo: '717', name: 'JUBAID', father: 'Mr. Pappu', phone: '8081645776' },
  { admNo: '718', name: 'HASSAN', father: 'Mr. Hasim', phone: '9795014086' },
  { admNo: '719', name: 'AMAN', father: 'Mr. Esunddin', phone: '7860791470' },
  { admNo: '720', name: 'ADANAN', father: 'Mr. Najruddin', phone: '6388038737' },
  { admNo: '721', name: 'SONI', father: 'Mr. Mukesh Chandra', phone: '9559271240' },
  { admNo: '722', name: 'PALAK SAVITA', father: 'Mr. Pradeep', phone: '9354976615' },
  { admNo: '723', name: 'VISHAL', father: 'Mr. Kuldeep Kumar', phone: '9119955405' },
  { admNo: '724', name: 'VAISHNAVI', father: 'Mr. Akhilesh Tiwari', phone: '9696236872' },
  { admNo: '725', name: 'ALSHIFA', father: 'Mr. Salauddin', phone: '7355678626' },
  { admNo: '726', name: 'RUBINA KHATOON', father: 'Mr. Nasruddin Khan', phone: '8707723352' },
  { admNo: '727', name: 'JITIN SINGH BHADAURIYA', father: 'Mr. Ashok Singh Bhadauriya', phone: '9877192368' },
  { admNo: '728', name: 'KARAN SINGH', father: 'Mr. Mukesh Chandra', phone: '7753914340' },
  { admNo: '729', name: 'DIPTI', father: 'Mr. Kartar Singh', phone: '8009014706' },
  { admNo: '730', name: 'MOHINI', father: 'Mr. Jhaboo Lal', phone: '6392397889' },
  { admNo: '731', name: 'PAVAN', father: 'Mr. Ramesh Chandra Jatav', phone: '9651142041' },
  { admNo: '732', name: 'SANIYA', father: 'Mr. Mustkeen Khan', phone: '9140798849' },
  { admNo: '734', name: 'UTKARSH', father: 'Mr. Jayveer Pal', phone: '9979551944' },
  { admNo: '735', name: 'KETAN', father: 'Mr. Ajay Rathore', phone: '8295506598' },
  { admNo: '736', name: 'PUNEET PAL', father: 'Mr. Sanjiv', phone: '9621952616' },
  { admNo: '737', name: 'DEV KUMAR', father: 'Mr. Sanju', phone: '9198562080' },
  { admNo: '738', name: 'NANDANI KASHYAP', father: 'Mr. Tinku Kashyap', phone: '7307757602' },
  { admNo: '739', name: 'SUHANI SHUKLA', father: 'Mr. Dhananjay Shukla', phone: '7905177723' },
  { admNo: '740', name: 'SHAIVYA', father: 'Mr. Shyamu', phone: '7733011620' },
  { admNo: '741', name: 'DIVYANSHU PAL', father: 'Mr. Aditya Pal', phone: '7379554534' },
  { admNo: '742', name: 'VAIBHAV KASHYAP', father: 'Mr. Mahadev Kashyap', phone: '8081633693' },
  { admNo: '743', name: 'KAMAL KASHYAP', father: 'Mr. Sonu Kashyap', phone: '9336690359' },
  { admNo: '744', name: 'RAJ KASHYAP', father: 'Mr. Sonu Kashyap', phone: '9336690359' },
  { admNo: '745', name: 'PANKAJ KASHYAP', father: 'Mr. Amit Kashyap', phone: '8295454350' },
  { admNo: '746', name: 'SURYANSH CHAUHAN', father: 'Mr. Ravendra Singh Chauhan', phone: '9026207202' },
  { admNo: '747', name: 'FAIJAN ALI', father: 'Mohammad Khalil', phone: '9650224516' },
  { admNo: '748', name: 'BHARTI', father: 'Mr. Sonpal', phone: '8400129950' },
  { admNo: '749', name: 'LAVI', father: 'Mr. Ravendra', phone: '9971904562' },
  { admNo: '750', name: 'PRACHI', father: 'Mr. Rinku', phone: '9651704035' },
  { admNo: '751', name: 'ANANYA', father: 'Mr. Pradeep', phone: '9026712812' },
  { admNo: '752', name: 'SOMYA', father: 'Mr. Hitendra', phone: '7388495230' },
  { admNo: '753', name: 'KAMINI', father: 'Mr. Ajay', phone: '7985961713' },
  { admNo: '754', name: 'RITIKA', father: 'Mr. Shailendra', phone: '9198015104' },
  { admNo: '755', name: 'RACHNA', father: 'Mr. Gautam', phone: '7617847523' },
  { admNo: '756', name: 'SUMAIYA', father: 'Mr. Salauddin', phone: '7355678626' },
  { admNo: '757', name: 'JANVI', father: 'Mr. Ravi', phone: '8585911270' },
  { admNo: '758', name: 'NAITIK', father: 'Mr. Amlesh Pathak', phone: '8726964210' },
  { admNo: '759', name: 'DEV SHAKYA', father: 'Mr. Surjeet', phone: '9140148703' },
  { admNo: '760', name: 'RAJ', father: 'Mr. Chandan Singh', phone: '8009709593' },
  { admNo: '761', name: 'AMIT', father: 'Mr. Brajesh Kumar', phone: '9580486539' },
  { admNo: '762', name: 'VIVEK', father: 'Mr. Krishan Murari', phone: '7275438774' },
  { admNo: '763', name: 'BHOOPENDRA', father: 'Mr. Umesh Chandra', phone: '9336009091' },
  { admNo: '764', name: 'ISHNAK PAL', father: 'Mr. Niraj Pratap Singh', phone: '8188914067' },
  { admNo: '765', name: 'ARSLAN', father: 'Mr. Ashraf', phone: '8853382334' },
  { admNo: '766', name: 'NITIN', father: 'Mr. Sunil', phone: '8127309671' },
  { admNo: '767', name: 'MOHAN YADAV', father: 'Mr. Jayprakash', phone: '8127309671' },
  { admNo: '768', name: 'ARADHYA', father: 'Mr. Kaushal Kishor', phone: '9621189065' },
  { admNo: '769', name: 'FATIMA', father: 'Mr. Esnuddin', phone: '7860791470' },
  { admNo: '770', name: 'AVANI', father: 'Mr. Bhavan Pratap', phone: '8506970216' },
  { admNo: '771', name: 'PARI', father: 'Mr. Narendra', phone: '6355530838' },
  { admNo: '772', name: 'NAINVI', father: 'Mr. Shivpal', phone: '7388668310' },
  { admNo: '773', name: 'VAIBHAV SHUKLA', father: 'Mr. Krishan Murari Shukla', phone: '7275438774' },
  { admNo: '774', name: 'ABHINAV SHKAYA', father: 'Mr. Prabhakar', phone: '9625961953' },
  { admNo: '775', name: 'PRASENJEET', father: 'Mr. Sandeep', phone: '9198563229' },
  { admNo: '776', name: 'NAMAN', father: 'Mr. Jayveer', phone: '9409396174' },
  { admNo: '777', name: 'HARSH KUMAR', father: 'Mr. Mukesh Chandra', phone: '7753914340' },
  { admNo: '778', name: 'NISAR KHAN', father: 'Mr. Nayab Khan', phone: '9235408715' },
  { admNo: '779', name: 'HARSH', father: 'Mr. Uday Kumar', phone: '7459847533' },
  { admNo: '780', name: 'SHIV', father: 'Mr. Kamlesh', phone: '8726964210' },
  { admNo: '781', name: 'UTKARSH PATHAK', father: 'Mr. Vipin Pathak', phone: '9305962330' },
  { admNo: '782', name: 'ASHISH YADAV', father: 'Mr. Narendra Singh', phone: '9793812588' },
  { admNo: '783', name: 'SHAURAYA PATHAK', father: 'Mr. Manoj Pathak', phone: '8858608631' },
  { admNo: '784', name: 'YASH YADAV', father: 'Mr. Kashmir Yadav', phone: '8929220172' },
  { admNo: '785', name: 'ARYAN PANDEY', father: 'Mr. Ashok Pandey', phone: '7840854399' },
  { admNo: '786', name: 'ARADHYA SAVITA', father: 'Mr. Pradeep Kumar', phone: '9354936615' },
  { admNo: '787', name: 'AKSA', father: 'Mr. Mujeem Khan', phone: '9336428554' },
  { admNo: '788', name: 'ANISHA', father: 'Mr. Fool Singh', phone: '8887968902' },
  { admNo: '789', name: 'RADHIKA', father: 'Mr. Sarman', phone: '9794012570' },
  { admNo: '790', name: 'ALKA', father: 'Mr. Atul Singh Chauhan', phone: '9198662717' },
  { admNo: '791', name: 'DAMINI', father: 'Mr. Shailendra Kumar', phone: '9198015164' },
  { admNo: '792', name: 'SIDHRA', father: 'Mr. Saju', phone: '7905224413' },
  { admNo: '793', name: 'AYUSHI', father: 'Mr. Bantu', phone: '9559055375' },
  { admNo: '794', name: 'HIMANSHU', father: 'Mr. Pratap', phone: '8756254237' },
  { admNo: '795', name: 'ARSAN', father: 'Mr. Hasim', phone: '9795014086' },
  { admNo: '796', name: 'AAHAD', father: 'Mr. Hasrat', phone: '6388613702' },
  { admNo: '797', name: 'VEER', father: 'Mr. Neeraj', phone: '8726491526' },
  { admNo: '798', name: 'FARHAN', father: 'Mr. Chhote Miyan', phone: '9930457966' },
  { admNo: '799', name: 'KAISH', father: 'Mr. Slauddin', phone: '7985033706' },
  { admNo: '800', name: 'PRANCHAL', father: 'Mr. Kaushlendra', phone: '9654186069' },
  { admNo: '801', name: 'SAURABH', father: 'Mr. Shyamu', phone: '7733011620' },
  { admNo: '802', name: 'ARYAN', father: 'Mr. Anil', phone: '9695772578' },
  { admNo: '803', name: 'KARTIK', father: 'Mr. Krishan Kant Shukla', phone: '7275438774' },
  { admNo: '804', name: 'AMAN', father: 'Mr. Indrapal', phone: '8460707342' },
  { admNo: '805', name: 'ARANV', father: 'Mr. Indrapal', phone: '8460707342' },
  { admNo: '806', name: 'RAJ', father: 'Mr. Dharmendra', phone: '9005679943' },
  { admNo: '807', name: 'ANSHIKA', father: 'Mr. Jayveer Singh', phone: '7056869668' },
  { admNo: '808', name: 'PALAK DUBEY', father: 'Mr. Nanku Dubey', phone: '9696411473' },
  { admNo: '809', name: 'KISHAN GUPTA', father: 'Mr. Avadhesh Gupta', phone: '6392177390' },
  { admNo: '810', name: 'AKRATI', father: 'Mr. Ankit Kumar', phone: '9956100644' },
  { admNo: '811', name: 'SHIVNYA', father: 'Mr. Sudheer Kumar', phone: '8922818596' },
  { admNo: '812', name: 'SADHANA', father: 'Mr. Vinod Kumar', phone: '7524097843' },
  { admNo: '813', name: 'KUNAL', father: 'Mr. Shyam Singh', phone: '9198561998' },
  { admNo: '814', name: 'ANAS', father: 'Mr. Monish', phone: '7834997510' },
  { admNo: '815', name: 'SHIKHAR', father: 'Mr. Sumeer', phone: '8127309671' },
  { admNo: '816', name: 'ANUBHAV', father: 'Mr. Kuldeep Singh', phone: '9070601992' },
  { admNo: '817', name: 'KARAN', father: 'Mr. Vinod', phone: '9956687688' },
  { admNo: '818', name: 'SOMYA', father: 'Mr. Nandkishor', phone: '9616525823' },
  { admNo: '819', name: 'ANUSHTHA', father: 'Mr. Ankit Kumar', phone: '9956100644' },
  { admNo: '820', name: 'ANANYA', father: 'Mr. Girendra Singh', phone: '9559055375' },
  { admNo: '821', name: 'REET', father: 'Mr. Sudheer', phone: '7390078774' },
  { admNo: '822', name: 'SOMYA', father: 'Mr. Bade Dubey', phone: '7905307113' },
  { admNo: '823', name: 'PRAVAL CHAUHAN', father: 'Mr. Raguveer Chauhan', phone: '8400183354' },
  { admNo: '824', name: 'DEVANSH', father: 'Mr. Sonu', phone: '7524811763' },
  { admNo: '825', name: 'PALLAVI', father: 'Mr. Sonu', phone: '7524811763' },
];

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    console.error('SEED FAILED: DATABASE_URL env var is required.');
    process.exit(1);
  }

  const c = new Client({ connectionString: url });
  await c.connect();
  try {
    // Find DEMO100 client
    const clientRes = await c.query("SELECT id FROM clients WHERE UPPER(school_code) = $1 AND deleted_at IS NULL", [SCHOOL_CODE]);
    if (!clientRes.rows[0]) {
      console.error(`SEED FAILED: No client found with school_code=${SCHOOL_CODE}`);
      process.exit(1);
    }
    const clientId = clientRes.rows[0].id;
    console.log(`Client: ${clientId} (${SCHOOL_CODE})`);

    // Find parent role
    const roleRes = await c.query("SELECT id FROM roles WHERE key = $1", [ROLE_KEY]);
    if (!roleRes.rows[0]) {
      console.error(`SEED FAILED: Role '${ROLE_KEY}' not found`);
      process.exit(1);
    }
    const roleId = roleRes.rows[0].id;
    console.log(`Role: ${roleId} (${ROLE_KEY})`);

    // Track unique phone numbers to avoid duplicate users (siblings share phone)
    const phoneToParentUserId = new Map();
    let parentCreated = 0, parentSkipped = 0;
    let linked = 0, linkSkipped = 0;

    for (const s of STUDENTS) {
      const fullPhone = '+91' + s.phone;

      // --- Step 1: Create/get parent user account ---
      let parentUserId;
      if (phoneToParentUserId.has(s.phone)) {
        // Sibling shares phone — reuse existing parent account
        parentUserId = phoneToParentUserId.get(s.phone);
        parentSkipped++;
      } else {
        const email = `parent${s.admNo}@demo.edumid`;
        const existing = await c.query("SELECT id FROM users WHERE email = $1 AND deleted_at IS NULL", [email]);
        if (existing.rows[0]) {
          parentUserId = existing.rows[0].id;
          parentSkipped++;
        } else {
          const hash = await argon2.hash(PASSWORD, { type: argon2.argon2id, memoryCost: 65536, timeCost: 3, parallelism: 4 });
          const ins = await c.query(
            `INSERT INTO users (email, phone, password_hash, full_name, status, email_verified, phone_verified, client_id, is_super_admin)
             VALUES ($1, $2, $3, $4, 'active', TRUE, TRUE, $5, FALSE)
             RETURNING id`,
            [email, fullPhone, hash, s.father, clientId]
          );
          parentUserId = ins.rows[0].id;

          // Assign parent role
          await c.query(
            'INSERT INTO user_roles (user_id, role_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
            [parentUserId, roleId]
          );
          parentCreated++;
        }
        phoneToParentUserId.set(s.phone, parentUserId);
      }

      // --- Step 2: Link student to parent via students.parent_user_id ---
      const studentRes = await c.query(
        `SELECT id FROM students WHERE admission_no = $1 AND client_id = $2 AND deleted_at IS NULL`,
        [s.admNo, clientId]
      );

      if (studentRes.rows[0]) {
        await c.query(
          `UPDATE students SET parent_user_id = $1 WHERE id = $2`,
          [parentUserId, studentRes.rows[0].id]
        );
        linked++;
      } else {
        linkSkipped++;
        console.log(`  ⚠ Student not found: ${s.admNo} (${s.name})`);
      }
    }

    console.log(`\n✅ Done:`);
    console.log(`   Parents created: ${parentCreated}`);
    console.log(`   Parents skipped (existing/duplicate phone): ${parentSkipped}`);
    console.log(`   Students linked to parent: ${linked}`);
    console.log(`   Students not found: ${linkSkipped}`);
    console.log(`   Total students: ${STUDENTS.length}`);
    console.log(`   Unique parent phone numbers: ${phoneToParentUserId.size}`);
  } finally {
    await c.end();
  }
}

main().catch((e) => {
  console.error('SEED FAILED:', e.message);
  process.exit(1);
});