-- =========================================================================
-- MedNav AI — Supabase PostgreSQL Schema Migration
-- Translates MedNav AI SQLite relational model into PostgreSQL syntax
-- =========================================================================

-- 1. Enable UUID Extension (standard in Supabase)
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 2. Users Table
CREATE TABLE IF NOT EXISTS users (
  id BIGSERIAL PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  phone TEXT,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK(role IN ('patient', 'doctor', 'admin')),
  full_name TEXT NOT NULL,
  preferred_language TEXT NOT NULL DEFAULT 'en' CHECK(preferred_language IN ('en', 'ta', 'hi')),
  avatar_url TEXT,
  is_active INTEGER NOT NULL DEFAULT 1,
  reset_token TEXT,
  reset_expires TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Patient Profiles Table
CREATE TABLE IF NOT EXISTS patient_profiles (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  age INTEGER,
  gender TEXT,
  village TEXT,
  district TEXT,
  location_coordinates TEXT,
  blood_group TEXT,
  medical_history TEXT,
  emergency_contact TEXT,
  consent_accepted INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Doctor Specializations Table
CREATE TABLE IF NOT EXISTS doctor_specializations (
  id BIGSERIAL PRIMARY KEY,
  name_en TEXT NOT NULL,
  name_ta TEXT NOT NULL DEFAULT '',
  name_hi TEXT NOT NULL,
  department_code TEXT UNIQUE NOT NULL,
  description_en TEXT NOT NULL,
  description_ta TEXT NOT NULL DEFAULT '',
  description_hi TEXT NOT NULL
);

-- 5. Hospitals Table
CREATE TABLE IF NOT EXISTS hospitals (
  id BIGSERIAL PRIMARY KEY,
  name_en TEXT NOT NULL,
  name_ta TEXT NOT NULL DEFAULT '',
  name_hi TEXT NOT NULL,
  type TEXT NOT NULL,
  address TEXT NOT NULL,
  district TEXT NOT NULL,
  phone TEXT NOT NULL,
  latitude DOUBLE PRECISION NOT NULL,
  longitude DOUBLE PRECISION NOT NULL,
  emergency_24x7 INTEGER NOT NULL DEFAULT 0,
  distance_km DOUBLE PRECISION NOT NULL DEFAULT 5.0,
  google_rating DOUBLE PRECISION NOT NULL DEFAULT 4.8,
  google_reviews_count INTEGER NOT NULL DEFAULT 128,
  website TEXT DEFAULT 'https://health.tn.gov.in',
  opening_hours TEXT DEFAULT '08:00 AM - 08:00 PM (24x7 Emergency)'
);

-- 6. Doctor Profiles Table
CREATE TABLE IF NOT EXISTS doctor_profiles (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  avatar_url TEXT,
  qualification TEXT NOT NULL,
  registration_number TEXT NOT NULL,
  specialization_id BIGINT REFERENCES doctor_specializations(id),
  experience_years INTEGER NOT NULL DEFAULT 5,
  hospital_id BIGINT REFERENCES hospitals(id),
  location TEXT NOT NULL,
  contact_number TEXT NOT NULL,
  consultation_fee INTEGER NOT NULL DEFAULT 200,
  free_consultations_count INTEGER NOT NULL DEFAULT 0,
  community_services_note TEXT,
  is_verified INTEGER NOT NULL DEFAULT 0,
  is_demo INTEGER NOT NULL DEFAULT 1,
  verified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. Doctor Availability Table
CREATE TABLE IF NOT EXISTS doctor_availability (
  id BIGSERIAL PRIMARY KEY,
  doctor_id BIGINT NOT NULL REFERENCES doctor_profiles(id) ON DELETE CASCADE,
  day_of_week TEXT NOT NULL,
  start_time TEXT NOT NULL,
  end_time TEXT NOT NULL,
  is_available INTEGER NOT NULL DEFAULT 1,
  teleconsult_enabled INTEGER NOT NULL DEFAULT 1
);

-- 8. Body Parts Table
CREATE TABLE IF NOT EXISTS body_parts (
  id BIGSERIAL PRIMARY KEY,
  category TEXT NOT NULL CHECK(category IN ('LEGS', 'HANDS', 'BODY', 'HEAD')),
  code TEXT UNIQUE NOT NULL,
  name_en TEXT NOT NULL,
  name_ta TEXT NOT NULL DEFAULT '',
  name_hi TEXT NOT NULL,
  default_specialization_id BIGINT REFERENCES doctor_specializations(id)
);

-- 9. Symptoms Table
CREATE TABLE IF NOT EXISTS symptoms (
  id BIGSERIAL PRIMARY KEY,
  body_part_id BIGINT NOT NULL REFERENCES body_parts(id) ON DELETE CASCADE,
  name_en TEXT NOT NULL,
  name_ta TEXT NOT NULL DEFAULT '',
  name_hi TEXT NOT NULL,
  is_red_flag INTEGER NOT NULL DEFAULT 0,
  recommended_specialization_id BIGINT REFERENCES doctor_specializations(id),
  follow_up_question_en TEXT NOT NULL,
  follow_up_question_ta TEXT NOT NULL DEFAULT '',
  follow_up_question_hi TEXT NOT NULL
);

-- 10. Patient Reports Table
CREATE TABLE IF NOT EXISTS patient_reports (
  id BIGSERIAL PRIMARY KEY,
  patient_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  body_part_id BIGINT REFERENCES body_parts(id),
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
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 11. Doctor Recommendations Table
CREATE TABLE IF NOT EXISTS doctor_recommendations (
  id BIGSERIAL PRIMARY KEY,
  report_id BIGINT NOT NULL REFERENCES patient_reports(id) ON DELETE CASCADE,
  doctor_id BIGINT REFERENCES doctor_profiles(id),
  specialization_name TEXT NOT NULL,
  urgency_level TEXT NOT NULL CHECK(urgency_level IN ('emergency', 'urgent', 'routine')),
  reasoning_en TEXT NOT NULL,
  reasoning_ta TEXT NOT NULL DEFAULT '',
  reasoning_hi TEXT NOT NULL,
  is_demo_doctor INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 12. Consultations Table
CREATE TABLE IF NOT EXISTS consultations (
  id BIGSERIAL PRIMARY KEY,
  patient_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  doctor_id BIGINT NOT NULL REFERENCES doctor_profiles(id) ON DELETE CASCADE,
  report_id BIGINT REFERENCES patient_reports(id),
  status TEXT NOT NULL DEFAULT 'scheduled' CHECK(status IN ('scheduled', 'accepted', 'completed', 'follow_up', 'rejected', 'cancelled')),
  consultation_type TEXT NOT NULL DEFAULT 'teleconsult',
  consultation_fee INTEGER NOT NULL DEFAULT 150,
  is_free INTEGER NOT NULL DEFAULT 0,
  notes TEXT,
  follow_up_date TEXT,
  scheduled_at TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 13. Community Camps Table
CREATE TABLE IF NOT EXISTS community_camps (
  id BIGSERIAL PRIMARY KEY,
  doctor_id BIGINT NOT NULL REFERENCES doctor_profiles(id) ON DELETE CASCADE,
  title_en TEXT NOT NULL,
  title_ta TEXT NOT NULL DEFAULT '',
  title_hi TEXT NOT NULL,
  specialization TEXT DEFAULT '',
  description TEXT NOT NULL,
  service_date TEXT NOT NULL,
  start_time TEXT DEFAULT '',
  end_time TEXT DEFAULT '',
  service_time TEXT NOT NULL DEFAULT '09:30 AM - 02:00 PM',
  location TEXT NOT NULL,
  address TEXT DEFAULT '',
  city TEXT DEFAULT '',
  available_services TEXT NOT NULL,
  contact_details TEXT NOT NULL,
  registration_limit INTEGER NOT NULL DEFAULT 100,
  registration_required INTEGER NOT NULL DEFAULT 1,
  camp_image TEXT,
  status TEXT NOT NULL DEFAULT 'active',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 14. Camp Registrations Table
CREATE TABLE IF NOT EXISTS camp_registrations (
  id BIGSERIAL PRIMARY KEY,
  camp_id BIGINT NOT NULL REFERENCES community_camps(id) ON DELETE CASCADE,
  patient_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(camp_id, patient_id)
);

-- 15. Voice Calls & Transcripts (IVR)
CREATE TABLE IF NOT EXISTS voice_calls (
  id BIGSERIAL PRIMARY KEY,
  patient_id BIGINT REFERENCES users(id),
  caller_phone TEXT NOT NULL,
  language TEXT NOT NULL DEFAULT 'en',
  body_category TEXT,
  selected_body_part TEXT,
  dtmf_path TEXT,
  emergency_triggered INTEGER NOT NULL DEFAULT 0,
  consent_recording INTEGER NOT NULL DEFAULT 0,
  recommended_specialist TEXT,
  recommended_doctor_id BIGINT REFERENCES doctor_profiles(id),
  duration_seconds INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'completed',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS call_transcripts (
  id BIGSERIAL PRIMARY KEY,
  call_id BIGINT NOT NULL REFERENCES voice_calls(id) ON DELETE CASCADE,
  speaker TEXT NOT NULL CHECK(speaker IN ('ivr', 'caller', 'ai')),
  message_text TEXT NOT NULL,
  dtmf_digit TEXT,
  timestamp_sec INTEGER NOT NULL DEFAULT 0
);

-- 16. Patient Reviews Table
CREATE TABLE IF NOT EXISTS patient_reviews (
  id BIGSERIAL PRIMARY KEY,
  doctor_id BIGINT NOT NULL REFERENCES doctor_profiles(id) ON DELETE CASCADE,
  patient_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  consultation_id BIGINT REFERENCES consultations(id),
  rating INTEGER NOT NULL CHECK(rating BETWEEN 1 AND 5),
  comment TEXT NOT NULL,
  is_verified_visit INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 17. Emergency Events Audit Log
CREATE TABLE IF NOT EXISTS emergency_events (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT REFERENCES users(id),
  source TEXT NOT NULL,
  trigger_symptoms TEXT NOT NULL,
  guidance_given TEXT NOT NULL,
  action_taken TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Useful Indexing for Fast Rural Lookups
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_doctor_profiles_spec ON doctor_profiles(specialization_id);
CREATE INDEX IF NOT EXISTS idx_consultations_doctor_date ON consultations(doctor_id, scheduled_at);
CREATE INDEX IF NOT EXISTS idx_consultations_patient ON consultations(patient_id);
CREATE INDEX IF NOT EXISTS idx_patient_reports_patient ON patient_reports(patient_id);
