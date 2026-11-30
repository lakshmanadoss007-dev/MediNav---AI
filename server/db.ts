import { DatabaseSync } from 'node:sqlite';
import bcrypt from 'bcryptjs';
import path from 'path';
import os from 'os';

const dbPath = process.env.VERCEL
  ? path.join(os.tmpdir(), 'mednav_serverless.db')
  : path.resolve(process.cwd(), 'mednav.db');
const db = new DatabaseSync(dbPath);

db.exec('PRAGMA journal_mode = WAL');
db.exec('PRAGMA foreign_keys = ON');

export function initDatabase() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT UNIQUE NOT NULL,
      phone TEXT,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('patient', 'doctor', 'admin')),
      full_name TEXT NOT NULL,
      preferred_language TEXT NOT NULL DEFAULT 'en' CHECK(preferred_language IN ('en', 'ta', 'hi')),
      avatar_url TEXT,
      is_active INTEGER NOT NULL DEFAULT 1,
      reset_token TEXT,
      reset_expires TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS pregnancy_records (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      lmp_date TEXT,
      edd_date TEXT,
      ultrasound_week INTEGER,
      ultrasound_date TEXT,
      notes TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS patient_profiles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      age INTEGER,
      gender TEXT,
      village TEXT,
      district TEXT,
      location_coordinates TEXT,
      blood_group TEXT,
      medical_history TEXT,
      emergency_contact TEXT,
      consent_accepted INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS doctor_specializations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name_en TEXT NOT NULL,
      name_ta TEXT NOT NULL DEFAULT '',
      name_hi TEXT NOT NULL,
      department_code TEXT UNIQUE NOT NULL,
      description_en TEXT NOT NULL,
      description_ta TEXT NOT NULL DEFAULT '',
      description_hi TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS hospitals (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name_en TEXT NOT NULL,
      name_ta TEXT NOT NULL DEFAULT '',
      name_hi TEXT NOT NULL,
      type TEXT NOT NULL,
      address TEXT NOT NULL,
      district TEXT NOT NULL,
      phone TEXT NOT NULL,
      latitude REAL NOT NULL,
      longitude REAL NOT NULL,
      emergency_24x7 INTEGER NOT NULL DEFAULT 0,
      distance_km REAL NOT NULL DEFAULT 5.0,
      google_rating REAL NOT NULL DEFAULT 4.8,
      google_reviews_count INTEGER NOT NULL DEFAULT 128,
      website TEXT DEFAULT 'https://health.tn.gov.in',
      opening_hours TEXT DEFAULT '08:00 AM - 08:00 PM (24x7 Emergency)'
    );

    CREATE TABLE IF NOT EXISTS doctor_profiles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      avatar_url TEXT,
      qualification TEXT NOT NULL,
      registration_number TEXT NOT NULL,
      specialization_id INTEGER REFERENCES doctor_specializations(id),
      experience_years INTEGER NOT NULL DEFAULT 5,
      hospital_id INTEGER REFERENCES hospitals(id),
      location TEXT NOT NULL,
      contact_number TEXT NOT NULL,
      consultation_fee INTEGER NOT NULL DEFAULT 200,
      free_consultations_count INTEGER NOT NULL DEFAULT 0,
      community_services_note TEXT,
      is_verified INTEGER NOT NULL DEFAULT 0,
      is_demo INTEGER NOT NULL DEFAULT 1,
      verified_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS doctor_availability (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      doctor_id INTEGER NOT NULL REFERENCES doctor_profiles(id) ON DELETE CASCADE,
      day_of_week TEXT NOT NULL,
      start_time TEXT NOT NULL,
      end_time TEXT NOT NULL,
      is_available INTEGER NOT NULL DEFAULT 1,
      teleconsult_enabled INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS body_parts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      category TEXT NOT NULL CHECK(category IN ('LEGS', 'HANDS', 'BODY', 'HEAD')),
      code TEXT UNIQUE NOT NULL,
      name_en TEXT NOT NULL,
      name_ta TEXT NOT NULL DEFAULT '',
      name_hi TEXT NOT NULL,
      default_specialization_id INTEGER REFERENCES doctor_specializations(id)
    );

    CREATE TABLE IF NOT EXISTS symptoms (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      body_part_id INTEGER NOT NULL REFERENCES body_parts(id) ON DELETE CASCADE,
      name_en TEXT NOT NULL,
      name_ta TEXT NOT NULL DEFAULT '',
      name_hi TEXT NOT NULL,
      is_red_flag INTEGER NOT NULL DEFAULT 0,
      recommended_specialization_id INTEGER REFERENCES doctor_specializations(id),
      follow_up_question_en TEXT NOT NULL,
      follow_up_question_ta TEXT NOT NULL DEFAULT '',
      follow_up_question_hi TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS patient_reports (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      patient_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      body_part_id INTEGER REFERENCES body_parts(id),
      body_category TEXT NOT NULL DEFAULT 'BODY',
      affected_subarea TEXT,
      symptom_summary TEXT NOT NULL,
      severity_score INTEGER NOT NULL DEFAULT 5,
      duration_text TEXT,
      injury_occurred INTEGER NOT NULL DEFAULT 0,
      medical_history_notes TEXT,
      patient_location TEXT,
      image_data_url TEXT,
      image_consent INTEGER NOT NULL DEFAULT 0,
      ai_visible_findings TEXT,
      language TEXT NOT NULL DEFAULT 'en',
      emergency_flagged INTEGER NOT NULL DEFAULT 0,
      recommended_specialization TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS doctor_recommendations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      report_id INTEGER NOT NULL REFERENCES patient_reports(id) ON DELETE CASCADE,
      doctor_id INTEGER REFERENCES doctor_profiles(id),
      specialization_name TEXT NOT NULL,
      urgency_level TEXT NOT NULL CHECK(urgency_level IN ('emergency', 'urgent', 'routine')),
      reasoning_en TEXT NOT NULL,
      reasoning_ta TEXT NOT NULL DEFAULT '',
      reasoning_hi TEXT NOT NULL,
      is_demo_doctor INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS consultations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      patient_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      doctor_id INTEGER NOT NULL REFERENCES doctor_profiles(id) ON DELETE CASCADE,
      report_id INTEGER REFERENCES patient_reports(id),
      status TEXT NOT NULL DEFAULT 'scheduled' CHECK(status IN ('scheduled', 'accepted', 'completed', 'follow_up', 'rejected', 'cancelled')),
      consultation_type TEXT NOT NULL DEFAULT 'teleconsult',
      consultation_fee INTEGER NOT NULL DEFAULT 150,
      is_free INTEGER NOT NULL DEFAULT 0,
      notes TEXT,
      follow_up_date TEXT,
      scheduled_at TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS community_camps (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      doctor_id INTEGER NOT NULL REFERENCES doctor_profiles(id) ON DELETE CASCADE,
      title_en TEXT NOT NULL,
      title_ta TEXT NOT NULL DEFAULT '',
      title_hi TEXT NOT NULL,
      description TEXT NOT NULL,
      service_date TEXT NOT NULL,
      service_time TEXT NOT NULL DEFAULT '09:30 AM - 02:00 PM',
      location TEXT NOT NULL,
      available_services TEXT NOT NULL,
      contact_details TEXT NOT NULL,
      registration_limit INTEGER NOT NULL DEFAULT 100,
      camp_image TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS camp_registrations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      camp_id INTEGER NOT NULL REFERENCES community_camps(id) ON DELETE CASCADE,
      patient_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(camp_id, patient_id)
    );

    CREATE TABLE IF NOT EXISTS voice_calls (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      patient_id INTEGER REFERENCES users(id),
      caller_phone TEXT NOT NULL,
      language TEXT NOT NULL DEFAULT 'en',
      body_category TEXT,
      selected_body_part TEXT,
      dtmf_path TEXT,
      emergency_triggered INTEGER NOT NULL DEFAULT 0,
      consent_recording INTEGER NOT NULL DEFAULT 0,
      recommended_specialist TEXT,
      recommended_doctor_id INTEGER REFERENCES doctor_profiles(id),
      duration_seconds INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'completed',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS call_transcripts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      call_id INTEGER NOT NULL REFERENCES voice_calls(id) ON DELETE CASCADE,
      speaker TEXT NOT NULL CHECK(speaker IN ('ivr', 'caller', 'ai')),
      message_text TEXT NOT NULL,
      dtmf_digit TEXT,
      timestamp_sec INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS patient_reviews (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      doctor_id INTEGER NOT NULL REFERENCES doctor_profiles(id) ON DELETE CASCADE,
      patient_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      consultation_id INTEGER REFERENCES consultations(id),
      rating INTEGER NOT NULL CHECK(rating BETWEEN 1 AND 5),
      comment TEXT NOT NULL,
      is_verified_visit INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS emergency_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER REFERENCES users(id),
      source TEXT NOT NULL,
      trigger_symptoms TEXT NOT NULL,
      guidance_given TEXT NOT NULL,
      action_taken TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  const userCount = (db.prepare('SELECT COUNT(*) as count FROM users').get() as { count: number }).count;
  if (userCount === 0) {
    seedDatabase();
  }
}

function seedDatabase() {
  const hash = bcrypt.hashSync('MedNav@2026', 10);

  // 1. Specializations with English, Tamil, and Hindi
  const insertSpec = db.prepare(`
    INSERT INTO doctor_specializations (name_en, name_ta, name_hi, department_code, description_en, description_ta, description_hi)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  const specs = [
    ['General Physician', 'பொது மருத்துவர்', 'सामान्य चिकित्सक', 'GEN', 'Primary care, fevers, seasonal infections, and preliminary triage.', 'காய்ச்சல், ஆரம்ப நலம் மற்றும் மருத்துவ வழிகாட்டல்.', 'बुखार, संक्रमण और प्राथमिक स्वास्थ्य देखभाल।'],
    ['Orthopedic Specialist', 'எலும்பு மூட்டு நிபுணர்', 'हड्डी और जोड़ विशेषज्ञ', 'ORTHO', 'Joint pain, fractures, arthritis, back, knee, and limb mobility.', 'மூட்டு வலி, எலும்பு முறிவு, மூட்டுத் தேய்மானம்.', 'जोड़ों का दर्द, फ्रैक्चर, गठिया और रीढ़ की समस्या।'],
    ['Cardiologist', 'இதய நோய் நிபுணர்', 'हृदय रोग विशेषज्ञ', 'CARDIO', 'Heart care, high blood pressure, palpitations, and chest checkup.', 'இதய நலம், இரத்த அழுத்தம் மற்றும் நெஞ்சு வலி.', 'दिल की बीमारी, उच्च रक्तचाप और सीने में दर्द।'],
    ['ENT Specialist', 'காது மூக்கு தொண்டை நிபுணர்', 'कान, नाक और गला विशेषज्ञ', 'ENT', 'Ear infection, hearing, sinus, throat inflammation, and tonsils.', 'காது வலி, தொண்டை கரகரப்பு, சைனஸ் பிரச்சனை.', 'कान दर्द, साइनस, गले में संक्रमण और आवाज की समस्या।'],
    ['Ophthalmologist', 'கண் மருத்துவ நிபுணர்', 'नेत्र रोग विशेषज्ञ', 'EYE', 'Vision blurriness, redness, cataract evaluation, and eye strain.', 'கண் பார்வை மங்கல், கண் சிவத்தல், கண்புரை பரிசோதனை.', 'दृष्टि दोष, आंख का लाल होना और मोतियाबिंद की जांच।'],
    ['Neurologist', 'நரம்பியல் நிபுணர்', 'न्यूरोलॉजिस्ट (तंत्रिका विशेषज्ञ)', 'NEURO', 'Severe migraines, nerve numbness, dizziness, and tremors.', 'கடுமையான தலைவலி, தலைசுற்றல், நரம்பு தளர்ச்சி.', 'गंभीर सिरदर्द, चक्कर, नसों में सुन्नपन और मिर्गी।'],
    ['Gastroenterologist', 'செரிமான மற்றும் வயிறு நிபுணர்', 'पेट और पाचन रोग विशेषज्ञ', 'GASTRO', 'Stomach pain, acidity, GERD, liver care, and digestive distress.', 'வயிற்று வலி, அமிலத்தன்மை, செரிமானக் கோளாறு.', 'पेट दर्द, एसिडिटी, कब्ज और लिवर की समस्या।'],
    ['Dermatologist', 'தோல் நோய் நிபுணர்', 'त्वचा रोग विशेषज्ञ', 'DERM', 'Skin rashes, itching, eczema, allergies, and superficial wounds.', 'தோல் அரிப்பு, தடிப்பு, ஒவ்வாமை மற்றும் புண்கள்.', 'त्वचा पर चकत्ते, खुजली, एलर्जी और घाव।'],
    ['Dentist', 'பல் மருத்துவர்', 'दंत चिकित्सक', 'DENTAL', 'Toothache, bleeding gums, tooth extraction, and oral health.', 'பல் வலி, ஈறு வீக்கம், வாய் சுகாதாரம்.', 'दांत का दर्द, मसूड़ों में सूजन और मौखिक स्वच्छता।'],
    ['Pulmonologist', 'நுரையீரல் & சுவாச நிபுணர்', 'फेफड़ा और श्वसन रोग विशेषज्ञ', 'PULMO', 'Chronic cough, asthma, shortness of breath, and wheezing.', 'தொடர் இருமல், ஆஸ்துமா, மூச்சுத் திணறல்.', 'अस्थमा, पुरानी खांसी और सांस लेने में कठिनाई।']
  ];

  const specIds: Record<string, number> = {};
  for (const s of specs) {
    const res = insertSpec.run(...s);
    specIds[s[3]] = Number(res.lastInsertRowid);
  }

  // 2. Rural Health Centers and District Hospitals
  const insertHospital = db.prepare(`
    INSERT INTO hospitals (name_en, name_ta, name_hi, type, address, district, phone, latitude, longitude, emergency_24x7, distance_km, google_rating, google_reviews_count, website, opening_hours)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const hosp1 = Number(insertHospital.run(
    'Melur Primary Health Center (PHC)',
    'மேலூர் ஆரம்ப சுகாதார நிலையம்',
    'मेलूर प्राथमिक स्वास्थ्य केंद्र',
    'Primary Health Center',
    'Main Panchayat Road, Melur Block',
    'Madurai',
    '+91-452-2415108',
    10.0312, 78.3385, 1, 2.4, 4.8, 230,
    'https://health.tn.gov.in',
    '24 Hours Open (Emergency Active)'
  ).lastInsertRowid);

  const hosp2 = Number(insertHospital.run(
    'Madurai Government District Hospital',
    'மதுரை அரசு மாவட்ட பொது மருத்துவமனை',
    'मदुरै सरकारी जिला अस्पताल',
    'District Hospital',
    'Panagal Road, Goripalayam',
    'Madurai',
    '+91-452-2532535',
    9.9278, 78.1331, 1, 14.8, 4.9, 1420,
    'https://maduraigh.gov.in',
    '24 Hours Open (Level 1 Trauma)'
  ).lastInsertRowid);

  const hosp3 = Number(insertHospital.run(
    'Thirumangalam Rural Health Center',
    'திருமங்கலம் கிராமப்புற சுகாதார மையம்',
    'तिरुमंगलम ग्रामीण स्वास्थ्य केंद्र',
    'Rural Clinic',
    'NH-44 Bypass Road, Thirumangalam',
    'Madurai',
    '+91-4549-280412',
    9.8235, 77.9866, 0, 8.2, 4.7, 85,
    'https://health.tn.gov.in',
    '08:00 AM - 07:00 PM'
  ).lastInsertRowid);

  const hosp4 = Number(insertHospital.run(
    'Dindigul Emergency Trauma & Care Center',
    'திண்டுக்கல் அவசர சிகிச்சை மையம்',
    'डिंडीगुल आपातकालीन ट्रॉमा सेंटर',
    'Emergency Center',
    'Trichy Main Road, Dindigul',
    'Dindigul',
    '+91-451-2431108',
    10.3673, 77.9803, 1, 19.5, 4.8, 510,
    'https://dindigul.nic.in',
    '24 Hours Open (ICU Ready)'
  ).lastInsertRowid);

  insertHospital.run(
    'Usilampatti Community Health Sub-Center',
    'உசிலம்பட்டி சமூக சுகாதார துணை மையம்',
    'उसीलमपट्टी सामुदायिक स्वास्थ्य उप-केंद्र',
    'Sub-Center',
    'Peraiyur Road, Usilampatti',
    'Madurai',
    '+91-4552-252300',
    9.9652, 77.7885, 0, 5.1, 4.6, 42,
    'https://health.tn.gov.in',
    '09:00 AM - 05:00 PM'
  );

  // 3. User Accounts (Patient and Doctor only)
  const insertUser = db.prepare(`
    INSERT INTO users (email, phone, password_hash, role, full_name, preferred_language, avatar_url, is_active)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const pat1Id = Number(insertUser.run(
    'patient@mednav.in',
    '+91-98421-11001',
    hash,
    'patient',
    'Rahul Sharma',
    'en',
    'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=300&q=80',
    1
  ).lastInsertRowid);

  const doc1Id = Number(insertUser.run(
    'doctor@mednav.in',
    '+91-94431-22001',
    hash,
    'doctor',
    'Dr. Rajesh Kumar',
    'en',
    '/src/assets/images/doctor_avatar_cardio_1795014756553.jpg',
    1
  ).lastInsertRowid);

  const doc2Id = Number(insertUser.run(
    'dr.anita@mednav.in',
    '+91-94431-22002',
    hash,
    'doctor',
    'Dr. Anita Desai',
    'ta',
    '/src/assets/images/doctor_avatar_ortho_1795014756593.jpg',
    1
  ).lastInsertRowid);

  const doc3Id = Number(insertUser.run(
    'dr.vikram@mednav.in',
    '+91-94431-22003',
    hash,
    'doctor',
    'Dr. Vikram Joshi',
    'hi',
    '/src/assets/images/doctor_avatar_ent_1795014757455.jpg',
    1
  ).lastInsertRowid);

  const doc4Id = Number(insertUser.run(
    'dr.neha@mednav.in',
    '+91-94431-22004',
    hash,
    'doctor',
    'Dr. Neha Gupta',
    'en',
    '/src/assets/images/doctor_avatar_neuro_1795014758112.jpg',
    1
  ).lastInsertRowid);

  // Admin Account
  insertUser.run(
    'admin@mednav.in',
    '+91-98400-00108',
    hash,
    'admin',
    'MedNav Administrator',
    'en',
    'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?auto=format&fit=crop&w=300&q=80',
    1
  );

  // 4. Patient Profiles
  const insertPatProfile = db.prepare(`
    INSERT INTO patient_profiles (user_id, age, gender, village, district, location_coordinates, blood_group, medical_history, emergency_contact, consent_accepted)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
  `);
  insertPatProfile.run(pat1Id, 42, 'Male', 'Melur North', 'Madurai', '10.025, 78.330', 'B+', 'Mild blood pressure, seasonal allergy', '+91-98421-99001');

  // 5. Doctor Profiles
  const insertDocProfile = db.prepare(`
    INSERT INTO doctor_profiles (
      user_id, avatar_url, qualification, registration_number, specialization_id,
      experience_years, hospital_id, location, contact_number, consultation_fee,
      free_consultations_count, community_services_note, is_verified, is_demo, verified_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 1, '2026-01-10')
  `);

  const dProf1 = Number(insertDocProfile.run(doc1Id, '/src/assets/images/doctor_avatar_cardio_1795014756553.jpg', 'MBBS, MD, DM (Cardiology)', 'MCI-CARDIO-48210', specIds.CARDIO, 14, hosp2, 'Goripalayam, Madurai', '+91-94431-22001', 250, 142, 'Conducts free rural cardiac checkups in village health sub-centers.').lastInsertRowid);
  const dProf2 = Number(insertDocProfile.run(doc2Id, '/src/assets/images/doctor_avatar_ortho_1795014756593.jpg', 'MBBS, MS (Orthopedics)', 'MCI-ORTHO-51904', specIds.ORTHO, 11, hosp1, 'Melur Block Rural PHC', '+91-94431-22002', 150, 218, 'Weekly free mobility screening camp for agricultural farmers.').lastInsertRowid);
  const dProf3 = Number(insertDocProfile.run(doc3Id, '/src/assets/images/doctor_avatar_ent_1795014757455.jpg', 'MBBS, DLO (ENT Care)', 'MCI-ENT-60312', specIds.ENT, 9, hosp3, 'Thirumangalam Rural Center', '+91-94431-22003', 100, 190, 'Free village school ear and throat screening drive.').lastInsertRowid);
  const dProf4 = Number(insertDocProfile.run(doc4Id, '/src/assets/images/doctor_avatar_neuro_1795014758112.jpg', 'MBBS, MD (Neurology)', 'MCI-NEURO-57128', specIds.NEURO, 10, hosp4, 'Dindigul Care Center', '+91-94431-22004', 200, 96, 'Community headache and nerve wellness sessions.').lastInsertRowid);

  // 6. Doctor Availability
  const insertAvail = db.prepare(`
    INSERT INTO doctor_availability (doctor_id, day_of_week, start_time, end_time, is_available, teleconsult_enabled)
    VALUES (?, ?, ?, ?, 1, 1)
  `);
  for (const dpId of [dProf1, dProf2, dProf3, dProf4]) {
    insertAvail.run(dpId, 'Mon - Fri', '09:00 AM', '05:00 PM');
    insertAvail.run(dpId, 'Saturday', '09:00 AM', '01:30 PM');
  }

  // 7. Body Parts Categories (The 4 core categories: Leg, Hand / Arm, Body, Head)
  const insertPart = db.prepare(`
    INSERT INTO body_parts (category, code, name_en, name_ta, name_hi, default_specialization_id)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  const partsList: Array<[string, string, string, string, string, number]> = [
    ['LEGS', 'knee', 'Knee', 'முழங்கால்', 'घुटना (Knee)', specIds.ORTHO],
    ['LEGS', 'ankle', 'Ankle', 'கணுக்கால்', 'टखना (Ankle)', specIds.ORTHO],
    ['LEGS', 'foot', 'Foot', 'பாதம்', 'पैर का पंजा (Foot)', specIds.ORTHO],
    ['LEGS', 'thigh', 'Thigh', 'தொடை', 'जांघ (Thigh)', specIds.ORTHO],
    ['LEGS', 'lower_leg', 'Lower Leg / Calf', 'கெண்டைக்கால்', 'पिंडली (Lower leg)', specIds.ORTHO],

    ['HANDS', 'shoulder', 'Shoulder', 'தோள்பட்டை', 'कंधा (Shoulder)', specIds.ORTHO],
    ['HANDS', 'elbow', 'Elbow', 'முழங்கை', 'कोहनी (Elbow)', specIds.ORTHO],
    ['HANDS', 'wrist', 'Wrist', 'மணிக்கட்டு', 'कलाई (Wrist)', specIds.ORTHO],
    ['HANDS', 'palm', 'Palm', 'உள்ளங்கை', 'हथेली (Palm)', specIds.DERM],
    ['HANDS', 'fingers', 'Fingers', 'கை விரல்கள்', 'उंगलियां (Fingers)', specIds.ORTHO],

    ['BODY', 'chest', 'Chest', 'மார்பு', 'छाती (Chest)', specIds.CARDIO],
    ['BODY', 'stomach', 'Stomach', 'வயிறு', 'पेट (Stomach)', specIds.GASTRO],
    ['BODY', 'back', 'Back', 'முதுகு', 'पीठ (Back)', specIds.ORTHO],
    ['BODY', 'waist', 'Waist', 'இடுப்பு', 'कमर (Waist)', specIds.ORTHO],
    ['BODY', 'neck', 'Neck', 'கழுத்து', 'गर्दन (Neck)', specIds.ORTHO],

    ['HEAD', 'forehead', 'Forehead / Head', 'நெற்றி / தலைவலி', 'माथा / सिर (Forehead)', specIds.NEURO],
    ['HEAD', 'eyes', 'Eyes', 'கண்கள்', 'आंखें (Eyes)', specIds.EYE],
    ['HEAD', 'ears', 'Ears', 'காதுகள்', 'कान (Ears)', specIds.ENT],
    ['HEAD', 'nose', 'Nose', 'மூக்கு', 'नाक (Nose)', specIds.ENT],
    ['HEAD', 'mouth', 'Mouth / Teeth', 'வாய் / பற்கள்', 'मुंह और दांत (Mouth)', specIds.DENTAL],
    ['HEAD', 'scalp', 'Scalp', 'உச்சந்தலை', 'सिर की त्वचा (Scalp)', specIds.DERM],
  ];

  const partIds: Record<string, number> = {};
  for (const p of partsList) {
    const res = insertPart.run(...p);
    partIds[p[1]] = Number(res.lastInsertRowid);
  }

  // 8. Sample Symptom Reports
  const insertReport = db.prepare(`
    INSERT INTO patient_reports (
      patient_id, body_part_id, body_category, affected_subarea, symptom_summary,
      severity_score, duration_text, injury_occurred, medical_history_notes,
      patient_location, image_consent, language, emergency_flagged, recommended_specialization
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?)
  `);

  const rep1Id = Number(insertReport.run(pat1Id, partIds.knee, 'LEGS', 'Knee', 'Severe joint pain when walking and morning stiffness', 6, '3 weeks', 0, 'Mild hypertension', 'Melur North, Madurai', 'en', 0, 'Orthopedic Specialist').lastInsertRowid);
  const rep2Id = Number(insertReport.run(pat1Id, partIds.chest, 'BODY', 'Chest', 'Chest tightness during fast walking and exertion', 8, '2 days', 0, 'High BP', 'Melur Block', 'en', 1, 'Cardiologist').lastInsertRowid);

  const insertRec = db.prepare(`
    INSERT INTO doctor_recommendations (report_id, doctor_id, specialization_name, urgency_level, reasoning_en, reasoning_ta, reasoning_hi, is_demo_doctor)
    VALUES (?, ?, ?, ?, ?, ?, ?, 1)
  `);
  insertRec.run(rep1Id, dProf2, 'Orthopedic Specialist', 'routine', 'Persistent knee stiffness for 3 weeks warrants orthopedic joint evaluation and physiotherapy.', '3 வாரங்களாக உள்ள முழங்கால் வலிக்கு எலும்பு மூட்டு நிபுணரின் பரிசோதனை பரிந்துரைக்கப்படுகிறது.', '3 सप्ताह से लगातार घुटने में दर्द और अकड़न के लिए हड्डी एवं जोड़ विशेषज्ञ की जांच आवश्यक है।');
  insertRec.run(rep2Id, dProf1, 'Cardiologist', 'emergency', 'Chest tightness with exertion is a potential cardiac red-flag. Urgent emergency clinic evaluation required.', 'மார்பு அசௌகரியம் உள்ளதால் உடனடி அவசர மருத்துவ பரிசோதனை (108) அவசியம்.', 'शारीरिक श्रम के दौरान सीने में जकड़न संभावित आपात स्थिति है। तुरंत 108 या आपातकालीन केंद्र से संपर्क करें।');

  // 9. Consultations
  const insertConsult = db.prepare(`
    INSERT INTO consultations (patient_id, doctor_id, report_id, status, consultation_type, consultation_fee, is_free, notes, follow_up_date, scheduled_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insertConsult.run(pat1Id, dProf2, rep1Id, 'completed', 'in_person', 0, 1, 'Knee flexion exercises prescribed. Follow-up after X-ray at Melur PHC.', '2026-11-28', '2026-11-12 10:30:00');
  insertConsult.run(pat1Id, dProf1, rep2Id, 'follow_up', 'teleconsult', 250, 0, 'ECG normal. Continue prescribed BP medicines and monitor pulse daily.', '2026-11-25', '2026-11-15 11:15:00');
  insertConsult.run(pat1Id, dProf3, null, 'scheduled', 'teleconsult', 100, 0, 'ENT consultation scheduled.', '2026-11-28', '2026-11-20 10:00:00');

  // 10. Community Healthcare Camps
  const insertCamp = db.prepare(`
    INSERT INTO community_camps (doctor_id, title_en, title_ta, title_hi, description, service_date, service_time, location, available_services, contact_details, registration_limit, camp_image)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const c1 = Number(insertCamp.run(
    dProf2,
    'Melur Rural Joint & Bone Health Camp',
    'மேலூர் எலும்பு மற்றும் மூட்டு இலவச மருத்துவ முகாம்',
    'मेलूर ग्रामीण हड्डी एवं जोड़ स्वास्थ्य शिविर',
    'Free orthopedic screening, posture evaluation, and physiotherapy guidance for agricultural farm workers and senior citizens.',
    '2026-11-24',
    '09:00 AM - 02:00 PM',
    'Panchayat Community Hall, Melur Block',
    'Free Bone Density Screening, Joint Mobility Check, Calcium Supplements, Physiotherapy Demonstration',
    '+91-94431-22002 / Melur PHC Support',
    120,
    'https://images.unsplash.com/photo-1576091160399-112ba8d25d1d?auto=format&fit=crop&w=600&q=80'
  ).lastInsertRowid);

  const c2 = Number(insertCamp.run(
    dProf1,
    'Kottampatti Free Cardiac & BP Screening Drive',
    'கொட்டாம்பட்டி இலவச இதய மற்றும் இரத்த அழுத்த முகாம்',
    'कोट्टमपट्टी निःशुल्क हृदय एवं रक्तचाप जांच शिविर',
    'Comprehensive cardiac risk assessment, blood pressure checkup, and ECG screening in rural areas.',
    '2026-11-28',
    '10:00 AM - 03:00 PM',
    'Government Higher Secondary School Grounds, Kottampatti',
    'Free ECG, Blood Sugar & BP Testing, Dietary Guidance for Hypertension',
    '+91-94431-22001 / Healthline 108',
    150,
    'https://images.unsplash.com/photo-1505751172876-fa1923c5c528?auto=format&fit=crop&w=600&q=80'
  ).lastInsertRowid);

  db.prepare('INSERT INTO camp_registrations (camp_id, patient_id) VALUES (?, ?)').run(c1, pat1Id);
  void c2;
}

export default db;
