#!/usr/bin/env node
/**
 * Demo Student accounts seed — Munni Devi Adarsh Public School (DEMO100)
 *
 * Reads student data from the Excel export and creates user accounts so
 * students can log in to the EdumID mobile app.
 *
 * Each student gets:
 *   - email: student{admNo}@demo.edumid
 *   - password: EdumidDemo@123 (argon2 hashed)
 *   - role: student
 *   - client_id: DEMO100 school client
 *
 * Usage:
 *   DATABASE_URL=postgres://... node scripts/seed-demo-students.js
 *
 * Idempotent: INSERT ... ON CONFLICT (email) DO NOTHING for users,
 * ON CONFLICT DO NOTHING for user_roles.
 */

const argon2 = require('argon2');
const { Client } = require('pg');

const SCHOOL_CODE = 'DEMO100';
const PASSWORD = 'EdumidDemo@123';
const ROLE_KEY = 'student';

// ---- Student data extracted from Excel export ----
// Columns: schoolCode, admNo, FIRSTNAME, LASTNAME(class), dob(sec), className(profilePic),
// sec(fatherName), gender(motherName), profilePic(fatherMobNo), link, Fathername(null),
// Mothername(null), fatherMobNo(address), email(null), ...
const STUDENTS = [
  { admNo: '583', name: 'PARAS KUMAR', class: '10th', section: 'A', father: 'Mr. Shiv Kumar', mother: 'Mrs. Rekha Devi', phone: '8115091787', address: 'Vill Vinayakpur Post Hathin Chhibramau Kannauj' },
  { admNo: '685', name: 'JANU PAL', class: '6th', section: 'A', father: 'Mr. Dashrath Pal', mother: 'Mrs. Sudama Devi', phone: '7041111601', address: 'Vill Tilokapur Post Hathin Chhibramau Kannauj' },
  { admNo: '696', name: 'DIKSHA SHAKYA', class: '8th', section: 'A', father: 'Mr. Avnish Shakya', mother: 'Mrs. Vinita Devi', phone: '8009007269', address: 'Gram Atiya Post Hathin' },
  { admNo: '697', name: 'GEETANJALI CHAUHAN', class: '8th', section: 'A', father: 'Mr. Atul Singh Chauhan', mother: 'Mrs. Pushplata Devi', phone: '9198662717', address: 'Gram Hathin Post Hathin' },
  { admNo: '698', name: 'REETESH SHKAYA', class: '8th', section: 'A', father: 'Mr. Sudheer Kumar', mother: 'Mrs. Babli Devi', phone: '8922818596', address: 'Gram Atiya Post Hathin' },
  { admNo: '699', name: 'PRIYANSHU SHAKYA', class: '8th', section: 'A', father: 'Mr. Parmanand', mother: 'Mrs. Sandhya Devi', phone: '9559186318', address: 'Gram Antpur Post Hathin' },
  { admNo: '700', name: 'VISHNU SHUKLA', class: '7th', section: 'A', father: 'Mr. Anand Shukla', mother: 'Mrs. Nidhi Devi', phone: '9793445095', address: 'Gram Vinayakpur Post Hathin' },
  { admNo: '701', name: 'DEVANSH SHUKLA', class: '7th', section: 'A', father: 'Mr. Santosh Shukla', mother: 'Mrs. Dablu Shukla', phone: '9076973083', address: 'Gram Vinayakpur Post Hathin' },
  { admNo: '702', name: 'AFJAL KHAN', class: '7th', section: 'A', father: 'Mr. Sajid', mother: 'Mrs. Shayara', phone: '7678841131', address: 'Gram Kapoorpur Post Hathin' },
  { admNo: '703', name: 'VANSHIKA CHAUHAN', class: '7th', section: 'A', father: 'Mr. Arvind', mother: 'Mrs. Arti', phone: '8506906827', address: 'Gram Hathin Post Hathin' },
  { admNo: '704', name: 'PRIYANSHI', class: '7th', section: 'A', father: 'Mr. Deepak', mother: 'Mrs. Geeta', phone: '7267963272', address: 'Gram Hathin Post Hathin' },
  { admNo: '705', name: 'SIDDI', class: '7th', section: 'A', father: 'Mr. Deepak', mother: 'Mrs. Geeta', phone: '7267963272', address: 'Gram Hathin Post Hathin' },
  { admNo: '706', name: 'ANAS KHAN', class: '7th', section: 'A', father: 'Mr. Najruddin', mother: 'Mrs. Rabiya', phone: '6388038737', address: 'Gram Kapoorpur Post Hathin' },
  { admNo: '707', name: 'SUNDARI', class: '6th', section: 'A', father: 'Mr. Bablu', mother: 'Mrs. Daya Devi', phone: '8127189668', address: 'Gram Hathin Post Hathin' },
  { admNo: '708', name: 'ALIYA', class: '6th', section: 'A', father: 'Mr. Khalil Khan', mother: 'Mrs. Parveen', phone: '9650224516', address: 'Gram Hathin Post Hathin' },
  { admNo: '709', name: 'JAINAV', class: '6th', section: 'A', father: 'Mr. Sajid', mother: 'Mrs. Shayara', phone: '7678841131', address: 'Gram Kapoorpur Post Hathin' },
  { admNo: '710', name: 'PRIYANSHI', class: '6th', section: 'A', father: 'Mr. Pankaj Kumar', mother: 'Mrs. Rekha Devi', phone: '9236209119', address: 'Gram Hathin Post Hathin' },
  { admNo: '711', name: 'KAJAL', class: '6th', section: 'A', father: 'Mr. Sunil', mother: 'Mrs. Neelam', phone: '9305770821', address: 'Gram Vinayakpur Post Hathin' },
  { admNo: '712', name: 'CAISH MOHAMMAD', class: '6th', section: 'A', father: 'Mr. Jamaluddin', mother: 'Mrs. Shamsheeda Begam', phone: '7753914139', address: 'Gram Hathin Post Hathin' },
  { admNo: '713', name: 'AYUSH', class: '6th', section: 'A', father: 'Mr. Sugreev', mother: 'Mrs. Ranno Devi', phone: '9695866121', address: 'Gram Hathin Post Hathin' },
  { admNo: '714', name: 'ALI MURATAZA', class: '6th', section: 'A', father: 'Mr. Khalid', mother: 'Mrs. Sanju', phone: '7607985902', address: 'Gram Kapoorpur Post Hathin' },
  { admNo: '715', name: 'ARPIT', class: '6th', section: 'A', father: 'Mr. Arun', mother: 'Mrs. Sarla', phone: '6350571421', address: 'Gram Bikupur Post Bahalvalpur' },
  { admNo: '716', name: 'HASAN', class: '6th', section: 'A', father: 'Mr. Sabban', mother: 'Mrs. Rubina', phone: '6392437124', address: 'Gram Kapoorpur Post Hathin' },
  { admNo: '717', name: 'JUBAID', class: '6th', section: 'A', father: 'Mr. Pappu', mother: 'Mrs. Sabana', phone: '8081645776', address: 'Gram Kapoorpur Post Hathin' },
  { admNo: '718', name: 'HASSAN', class: '6th', section: 'A', father: 'Mr. Hasim', mother: 'Mrs. Sahrunnisha', phone: '9795014086', address: 'Gram Kapoorpur Post Hathin' },
  { admNo: '719', name: 'AMAN', class: '6th', section: 'A', father: 'Mr. Esunddin', mother: 'Mrs. Afsana', phone: '7860791470', address: 'Gram Kapoorpur Post Hathin' },
  { admNo: '720', name: 'ADANAN', class: '6th', section: 'A', father: 'Mr. Najruddin', mother: 'Mrs. Rabiya', phone: '6388038737', address: 'Gram Kapoorpur Post Hathin' },
  { admNo: '721', name: 'SONI', class: '11th', section: 'A', father: 'Mr. Mukesh Chandra', mother: 'Mrs. Sarita', phone: '9559271240', address: 'Gram Madiyan Post Hathin' },
  { admNo: '722', name: 'PALAK SAVITA', class: '11th', section: 'A', father: 'Mr. Pradeep', mother: 'Mrs. Sudha Devi', phone: '9354976615', address: 'Gram Hathin Post Hathin' },
  { admNo: '723', name: 'VISHAL', class: '11th', section: 'A', father: 'Mr. Kuldeep Kumar', mother: 'Mrs. Sudha Devi', phone: '9119955405', address: 'Gram Bikupur Post Bahalvalpur' },
  { admNo: '724', name: 'VAISHNAVI', class: '9th', section: 'A', father: 'Mr. Akhilesh Tiwari', mother: 'Mrs. Rajni Devi', phone: '9696236872', address: 'Gram Bikupur Post Bahalvalpur' },
  { admNo: '725', name: 'ALSHIFA', class: '9th', section: 'A', father: 'Mr. Salauddin', mother: 'Mrs. Farjana', phone: '7355678626', address: 'Gram Kapoorpur Post Hathin' },
  { admNo: '726', name: 'RUBINA KHATOON', class: '9th', section: 'A', father: 'Mr. Nasruddin Khan', mother: 'Mrs. Rukiaya Khatoon', phone: '8707723352', address: 'Gram Kapoorpur Post Hathin' },
  { admNo: '727', name: 'JITIN SINGH BHADAURIYA', class: '9th', section: 'A', father: 'Mr. Ashok Singh Bhadauriya', mother: 'Mrs. Punita Devi', phone: '9877192368', address: 'Gram Hathin Post Hathin' },
  { admNo: '728', name: 'KARAN SINGH', class: '6th', section: 'A', father: 'Mr. Mukesh Chandra', mother: 'Mrs. Soni Devi', phone: '7753914340', address: 'Gram Tilokapur Post Hathin' },
  { admNo: '729', name: 'DIPTI', class: '11th', section: 'A', father: 'Mr. Kartar Singh', mother: 'Mrs. Premlata', phone: '8009014706', address: 'Gram Atiya Post Hathin' },
  { admNo: '730', name: 'MOHINI', class: '11th', section: 'A', father: 'Mr. Jhaboo Lal', mother: 'Mrs. Anita Devi', phone: '6392397889', address: 'Gram Bikupur Post Bahalvalpur' },
  { admNo: '731', name: 'PAVAN', class: '9th', section: 'A', father: 'Mr. Ramesh Chandra Jatav', mother: 'Mrs. Anita Devi', phone: '9651142041', address: 'Gram Bikupur Post Bahalvalpur' },
  { admNo: '732', name: 'SANIYA', class: '6th', section: 'A', father: 'Mr. Mustkeen Khan', mother: 'Mrs. Parveen', phone: '9140798849', address: 'Gram Bikupur Post Bahalvalpur' },
  { admNo: '734', name: 'UTKARSH', class: '6th', section: 'A', father: 'Mr. Jayveer Pal', mother: 'Mrs. Soni Devi', phone: '9979551944', address: 'Gram Tilokapur Post Hathin' },
  { admNo: '735', name: 'KETAN', class: '6th', section: 'A', father: 'Mr. Ajay Rathore', mother: 'Mrs. Pooja Devi', phone: '8295506598', address: 'Gram Tilokapur Post Hathin' },
  { admNo: '736', name: 'PUNEET PAL', class: '6th', section: 'A', father: 'Mr. Sanjiv', mother: 'Mrs. Poonam', phone: '9621952616', address: 'Gram Tilokapur Post Hathin' },
  { admNo: '737', name: 'DEV KUMAR', class: '6th', section: 'A', father: 'Mr. Sanju', mother: 'Mrs. Sangeeta', phone: '9198562080', address: 'Gram Tilokapur Post Hathin' },
  { admNo: '738', name: 'NANDANI KASHYAP', class: '7th', section: 'A', father: 'Mr. Tinku Kashyap', mother: 'Mrs. Rani Devi', phone: '7307757602', address: 'Gram Bikupur Post Bahalvalpur' },
  { admNo: '739', name: 'SUHANI SHUKLA', class: '7th', section: 'A', father: 'Mr. Dhananjay Shukla', mother: 'Mrs. Vandana Shukla', phone: '7905177723', address: 'Gram Vinayakpur Post Hathin' },
  { admNo: '740', name: 'SHAIVYA', class: '7th', section: 'A', father: 'Mr. Shyamu', mother: 'Mrs. Kamini', phone: '7733011620', address: 'Gram Bikupur Post Bahalvalpur' },
  { admNo: '741', name: 'DIVYANSHU PAL', class: '7th', section: 'A', father: 'Mr. Aditya Pal', mother: 'Mrs. Vinita Devi', phone: '7379554534', address: 'Gram Tilokapur Post Hathin' },
  { admNo: '742', name: 'VAIBHAV KASHYAP', class: '7th', section: 'A', father: 'Mr. Mahadev Kashyap', mother: 'Mrs. Soni Devi', phone: '8081633693', address: 'Gram Bikupur Post Bahalvalpur' },
  { admNo: '743', name: 'KAMAL KASHYAP', class: '7th', section: 'A', father: 'Mr. Sonu Kashyap', mother: 'Mrs. Arti Devi', phone: '9336690359', address: 'Gram Bikupur Post Bahalvalpur' },
  { admNo: '744', name: 'RAJ KASHYAP', class: '7th', section: 'A', father: 'Mr. Sonu Kashyap', mother: 'Mrs. Arti Devi', phone: '9336690359', address: 'Gram Bikupur Post Bahalvalpur' },
  { admNo: '745', name: 'PANKAJ KASHYAP', class: '7th', section: 'A', father: 'Mr. Amit Kashyap', mother: 'Mrs. Soni Devi', phone: '8295454350', address: 'Gram Bikupur Post Bahalvalpur' },
  { admNo: '746', name: 'SURYANSH CHAUHAN', class: '7th', section: 'A', father: 'Mr. Ravendra Singh Chauhan', mother: 'Mrs. Komal', phone: '9026207202', address: 'Gram Hathin Post Hathin' },
  { admNo: '747', name: 'FAIJAN ALI', class: '7th', section: 'A', father: 'Mohammad Khalil', mother: 'Mrs. Parveen Begam', phone: '9650224516', address: 'Gram Hathin Post Hathin' },
  { admNo: '748', name: 'BHARTI', class: '9th', section: 'A', father: 'Mr. Sonpal', mother: 'Mrs. Rama Devi', phone: '8400129950', address: 'Gram Vinayakpur Post Hathin' },
  { admNo: '749', name: 'LAVI', class: '5th', section: 'A', father: 'Mr. Ravendra', mother: 'Mrs. Priti', phone: '9971904562', address: 'Gram Atiya Post Hathin' },
  { admNo: '750', name: 'PRACHI', class: '5th', section: 'A', father: 'Mr. Rinku', mother: 'Mrs. Arti', phone: '9651704035', address: 'Vill Atiya Post Hathin Chhibramau Kannauj' },
  { admNo: '751', name: 'ANANYA', class: '5th', section: 'A', father: 'Mr. Pradeep', mother: 'Mrs. Snehlata', phone: '9026712812', address: 'Gram Antpur Post Hathin' },
  { admNo: '752', name: 'SOMYA', class: '5th', section: 'A', father: 'Mr. Hitendra', mother: 'Mrs. Nitu', phone: '7388495230', address: 'Gram Tilokapur Post Hathin' },
  { admNo: '753', name: 'KAMINI', class: '5th', section: 'A', father: 'Mr. Ajay', mother: 'Mrs. Pooja', phone: '7985961713', address: 'Gram Hathin Post Hathin' },
  { admNo: '754', name: 'RITIKA', class: '5th', section: 'A', father: 'Mr. Shailendra', mother: 'Mrs. Alpana', phone: '9198015104', address: 'Gram Vinayakpur Post Hathin' },
  { admNo: '755', name: 'RACHNA', class: '5th', section: 'A', father: 'Mr. Gautam', mother: 'Mrs. Pinki', phone: '7617847523', address: 'Gram Atiya Post Hathin' },
  { admNo: '756', name: 'SUMAIYA', class: '5th', section: 'A', father: 'Mr. Salauddin', mother: 'Mrs. Farjana', phone: '7355678626', address: 'Gram Kapoorpur Post Hathin' },
  { admNo: '757', name: 'JANVI', class: '5th', section: 'A', father: 'Mr. Ravi', mother: 'Mrs. Vinita', phone: '8585911270', address: 'Vill Hathin Post Hathin Chhibramau Kannauj' },
  { admNo: '758', name: 'NAITIK', class: '5th', section: 'A', father: 'Mr. Amlesh Pathak', mother: 'Mrs. Sangeeta Pathak', phone: '8726964210', address: 'Gram Antpur Post Hathin' },
  { admNo: '759', name: 'DEV SHAKYA', class: '5th', section: 'A', father: 'Mr. Surjeet', mother: 'Mrs. Khushboo', phone: '9140148703', address: 'Gram Atiya Post Hathin' },
  { admNo: '760', name: 'RAJ', class: '5th', section: 'A', father: 'Mr. Chandan Singh', mother: 'Mrs. Rani', phone: '8009709593', address: 'Gram Hathin Post Hathin' },
  { admNo: '761', name: 'AMIT', class: '5th', section: 'A', father: 'Mr. Brajesh Kumar', mother: 'Mrs. Renu Devi', phone: '9580486539', address: 'Gram Rooppoor Post Chandarpur' },
  { admNo: '762', name: 'VIVEK', class: '5th', section: 'A', father: 'Mr. Krishan Murari', mother: 'Mrs. Anamika Devi', phone: '7275438774', address: 'Gram Vinayakpur Post Hathin' },
  { admNo: '763', name: 'BHOOPENDRA', class: '5th', section: 'A', father: 'Mr. Umesh Chandra', mother: 'Mrs. Rajkumari', phone: '9336009091', address: 'Gram Vinayakpur Post Hathin' },
  { admNo: '764', name: 'ISHNAK PAL', class: '9th', section: 'A', father: 'Mr. Niraj Pratap Singh', mother: 'Mrs. Kunti Devi', phone: '8188914067', address: 'Gram Tilokapur Post Hathin' },
  { admNo: '765', name: 'ARSLAN', class: '5th', section: 'A', father: 'Mr. Ashraf', mother: 'Mrs. Yasmeen', phone: '8853382334', address: 'Gram Kapoorpur Post Hathin' },
  { admNo: '766', name: 'NITIN', class: '5th', section: 'A', father: 'Mr. Sunil', mother: 'Mrs. Rajni Devi', phone: '8127309671', address: 'Gram Natha Nagla Post Hathin' },
  { admNo: '767', name: 'MOHAN YADAV', class: '5th', section: 'A', father: 'Mr. Jayprakash', mother: 'Mrs. Rita Devi', phone: '8127309671', address: 'Gram Natha Nagla Post Hathin' },
  { admNo: '768', name: 'ARADHYA', class: '4th', section: 'A', father: 'Mr. Kaushal Kishor', mother: 'Mrs. Laxmi Devi', phone: '9621189065', address: 'Gram Atiya Post Hathin' },
  { admNo: '769', name: 'FATIMA', class: '4th', section: 'A', father: 'Mr. Esnuddin', mother: 'Mrs. Afsana', phone: '7860791470', address: 'Gram Kapoorpur Post Hathin' },
  { admNo: '770', name: 'AVANI', class: '4th', section: 'A', father: 'Mr. Bhavan Pratap', mother: 'Mrs. Sheetal Devi', phone: '8506970216', address: 'Gram Hathin Post Hathin' },
  { admNo: '771', name: 'PARI', class: '4th', section: 'A', father: 'Mr. Narendra', mother: 'Mrs. Babli', phone: '6355530838', address: 'Gram Antpur Post Hathin' },
  { admNo: '772', name: 'NAINVI', class: '4th', section: 'A', father: 'Mr. Shivpal', mother: 'Mrs. Pushpa', phone: '7388668310', address: 'Gram Madiyan Post Hathin' },
  { admNo: '773', name: 'VAIBHAV SHUKLA', class: '4th', section: 'A', father: 'Mr. Krishan Murari Shukla', mother: 'Mrs. Anamika', phone: '7275438774', address: 'Gram Vinayakpur Post Hathin' },
  { admNo: '774', name: 'ABHINAV SHKAYA', class: '4th', section: 'A', father: 'Mr. Prabhakar', mother: 'Mrs. Sobhna', phone: '9625961953', address: 'Gram Atiya Post Hathin' },
  { admNo: '775', name: 'PRASENJEET', class: '4th', section: 'A', father: 'Mr. Sandeep', mother: 'Mrs. Manjali', phone: '9198563229', address: 'Gram Atiya Post Hathin' },
  { admNo: '776', name: 'NAMAN', class: '4th', section: 'A', father: 'Mr. Jayveer', mother: 'Mrs. Soni', phone: '9409396174', address: 'Gram Tilokapur Post Hathin' },
  { admNo: '777', name: 'HARSH KUMAR', class: '4th', section: 'A', father: 'Mr. Mukesh Chandra', mother: 'Mrs. Soni', phone: '7753914340', address: 'Gram Tilokapur Post Hathin' },
  { admNo: '778', name: 'NISAR KHAN', class: '4th', section: 'A', father: 'Mr. Nayab Khan', mother: 'Mrs. Sahnaj', phone: '9235408715', address: 'Gram Kapoorpur Post Hathin' },
  { admNo: '779', name: 'HARSH', class: '4th', section: 'A', father: 'Mr. Uday Kumar', mother: 'Mrs. Premlata', phone: '7459847533', address: 'Gram Tilokapur Post Hathin' },
  { admNo: '780', name: 'SHIV', class: '4th', section: 'A', father: 'Mr. Kamlesh', mother: 'Mrs. Sangeeta', phone: '8726964210', address: 'Gram Antpur Post Hathin' },
  { admNo: '781', name: 'UTKARSH PATHAK', class: '4th', section: 'A', father: 'Mr. Vipin Pathak', mother: 'Mrs. Doli Pathak', phone: '9305962330', address: 'Gram Hathin Post Hathin' },
  { admNo: '782', name: 'ASHISH YADAV', class: '4th', section: 'A', father: 'Mr. Narendra Singh', mother: 'Mrs. Guddi Devi', phone: '9793812588', address: 'Gram Natha Nagla Post Hathin Chhibramau Kannauj' },
  { admNo: '783', name: 'SHAURAYA PATHAK', class: '4th', section: 'A', father: 'Mr. Manoj Pathak', mother: 'Mrs. Ruchi Pathak', phone: '8858608631', address: 'Vill Hathin Post Hathin Chhibramau Kannauj' },
  { admNo: '784', name: 'YASH YADAV', class: '4th', section: 'A', father: 'Mr. Kashmir Yadav', mother: 'Mrs. Sangeeta', phone: '8929220172', address: 'Gram Natha Nagla Post Hathin' },
  { admNo: '785', name: 'ARYAN PANDEY', class: '4th', section: 'A', father: 'Mr. Ashok Pandey', mother: 'Mrs. Renu Pandey', phone: '7840854399', address: 'Gram Hathin Post Hathin' },
  { admNo: '786', name: 'ARADHYA SAVITA', class: '3rd', section: 'A', father: 'Mr. Pradeep Kumar', mother: 'Mrs. Sudha Devi', phone: '9354936615', address: 'Gram Hathin Post Hathin' },
  { admNo: '787', name: 'AKSA', class: '3rd', section: 'A', father: 'Mr. Mujeem Khan', mother: 'Mrs. Dilsana', phone: '9336428554', address: 'Gram Kapoorpur Post Hathin' },
  { admNo: '788', name: 'ANISHA', class: '3rd', section: 'A', father: 'Mr. Fool Singh', mother: 'Mrs. Pooja Devi', phone: '8887968902', address: 'Gram Madarpur Post Hathin' },
  { admNo: '789', name: 'RADHIKA', class: '3rd', section: 'A', father: 'Mr. Sarman', mother: 'Mrs. Sudha Devi', phone: '9794012570', address: 'Gram Atiya Post Hathin' },
  { admNo: '790', name: 'ALKA', class: '3rd', section: 'A', father: 'Mr. Atul Singh Chauhan', mother: 'Mrs. Pushplata Devi', phone: '9198662717', address: 'Gram Hathin Post Hathin' },
  { admNo: '791', name: 'DAMINI', class: '3rd', section: 'A', father: 'Mr. Shailendra Kumar', mother: 'Mrs. Alpana Devi', phone: '9198015164', address: 'Gram Vinayakpur Post Hathin' },
  { admNo: '792', name: 'SIDHRA', class: '3rd', section: 'A', father: 'Mr. Saju', mother: 'Mrs. Salma', phone: '7905224413', address: 'Gram Kapoorpur Post Hathin' },
  { admNo: '793', name: 'AYUSHI', class: '3rd', section: 'A', father: 'Mr. Bantu', mother: 'Mrs. Tanu', phone: '9559055375', address: 'Gram Hathin Post Hathin' },
  { admNo: '794', name: 'HIMANSHU', class: '3rd', section: 'A', father: 'Mr. Pratap', mother: 'Mrs. Manju', phone: '8756254237', address: 'Gram Hathin Post Hathin' },
  { admNo: '795', name: 'ARSAN', class: '3rd', section: 'A', father: 'Mr. Hasim', mother: 'Mrs. Sahrunnisha', phone: '9795014086', address: 'Gram Kapoorpur Post Hathin' },
  { admNo: '796', name: 'AAHAD', class: '3rd', section: 'A', father: 'Mr. Hasrat', mother: 'Mrs. Kushlama', phone: '6388613702', address: 'Gram Kapoorpur Post Hathin' },
  { admNo: '797', name: 'VEER', class: '3rd', section: 'A', father: 'Mr. Neeraj', mother: 'Mrs. Meena', phone: '8726491526', address: 'Gram Hathin Post Hathin' },
  { admNo: '798', name: 'FARHAN', class: '3rd', section: 'A', father: 'Mr. Chhote Miyan', mother: 'Mrs. Firdosh', phone: '9930457966', address: 'Gram Kapoorpur Post Hathin' },
  { admNo: '799', name: 'KAISH', class: '3rd', section: 'A', father: 'Mr. Slauddin', mother: 'Mrs. Rubi', phone: '7985033706', address: 'Gram Kapoorpur Post Hathin' },
  { admNo: '800', name: 'PRANCHAL', class: '3rd', section: 'A', father: 'Mr. Kaushlendra', mother: 'Mrs. Seema', phone: '9654186069', address: 'Gram Tilokapur Post Hathin' },
  { admNo: '801', name: 'SAURABH', class: '3rd', section: 'A', father: 'Mr. Shyamu', mother: 'Mrs. Kamana', phone: '7733011620', address: 'Gram Bikupur Post Bahalvalpur' },
  { admNo: '802', name: 'ARYAN', class: '3rd', section: 'A', father: 'Mr. Anil', mother: 'Mrs. Tara', phone: '9695772578', address: 'Gram Antpur Post Hathin' },
  { admNo: '803', name: 'KARTIK', class: '3rd', section: 'A', father: 'Mr. Krishan Kant Shukla', mother: 'Mrs. Snehlata Devi', phone: '7275438774', address: 'Gram Vinayakpur Post Hathin' },
  { admNo: '804', name: 'AMAN', class: '3rd', section: 'A', father: 'Mr. Indrapal', mother: 'Mrs. Asima Pal', phone: '8460707342', address: 'Gram Tilokapur Post Hathin' },
  { admNo: '805', name: 'ARANV', class: '4th', section: 'A', father: 'Mr. Indrapal', mother: 'Mrs. Asima Pal', phone: '8460707342', address: 'Gram Tilokapur Post Hathin' },
  { admNo: '806', name: 'RAJ', class: '2nd', section: 'A', father: 'Mr. Dharmendra', mother: 'Mrs. Darahani Pal', phone: '9005679943', address: 'Gram Tilokapur Post Hathin' },
  { admNo: '807', name: 'ANSHIKA', class: '11th', section: 'A', father: 'Mr. Jayveer Singh', mother: 'Mrs. Rubi Devi', phone: '7056869668', address: 'Gram Atiya Post Hathin' },
  { admNo: '808', name: 'PALAK DUBEY', class: '11th', section: 'A', father: 'Mr. Nanku Dubey', mother: 'Mrs. Ruchi Devi', phone: '9696411473', address: 'Gram Hathin Post Hathin' },
  { admNo: '809', name: 'KISHAN GUPTA', class: '9th', section: 'A', father: 'Mr. Avadhesh Gupta', mother: 'Mrs. Poonam Devi', phone: '6392177390', address: 'Gram Hathin Post Hathin' },
  { admNo: '810', name: 'AKRATI', class: '2nd', section: 'A', father: 'Mr. Ankit Kumar', mother: 'Mrs. Anshu', phone: '9956100644', address: 'Gram Antpur Post Hathin' },
  { admNo: '811', name: 'SHIVNYA', class: '2nd', section: 'A', father: 'Mr. Sudheer Kumar', mother: 'Mrs. Babli', phone: '8922818596', address: 'Gram Atiya Post Hathin' },
  { admNo: '812', name: 'SADHANA', class: '2nd', section: 'A', father: 'Mr. Vinod Kumar', mother: 'Mrs. Preeti', phone: '7524097843', address: 'Gram Tilokapur Post Hathin' },
  { admNo: '813', name: 'KUNAL', class: '2nd', section: 'A', father: 'Mr. Shyam Singh', mother: 'Mrs. Sheetla', phone: '9198561998', address: 'Gram Tilokapur Post Hathin' },
  { admNo: '814', name: 'ANAS', class: '2nd', section: 'A', father: 'Mr. Monish', mother: 'Mrs. Rijwana', phone: '7834997510', address: 'Gram Hathin Post Hathin' },
  { admNo: '815', name: 'SHIKHAR', class: '2nd', section: 'A', father: 'Mr. Sumeer', mother: 'Mrs. Rajni', phone: '8127309671', address: 'Gram Natha Nagla Post Hathin' },
  { admNo: '816', name: 'ANUBHAV', class: '2nd', section: 'A', father: 'Mr. Kuldeep Singh', mother: 'Mrs. Laxmi Devi', phone: '9070601992', address: 'Gram Natha Nagla Post Hathin' },
  { admNo: '817', name: 'KARAN', class: '2nd', section: 'A', father: 'Mr. Vinod', mother: 'Mrs. Upasana', phone: '9956687688', address: 'Gram Hathin Post Hathin' },
  { admNo: '818', name: 'SOMYA', class: '2nd', section: 'A', father: 'Mr. Nandkishor', mother: 'Mrs. Vimlesh', phone: '9616525823', address: 'Gram Antpur Post Hathin' },
  { admNo: '819', name: 'ANUSHTHA', class: '1st', section: 'A', father: 'Mr. Ankit Kumar', mother: 'Mrs. Anshu', phone: '9956100644', address: 'Gram Hathin Post Hathin' },
  { admNo: '820', name: 'ANANYA', class: '1st', section: 'A', father: 'Mr. Girendra Singh', mother: 'Mrs. Doli', phone: '9559055375', address: 'Gram Hathin Post Hathin' },
  { admNo: '821', name: 'REET', class: '11th', section: 'A', father: 'Mr. Sudheer', mother: 'Mrs. Kanchan', phone: '7390078774', address: 'Gram Bikupur Post Bahalvalpur' },
  { admNo: '822', name: 'SOMYA', class: '11th', section: 'A', father: 'Mr. Bade Dubey', mother: 'Mrs. Soni Dubey', phone: '7905307113', address: 'Gram Hathin Post Hathin' },
  { admNo: '823', name: 'PRAVAL CHAUHAN', class: '11th', section: 'A', father: 'Mr. Raguveer Chauhan', mother: 'Mrs. Pooja Devi', phone: '8400183354', address: 'Gram Hathin Post Hathin' },
  { admNo: '824', name: 'DEVANSH', class: '2nd', section: 'A', father: 'Mr. Sonu', mother: 'Mrs. Soni', phone: '7524811763', address: 'Gram Madarpur Post Hathin' },
  { admNo: '825', name: 'PALLAVI', class: '1st', section: 'A', father: 'Mr. Sonu', mother: 'Mrs. Soni', phone: '7524811763', address: 'Gram Madarpur Post Hathin' },
];

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    console.error('SEED FAILED: DATABASE_URL env var is required.');
    console.error('Example: DATABASE_URL=postgres://postgres@localhost:5433/edumid node scripts/seed-demo-students.js');
    process.exit(1);
  }

  const c = new Client({ connectionString: url });
  await c.connect();
  try {
    // ── 1. Ensure a main vendor exists for DEMO100 ──
    let vendorRes = await c.query("SELECT id FROM vendors WHERE kind = 'main_vendor' AND is_default = TRUE LIMIT 1");
    let vendorId;
    if (vendorRes.rows[0]) {
      vendorId = vendorRes.rows[0].id;
      console.log(`Vendor: ${vendorId} (existing main_vendor)`);
    } else {
      const ins = await c.query(
        `INSERT INTO vendors (vendor_code, name, kind, is_default, status)
         VALUES ('DEMO100V', 'Munni Devi Adarsh Public School Vendor', 'main_vendor', TRUE, 'active')
         RETURNING id`
      );
      vendorId = ins.rows[0].id;
      console.log(`Vendor: ${vendorId} (created main_vendor)`);
    }

    // ── 2. Ensure DEMO100 client exists ──
    let clientRes = await c.query("SELECT id FROM clients WHERE UPPER(school_code) = $1 AND deleted_at IS NULL", [SCHOOL_CODE]);
    let clientId;
    if (clientRes.rows[0]) {
      clientId = clientRes.rows[0].id;
      console.log(`Client: ${clientId} (${SCHOOL_CODE}, existing)`);
    } else {
      const ins = await c.query(
        `INSERT INTO clients (school_code, name, owner_vendor_id, servicing_vendor_id, status)
         VALUES ($1, $2, $3, $3, 'active')
         RETURNING id`,
        [SCHOOL_CODE, 'Munni Devi Adarsh Public School', vendorId]
      );
      clientId = ins.rows[0].id;
      console.log(`Client: ${clientId} (${SCHOOL_CODE}, created)`);
    }

    // ── 3. Find student role ──
    const roleRes = await c.query("SELECT id FROM roles WHERE key = $1", [ROLE_KEY]);
    if (!roleRes.rows[0]) {
      console.error(`SEED FAILED: Role '${ROLE_KEY}' not found`);
      process.exit(1);
    }
    const roleId = roleRes.rows[0].id;
    console.log(`Role: ${roleId} (${ROLE_KEY})`);

    // ── 4. Create student users ──
    let created = 0, skipped = 0;
    const usedPhones = new Set();

    for (const s of STUDENTS) {
      const email = `student${s.admNo}@demo.edumid`;
      const hash = await argon2.hash(PASSWORD, { type: argon2.argon2id, memoryCost: 65536, timeCost: 3, parallelism: 4 });

      const phoneAlreadyUsed = usedPhones.has(s.phone);
      if (!phoneAlreadyUsed) usedPhones.add(s.phone);

      const ins = await c.query(
        `INSERT INTO users (email, ${phoneAlreadyUsed ? '' : 'phone, '}password_hash, full_name, status, email_verified, phone_verified, client_id, is_super_admin)
         VALUES ($1${phoneAlreadyUsed ? '' : ', $2'}, $${phoneAlreadyUsed ? 2 : 3}, $${phoneAlreadyUsed ? 3 : 4}, 'active', TRUE, TRUE, $${phoneAlreadyUsed ? 4 : 5}, FALSE)
         ON CONFLICT (email) DO NOTHING
         RETURNING id`,
        phoneAlreadyUsed ? [email, hash, s.name, clientId] : [email, s.phone, hash, s.name, clientId]
      );

      if (ins.rows[0]) {
        const userId = ins.rows[0].id;
        await c.query(
          'INSERT INTO user_roles (user_id, role_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
          [userId, roleId]
        );
        created++;
        console.log(`  Created: ${email} (${s.name})`);
      } else {
        skipped++;
        console.log(`  Skipped (exists): ${email} (${s.name})`);
      }
    }

    console.log(`\nDone: ${created} created, ${skipped} skipped, ${STUDENTS.length} total`);
  } finally {
    await c.end();
  }
}

main().catch((e) => {
  console.error('SEED FAILED:', e.message);
  process.exit(1);
});