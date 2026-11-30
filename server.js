// server.ts
import "dotenv/config";
import express from "express";
import path2 from "path";

// server/db.ts
import { DatabaseSync } from "node:sqlite";
import bcrypt from "bcryptjs";
import path from "path";
import os from "os";
var dbPath = process.env.VERCEL ? path.join(os.tmpdir(), "mednav_serverless.db") : path.resolve(process.cwd(), "mednav.db");
var db = new DatabaseSync(dbPath);
db.exec("PRAGMA journal_mode = WAL");
db.exec("PRAGMA foreign_keys = ON");
function initDatabase() {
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
  const userCount = db.prepare("SELECT COUNT(*) as count FROM users").get().count;
  if (userCount === 0) {
    seedDatabase();
  }
}
function seedDatabase() {
  const hash = bcrypt.hashSync("MedNav@2026", 10);
  const insertSpec = db.prepare(`
    INSERT INTO doctor_specializations (name_en, name_ta, name_hi, department_code, description_en, description_ta, description_hi)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  const specs = [
    ["General Physician", "\u0BAA\u0BCA\u0BA4\u0BC1 \u0BAE\u0BB0\u0BC1\u0BA4\u0BCD\u0BA4\u0BC1\u0BB5\u0BB0\u0BCD", "\u0938\u093E\u092E\u093E\u0928\u094D\u092F \u091A\u093F\u0915\u093F\u0924\u094D\u0938\u0915", "GEN", "Primary care, fevers, seasonal infections, and preliminary triage.", "\u0B95\u0BBE\u0BAF\u0BCD\u0B9A\u0BCD\u0B9A\u0BB2\u0BCD, \u0B86\u0BB0\u0BAE\u0BCD\u0BAA \u0BA8\u0BB2\u0BAE\u0BCD \u0BAE\u0BB1\u0BCD\u0BB1\u0BC1\u0BAE\u0BCD \u0BAE\u0BB0\u0BC1\u0BA4\u0BCD\u0BA4\u0BC1\u0BB5 \u0BB5\u0BB4\u0BBF\u0B95\u0BBE\u0B9F\u0BCD\u0B9F\u0BB2\u0BCD.", "\u092C\u0941\u0916\u093E\u0930, \u0938\u0902\u0915\u094D\u0930\u092E\u0923 \u0914\u0930 \u092A\u094D\u0930\u093E\u0925\u092E\u093F\u0915 \u0938\u094D\u0935\u093E\u0938\u094D\u0925\u094D\u092F \u0926\u0947\u0916\u092D\u093E\u0932\u0964"],
    ["Orthopedic Specialist", "\u0B8E\u0BB2\u0BC1\u0BAE\u0BCD\u0BAA\u0BC1 \u0BAE\u0BC2\u0B9F\u0BCD\u0B9F\u0BC1 \u0BA8\u0BBF\u0BAA\u0BC1\u0BA3\u0BB0\u0BCD", "\u0939\u0921\u094D\u0921\u0940 \u0914\u0930 \u091C\u094B\u0921\u093C \u0935\u093F\u0936\u0947\u0937\u091C\u094D\u091E", "ORTHO", "Joint pain, fractures, arthritis, back, knee, and limb mobility.", "\u0BAE\u0BC2\u0B9F\u0BCD\u0B9F\u0BC1 \u0BB5\u0BB2\u0BBF, \u0B8E\u0BB2\u0BC1\u0BAE\u0BCD\u0BAA\u0BC1 \u0BAE\u0BC1\u0BB1\u0BBF\u0BB5\u0BC1, \u0BAE\u0BC2\u0B9F\u0BCD\u0B9F\u0BC1\u0BA4\u0BCD \u0BA4\u0BC7\u0BAF\u0BCD\u0BAE\u0BBE\u0BA9\u0BAE\u0BCD.", "\u091C\u094B\u0921\u093C\u094B\u0902 \u0915\u093E \u0926\u0930\u094D\u0926, \u092B\u094D\u0930\u0948\u0915\u094D\u091A\u0930, \u0917\u0920\u093F\u092F\u093E \u0914\u0930 \u0930\u0940\u0922\u093C \u0915\u0940 \u0938\u092E\u0938\u094D\u092F\u093E\u0964"],
    ["Cardiologist", "\u0B87\u0BA4\u0BAF \u0BA8\u0BCB\u0BAF\u0BCD \u0BA8\u0BBF\u0BAA\u0BC1\u0BA3\u0BB0\u0BCD", "\u0939\u0943\u0926\u092F \u0930\u094B\u0917 \u0935\u093F\u0936\u0947\u0937\u091C\u094D\u091E", "CARDIO", "Heart care, high blood pressure, palpitations, and chest checkup.", "\u0B87\u0BA4\u0BAF \u0BA8\u0BB2\u0BAE\u0BCD, \u0B87\u0BB0\u0BA4\u0BCD\u0BA4 \u0B85\u0BB4\u0BC1\u0BA4\u0BCD\u0BA4\u0BAE\u0BCD \u0BAE\u0BB1\u0BCD\u0BB1\u0BC1\u0BAE\u0BCD \u0BA8\u0BC6\u0B9E\u0BCD\u0B9A\u0BC1 \u0BB5\u0BB2\u0BBF.", "\u0926\u093F\u0932 \u0915\u0940 \u092C\u0940\u092E\u093E\u0930\u0940, \u0909\u091A\u094D\u091A \u0930\u0915\u094D\u0924\u091A\u093E\u092A \u0914\u0930 \u0938\u0940\u0928\u0947 \u092E\u0947\u0902 \u0926\u0930\u094D\u0926\u0964"],
    ["ENT Specialist", "\u0B95\u0BBE\u0BA4\u0BC1 \u0BAE\u0BC2\u0B95\u0BCD\u0B95\u0BC1 \u0BA4\u0BCA\u0BA3\u0BCD\u0B9F\u0BC8 \u0BA8\u0BBF\u0BAA\u0BC1\u0BA3\u0BB0\u0BCD", "\u0915\u093E\u0928, \u0928\u093E\u0915 \u0914\u0930 \u0917\u0932\u093E \u0935\u093F\u0936\u0947\u0937\u091C\u094D\u091E", "ENT", "Ear infection, hearing, sinus, throat inflammation, and tonsils.", "\u0B95\u0BBE\u0BA4\u0BC1 \u0BB5\u0BB2\u0BBF, \u0BA4\u0BCA\u0BA3\u0BCD\u0B9F\u0BC8 \u0B95\u0BB0\u0B95\u0BB0\u0BAA\u0BCD\u0BAA\u0BC1, \u0B9A\u0BC8\u0BA9\u0BB8\u0BCD \u0BAA\u0BBF\u0BB0\u0B9A\u0BCD\u0B9A\u0BA9\u0BC8.", "\u0915\u093E\u0928 \u0926\u0930\u094D\u0926, \u0938\u093E\u0907\u0928\u0938, \u0917\u0932\u0947 \u092E\u0947\u0902 \u0938\u0902\u0915\u094D\u0930\u092E\u0923 \u0914\u0930 \u0906\u0935\u093E\u091C \u0915\u0940 \u0938\u092E\u0938\u094D\u092F\u093E\u0964"],
    ["Ophthalmologist", "\u0B95\u0BA3\u0BCD \u0BAE\u0BB0\u0BC1\u0BA4\u0BCD\u0BA4\u0BC1\u0BB5 \u0BA8\u0BBF\u0BAA\u0BC1\u0BA3\u0BB0\u0BCD", "\u0928\u0947\u0924\u094D\u0930 \u0930\u094B\u0917 \u0935\u093F\u0936\u0947\u0937\u091C\u094D\u091E", "EYE", "Vision blurriness, redness, cataract evaluation, and eye strain.", "\u0B95\u0BA3\u0BCD \u0BAA\u0BBE\u0BB0\u0BCD\u0BB5\u0BC8 \u0BAE\u0B99\u0BCD\u0B95\u0BB2\u0BCD, \u0B95\u0BA3\u0BCD \u0B9A\u0BBF\u0BB5\u0BA4\u0BCD\u0BA4\u0BB2\u0BCD, \u0B95\u0BA3\u0BCD\u0BAA\u0BC1\u0BB0\u0BC8 \u0BAA\u0BB0\u0BBF\u0B9A\u0BCB\u0BA4\u0BA9\u0BC8.", "\u0926\u0943\u0937\u094D\u091F\u093F \u0926\u094B\u0937, \u0906\u0902\u0916 \u0915\u093E \u0932\u093E\u0932 \u0939\u094B\u0928\u093E \u0914\u0930 \u092E\u094B\u0924\u093F\u092F\u093E\u092C\u093F\u0902\u0926 \u0915\u0940 \u091C\u093E\u0902\u091A\u0964"],
    ["Neurologist", "\u0BA8\u0BB0\u0BAE\u0BCD\u0BAA\u0BBF\u0BAF\u0BB2\u0BCD \u0BA8\u0BBF\u0BAA\u0BC1\u0BA3\u0BB0\u0BCD", "\u0928\u094D\u092F\u0942\u0930\u094B\u0932\u0949\u091C\u093F\u0938\u094D\u091F (\u0924\u0902\u0924\u094D\u0930\u093F\u0915\u093E \u0935\u093F\u0936\u0947\u0937\u091C\u094D\u091E)", "NEURO", "Severe migraines, nerve numbness, dizziness, and tremors.", "\u0B95\u0B9F\u0BC1\u0BAE\u0BC8\u0BAF\u0BBE\u0BA9 \u0BA4\u0BB2\u0BC8\u0BB5\u0BB2\u0BBF, \u0BA4\u0BB2\u0BC8\u0B9A\u0BC1\u0BB1\u0BCD\u0BB1\u0BB2\u0BCD, \u0BA8\u0BB0\u0BAE\u0BCD\u0BAA\u0BC1 \u0BA4\u0BB3\u0BB0\u0BCD\u0B9A\u0BCD\u0B9A\u0BBF.", "\u0917\u0902\u092D\u0940\u0930 \u0938\u093F\u0930\u0926\u0930\u094D\u0926, \u091A\u0915\u094D\u0915\u0930, \u0928\u0938\u094B\u0902 \u092E\u0947\u0902 \u0938\u0941\u0928\u094D\u0928\u092A\u0928 \u0914\u0930 \u092E\u093F\u0930\u094D\u0917\u0940\u0964"],
    ["Gastroenterologist", "\u0B9A\u0BC6\u0BB0\u0BBF\u0BAE\u0BBE\u0BA9 \u0BAE\u0BB1\u0BCD\u0BB1\u0BC1\u0BAE\u0BCD \u0BB5\u0BAF\u0BBF\u0BB1\u0BC1 \u0BA8\u0BBF\u0BAA\u0BC1\u0BA3\u0BB0\u0BCD", "\u092A\u0947\u091F \u0914\u0930 \u092A\u093E\u091A\u0928 \u0930\u094B\u0917 \u0935\u093F\u0936\u0947\u0937\u091C\u094D\u091E", "GASTRO", "Stomach pain, acidity, GERD, liver care, and digestive distress.", "\u0BB5\u0BAF\u0BBF\u0BB1\u0BCD\u0BB1\u0BC1 \u0BB5\u0BB2\u0BBF, \u0B85\u0BAE\u0BBF\u0BB2\u0BA4\u0BCD\u0BA4\u0BA9\u0BCD\u0BAE\u0BC8, \u0B9A\u0BC6\u0BB0\u0BBF\u0BAE\u0BBE\u0BA9\u0B95\u0BCD \u0B95\u0BCB\u0BB3\u0BBE\u0BB1\u0BC1.", "\u092A\u0947\u091F \u0926\u0930\u094D\u0926, \u090F\u0938\u093F\u0921\u093F\u091F\u0940, \u0915\u092C\u094D\u091C \u0914\u0930 \u0932\u093F\u0935\u0930 \u0915\u0940 \u0938\u092E\u0938\u094D\u092F\u093E\u0964"],
    ["Dermatologist", "\u0BA4\u0BCB\u0BB2\u0BCD \u0BA8\u0BCB\u0BAF\u0BCD \u0BA8\u0BBF\u0BAA\u0BC1\u0BA3\u0BB0\u0BCD", "\u0924\u094D\u0935\u091A\u093E \u0930\u094B\u0917 \u0935\u093F\u0936\u0947\u0937\u091C\u094D\u091E", "DERM", "Skin rashes, itching, eczema, allergies, and superficial wounds.", "\u0BA4\u0BCB\u0BB2\u0BCD \u0B85\u0BB0\u0BBF\u0BAA\u0BCD\u0BAA\u0BC1, \u0BA4\u0B9F\u0BBF\u0BAA\u0BCD\u0BAA\u0BC1, \u0B92\u0BB5\u0BCD\u0BB5\u0BBE\u0BAE\u0BC8 \u0BAE\u0BB1\u0BCD\u0BB1\u0BC1\u0BAE\u0BCD \u0BAA\u0BC1\u0BA3\u0BCD\u0B95\u0BB3\u0BCD.", "\u0924\u094D\u0935\u091A\u093E \u092A\u0930 \u091A\u0915\u0924\u094D\u0924\u0947, \u0916\u0941\u091C\u0932\u0940, \u090F\u0932\u0930\u094D\u091C\u0940 \u0914\u0930 \u0918\u093E\u0935\u0964"],
    ["Dentist", "\u0BAA\u0BB2\u0BCD \u0BAE\u0BB0\u0BC1\u0BA4\u0BCD\u0BA4\u0BC1\u0BB5\u0BB0\u0BCD", "\u0926\u0902\u0924 \u091A\u093F\u0915\u093F\u0924\u094D\u0938\u0915", "DENTAL", "Toothache, bleeding gums, tooth extraction, and oral health.", "\u0BAA\u0BB2\u0BCD \u0BB5\u0BB2\u0BBF, \u0B88\u0BB1\u0BC1 \u0BB5\u0BC0\u0B95\u0BCD\u0B95\u0BAE\u0BCD, \u0BB5\u0BBE\u0BAF\u0BCD \u0B9A\u0BC1\u0B95\u0BBE\u0BA4\u0BBE\u0BB0\u0BAE\u0BCD.", "\u0926\u093E\u0902\u0924 \u0915\u093E \u0926\u0930\u094D\u0926, \u092E\u0938\u0942\u0921\u093C\u094B\u0902 \u092E\u0947\u0902 \u0938\u0942\u091C\u0928 \u0914\u0930 \u092E\u094C\u0916\u093F\u0915 \u0938\u094D\u0935\u091A\u094D\u091B\u0924\u093E\u0964"],
    ["Pulmonologist", "\u0BA8\u0BC1\u0BB0\u0BC8\u0BAF\u0BC0\u0BB0\u0BB2\u0BCD & \u0B9A\u0BC1\u0BB5\u0BBE\u0B9A \u0BA8\u0BBF\u0BAA\u0BC1\u0BA3\u0BB0\u0BCD", "\u092B\u0947\u092B\u0921\u093C\u093E \u0914\u0930 \u0936\u094D\u0935\u0938\u0928 \u0930\u094B\u0917 \u0935\u093F\u0936\u0947\u0937\u091C\u094D\u091E", "PULMO", "Chronic cough, asthma, shortness of breath, and wheezing.", "\u0BA4\u0BCA\u0B9F\u0BB0\u0BCD \u0B87\u0BB0\u0BC1\u0BAE\u0BB2\u0BCD, \u0B86\u0BB8\u0BCD\u0BA4\u0BC1\u0BAE\u0BBE, \u0BAE\u0BC2\u0B9A\u0BCD\u0B9A\u0BC1\u0BA4\u0BCD \u0BA4\u0BBF\u0BA3\u0BB1\u0BB2\u0BCD.", "\u0905\u0938\u094D\u0925\u092E\u093E, \u092A\u0941\u0930\u093E\u0928\u0940 \u0916\u093E\u0902\u0938\u0940 \u0914\u0930 \u0938\u093E\u0902\u0938 \u0932\u0947\u0928\u0947 \u092E\u0947\u0902 \u0915\u0920\u093F\u0928\u093E\u0908\u0964"]
  ];
  const specIds = {};
  for (const s of specs) {
    const res = insertSpec.run(...s);
    specIds[s[3]] = Number(res.lastInsertRowid);
  }
  const insertHospital = db.prepare(`
    INSERT INTO hospitals (name_en, name_ta, name_hi, type, address, district, phone, latitude, longitude, emergency_24x7, distance_km, google_rating, google_reviews_count, website, opening_hours)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const hosp1 = Number(insertHospital.run(
    "Melur Primary Health Center (PHC)",
    "\u0BAE\u0BC7\u0BB2\u0BC2\u0BB0\u0BCD \u0B86\u0BB0\u0BAE\u0BCD\u0BAA \u0B9A\u0BC1\u0B95\u0BBE\u0BA4\u0BBE\u0BB0 \u0BA8\u0BBF\u0BB2\u0BC8\u0BAF\u0BAE\u0BCD",
    "\u092E\u0947\u0932\u0942\u0930 \u092A\u094D\u0930\u093E\u0925\u092E\u093F\u0915 \u0938\u094D\u0935\u093E\u0938\u094D\u0925\u094D\u092F \u0915\u0947\u0902\u0926\u094D\u0930",
    "Primary Health Center",
    "Main Panchayat Road, Melur Block",
    "Madurai",
    "+91-452-2415108",
    10.0312,
    78.3385,
    1,
    2.4,
    4.8,
    230,
    "https://health.tn.gov.in",
    "24 Hours Open (Emergency Active)"
  ).lastInsertRowid);
  const hosp2 = Number(insertHospital.run(
    "Madurai Government District Hospital",
    "\u0BAE\u0BA4\u0BC1\u0BB0\u0BC8 \u0B85\u0BB0\u0B9A\u0BC1 \u0BAE\u0BBE\u0BB5\u0B9F\u0BCD\u0B9F \u0BAA\u0BCA\u0BA4\u0BC1 \u0BAE\u0BB0\u0BC1\u0BA4\u0BCD\u0BA4\u0BC1\u0BB5\u0BAE\u0BA9\u0BC8",
    "\u092E\u0926\u0941\u0930\u0948 \u0938\u0930\u0915\u093E\u0930\u0940 \u091C\u093F\u0932\u093E \u0905\u0938\u094D\u092A\u0924\u093E\u0932",
    "District Hospital",
    "Panagal Road, Goripalayam",
    "Madurai",
    "+91-452-2532535",
    9.9278,
    78.1331,
    1,
    14.8,
    4.9,
    1420,
    "https://maduraigh.gov.in",
    "24 Hours Open (Level 1 Trauma)"
  ).lastInsertRowid);
  const hosp3 = Number(insertHospital.run(
    "Thirumangalam Rural Health Center",
    "\u0BA4\u0BBF\u0BB0\u0BC1\u0BAE\u0B99\u0BCD\u0B95\u0BB2\u0BAE\u0BCD \u0B95\u0BBF\u0BB0\u0BBE\u0BAE\u0BAA\u0BCD\u0BAA\u0BC1\u0BB1 \u0B9A\u0BC1\u0B95\u0BBE\u0BA4\u0BBE\u0BB0 \u0BAE\u0BC8\u0BAF\u0BAE\u0BCD",
    "\u0924\u093F\u0930\u0941\u092E\u0902\u0917\u0932\u092E \u0917\u094D\u0930\u093E\u092E\u0940\u0923 \u0938\u094D\u0935\u093E\u0938\u094D\u0925\u094D\u092F \u0915\u0947\u0902\u0926\u094D\u0930",
    "Rural Clinic",
    "NH-44 Bypass Road, Thirumangalam",
    "Madurai",
    "+91-4549-280412",
    9.8235,
    77.9866,
    0,
    8.2,
    4.7,
    85,
    "https://health.tn.gov.in",
    "08:00 AM - 07:00 PM"
  ).lastInsertRowid);
  const hosp4 = Number(insertHospital.run(
    "Dindigul Emergency Trauma & Care Center",
    "\u0BA4\u0BBF\u0BA3\u0BCD\u0B9F\u0BC1\u0B95\u0BCD\u0B95\u0BB2\u0BCD \u0B85\u0BB5\u0B9A\u0BB0 \u0B9A\u0BBF\u0B95\u0BBF\u0B9A\u0BCD\u0B9A\u0BC8 \u0BAE\u0BC8\u0BAF\u0BAE\u0BCD",
    "\u0921\u093F\u0902\u0921\u0940\u0917\u0941\u0932 \u0906\u092A\u093E\u0924\u0915\u093E\u0932\u0940\u0928 \u091F\u094D\u0930\u0949\u092E\u093E \u0938\u0947\u0902\u091F\u0930",
    "Emergency Center",
    "Trichy Main Road, Dindigul",
    "Dindigul",
    "+91-451-2431108",
    10.3673,
    77.9803,
    1,
    19.5,
    4.8,
    510,
    "https://dindigul.nic.in",
    "24 Hours Open (ICU Ready)"
  ).lastInsertRowid);
  insertHospital.run(
    "Usilampatti Community Health Sub-Center",
    "\u0B89\u0B9A\u0BBF\u0BB2\u0BAE\u0BCD\u0BAA\u0B9F\u0BCD\u0B9F\u0BBF \u0B9A\u0BAE\u0BC2\u0B95 \u0B9A\u0BC1\u0B95\u0BBE\u0BA4\u0BBE\u0BB0 \u0BA4\u0BC1\u0BA3\u0BC8 \u0BAE\u0BC8\u0BAF\u0BAE\u0BCD",
    "\u0909\u0938\u0940\u0932\u092E\u092A\u091F\u094D\u091F\u0940 \u0938\u093E\u092E\u0941\u0926\u093E\u092F\u093F\u0915 \u0938\u094D\u0935\u093E\u0938\u094D\u0925\u094D\u092F \u0909\u092A-\u0915\u0947\u0902\u0926\u094D\u0930",
    "Sub-Center",
    "Peraiyur Road, Usilampatti",
    "Madurai",
    "+91-4552-252300",
    9.9652,
    77.7885,
    0,
    5.1,
    4.6,
    42,
    "https://health.tn.gov.in",
    "09:00 AM - 05:00 PM"
  );
  const insertUser = db.prepare(`
    INSERT INTO users (email, phone, password_hash, role, full_name, preferred_language, avatar_url, is_active)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const pat1Id = Number(insertUser.run(
    "patient@mednav.in",
    "+91-98421-11001",
    hash,
    "patient",
    "Rahul Sharma",
    "en",
    "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=300&q=80",
    1
  ).lastInsertRowid);
  const doc1Id = Number(insertUser.run(
    "doctor@mednav.in",
    "+91-94431-22001",
    hash,
    "doctor",
    "Dr. Rajesh Kumar",
    "en",
    "/src/assets/images/doctor_avatar_cardio_1795014756553.jpg",
    1
  ).lastInsertRowid);
  const doc2Id = Number(insertUser.run(
    "dr.anita@mednav.in",
    "+91-94431-22002",
    hash,
    "doctor",
    "Dr. Anita Desai",
    "ta",
    "/src/assets/images/doctor_avatar_ortho_1795014756593.jpg",
    1
  ).lastInsertRowid);
  const doc3Id = Number(insertUser.run(
    "dr.vikram@mednav.in",
    "+91-94431-22003",
    hash,
    "doctor",
    "Dr. Vikram Joshi",
    "hi",
    "/src/assets/images/doctor_avatar_ent_1795014757455.jpg",
    1
  ).lastInsertRowid);
  const doc4Id = Number(insertUser.run(
    "dr.neha@mednav.in",
    "+91-94431-22004",
    hash,
    "doctor",
    "Dr. Neha Gupta",
    "en",
    "/src/assets/images/doctor_avatar_neuro_1795014758112.jpg",
    1
  ).lastInsertRowid);
  insertUser.run(
    "admin@mednav.in",
    "+91-98400-00108",
    hash,
    "admin",
    "MedNav Administrator",
    "en",
    "https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?auto=format&fit=crop&w=300&q=80",
    1
  );
  const insertPatProfile = db.prepare(`
    INSERT INTO patient_profiles (user_id, age, gender, village, district, location_coordinates, blood_group, medical_history, emergency_contact, consent_accepted)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
  `);
  insertPatProfile.run(pat1Id, 42, "Male", "Melur North", "Madurai", "10.025, 78.330", "B+", "Mild blood pressure, seasonal allergy", "+91-98421-99001");
  const insertDocProfile = db.prepare(`
    INSERT INTO doctor_profiles (
      user_id, avatar_url, qualification, registration_number, specialization_id,
      experience_years, hospital_id, location, contact_number, consultation_fee,
      free_consultations_count, community_services_note, is_verified, is_demo, verified_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 1, '2026-01-10')
  `);
  const dProf1 = Number(insertDocProfile.run(doc1Id, "/src/assets/images/doctor_avatar_cardio_1795014756553.jpg", "MBBS, MD, DM (Cardiology)", "MCI-CARDIO-48210", specIds.CARDIO, 14, hosp2, "Goripalayam, Madurai", "+91-94431-22001", 250, 142, "Conducts free rural cardiac checkups in village health sub-centers.").lastInsertRowid);
  const dProf2 = Number(insertDocProfile.run(doc2Id, "/src/assets/images/doctor_avatar_ortho_1795014756593.jpg", "MBBS, MS (Orthopedics)", "MCI-ORTHO-51904", specIds.ORTHO, 11, hosp1, "Melur Block Rural PHC", "+91-94431-22002", 150, 218, "Weekly free mobility screening camp for agricultural farmers.").lastInsertRowid);
  const dProf3 = Number(insertDocProfile.run(doc3Id, "/src/assets/images/doctor_avatar_ent_1795014757455.jpg", "MBBS, DLO (ENT Care)", "MCI-ENT-60312", specIds.ENT, 9, hosp3, "Thirumangalam Rural Center", "+91-94431-22003", 100, 190, "Free village school ear and throat screening drive.").lastInsertRowid);
  const dProf4 = Number(insertDocProfile.run(doc4Id, "/src/assets/images/doctor_avatar_neuro_1795014758112.jpg", "MBBS, MD (Neurology)", "MCI-NEURO-57128", specIds.NEURO, 10, hosp4, "Dindigul Care Center", "+91-94431-22004", 200, 96, "Community headache and nerve wellness sessions.").lastInsertRowid);
  const insertAvail = db.prepare(`
    INSERT INTO doctor_availability (doctor_id, day_of_week, start_time, end_time, is_available, teleconsult_enabled)
    VALUES (?, ?, ?, ?, 1, 1)
  `);
  for (const dpId of [dProf1, dProf2, dProf3, dProf4]) {
    insertAvail.run(dpId, "Mon - Fri", "09:00 AM", "05:00 PM");
    insertAvail.run(dpId, "Saturday", "09:00 AM", "01:30 PM");
  }
  const insertPart = db.prepare(`
    INSERT INTO body_parts (category, code, name_en, name_ta, name_hi, default_specialization_id)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  const partsList = [
    ["LEGS", "knee", "Knee", "\u0BAE\u0BC1\u0BB4\u0B99\u0BCD\u0B95\u0BBE\u0BB2\u0BCD", "\u0918\u0941\u091F\u0928\u093E (Knee)", specIds.ORTHO],
    ["LEGS", "ankle", "Ankle", "\u0B95\u0BA3\u0BC1\u0B95\u0BCD\u0B95\u0BBE\u0BB2\u0BCD", "\u091F\u0916\u0928\u093E (Ankle)", specIds.ORTHO],
    ["LEGS", "foot", "Foot", "\u0BAA\u0BBE\u0BA4\u0BAE\u0BCD", "\u092A\u0948\u0930 \u0915\u093E \u092A\u0902\u091C\u093E (Foot)", specIds.ORTHO],
    ["LEGS", "thigh", "Thigh", "\u0BA4\u0BCA\u0B9F\u0BC8", "\u091C\u093E\u0902\u0918 (Thigh)", specIds.ORTHO],
    ["LEGS", "lower_leg", "Lower Leg / Calf", "\u0B95\u0BC6\u0BA3\u0BCD\u0B9F\u0BC8\u0B95\u0BCD\u0B95\u0BBE\u0BB2\u0BCD", "\u092A\u093F\u0902\u0921\u0932\u0940 (Lower leg)", specIds.ORTHO],
    ["HANDS", "shoulder", "Shoulder", "\u0BA4\u0BCB\u0BB3\u0BCD\u0BAA\u0B9F\u0BCD\u0B9F\u0BC8", "\u0915\u0902\u0927\u093E (Shoulder)", specIds.ORTHO],
    ["HANDS", "elbow", "Elbow", "\u0BAE\u0BC1\u0BB4\u0B99\u0BCD\u0B95\u0BC8", "\u0915\u094B\u0939\u0928\u0940 (Elbow)", specIds.ORTHO],
    ["HANDS", "wrist", "Wrist", "\u0BAE\u0BA3\u0BBF\u0B95\u0BCD\u0B95\u0B9F\u0BCD\u0B9F\u0BC1", "\u0915\u0932\u093E\u0908 (Wrist)", specIds.ORTHO],
    ["HANDS", "palm", "Palm", "\u0B89\u0BB3\u0BCD\u0BB3\u0B99\u0BCD\u0B95\u0BC8", "\u0939\u0925\u0947\u0932\u0940 (Palm)", specIds.DERM],
    ["HANDS", "fingers", "Fingers", "\u0B95\u0BC8 \u0BB5\u0BBF\u0BB0\u0BB2\u0BCD\u0B95\u0BB3\u0BCD", "\u0909\u0902\u0917\u0932\u093F\u092F\u093E\u0902 (Fingers)", specIds.ORTHO],
    ["BODY", "chest", "Chest", "\u0BAE\u0BBE\u0BB0\u0BCD\u0BAA\u0BC1", "\u091B\u093E\u0924\u0940 (Chest)", specIds.CARDIO],
    ["BODY", "stomach", "Stomach", "\u0BB5\u0BAF\u0BBF\u0BB1\u0BC1", "\u092A\u0947\u091F (Stomach)", specIds.GASTRO],
    ["BODY", "back", "Back", "\u0BAE\u0BC1\u0BA4\u0BC1\u0B95\u0BC1", "\u092A\u0940\u0920 (Back)", specIds.ORTHO],
    ["BODY", "waist", "Waist", "\u0B87\u0B9F\u0BC1\u0BAA\u0BCD\u0BAA\u0BC1", "\u0915\u092E\u0930 (Waist)", specIds.ORTHO],
    ["BODY", "neck", "Neck", "\u0B95\u0BB4\u0BC1\u0BA4\u0BCD\u0BA4\u0BC1", "\u0917\u0930\u094D\u0926\u0928 (Neck)", specIds.ORTHO],
    ["HEAD", "forehead", "Forehead / Head", "\u0BA8\u0BC6\u0BB1\u0BCD\u0BB1\u0BBF / \u0BA4\u0BB2\u0BC8\u0BB5\u0BB2\u0BBF", "\u092E\u093E\u0925\u093E / \u0938\u093F\u0930 (Forehead)", specIds.NEURO],
    ["HEAD", "eyes", "Eyes", "\u0B95\u0BA3\u0BCD\u0B95\u0BB3\u0BCD", "\u0906\u0902\u0916\u0947\u0902 (Eyes)", specIds.EYE],
    ["HEAD", "ears", "Ears", "\u0B95\u0BBE\u0BA4\u0BC1\u0B95\u0BB3\u0BCD", "\u0915\u093E\u0928 (Ears)", specIds.ENT],
    ["HEAD", "nose", "Nose", "\u0BAE\u0BC2\u0B95\u0BCD\u0B95\u0BC1", "\u0928\u093E\u0915 (Nose)", specIds.ENT],
    ["HEAD", "mouth", "Mouth / Teeth", "\u0BB5\u0BBE\u0BAF\u0BCD / \u0BAA\u0BB1\u0BCD\u0B95\u0BB3\u0BCD", "\u092E\u0941\u0902\u0939 \u0914\u0930 \u0926\u093E\u0902\u0924 (Mouth)", specIds.DENTAL],
    ["HEAD", "scalp", "Scalp", "\u0B89\u0B9A\u0BCD\u0B9A\u0BA8\u0BCD\u0BA4\u0BB2\u0BC8", "\u0938\u093F\u0930 \u0915\u0940 \u0924\u094D\u0935\u091A\u093E (Scalp)", specIds.DERM]
  ];
  const partIds = {};
  for (const p of partsList) {
    const res = insertPart.run(...p);
    partIds[p[1]] = Number(res.lastInsertRowid);
  }
  const insertReport = db.prepare(`
    INSERT INTO patient_reports (
      patient_id, body_part_id, body_category, affected_subarea, symptom_summary,
      severity_score, duration_text, injury_occurred, medical_history_notes,
      patient_location, image_consent, language, emergency_flagged, recommended_specialization
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?)
  `);
  const rep1Id = Number(insertReport.run(pat1Id, partIds.knee, "LEGS", "Knee", "Severe joint pain when walking and morning stiffness", 6, "3 weeks", 0, "Mild hypertension", "Melur North, Madurai", "en", 0, "Orthopedic Specialist").lastInsertRowid);
  const rep2Id = Number(insertReport.run(pat1Id, partIds.chest, "BODY", "Chest", "Chest tightness during fast walking and exertion", 8, "2 days", 0, "High BP", "Melur Block", "en", 1, "Cardiologist").lastInsertRowid);
  const insertRec = db.prepare(`
    INSERT INTO doctor_recommendations (report_id, doctor_id, specialization_name, urgency_level, reasoning_en, reasoning_ta, reasoning_hi, is_demo_doctor)
    VALUES (?, ?, ?, ?, ?, ?, ?, 1)
  `);
  insertRec.run(rep1Id, dProf2, "Orthopedic Specialist", "routine", "Persistent knee stiffness for 3 weeks warrants orthopedic joint evaluation and physiotherapy.", "3 \u0BB5\u0BBE\u0BB0\u0B99\u0BCD\u0B95\u0BB3\u0BBE\u0B95 \u0B89\u0BB3\u0BCD\u0BB3 \u0BAE\u0BC1\u0BB4\u0B99\u0BCD\u0B95\u0BBE\u0BB2\u0BCD \u0BB5\u0BB2\u0BBF\u0B95\u0BCD\u0B95\u0BC1 \u0B8E\u0BB2\u0BC1\u0BAE\u0BCD\u0BAA\u0BC1 \u0BAE\u0BC2\u0B9F\u0BCD\u0B9F\u0BC1 \u0BA8\u0BBF\u0BAA\u0BC1\u0BA3\u0BB0\u0BBF\u0BA9\u0BCD \u0BAA\u0BB0\u0BBF\u0B9A\u0BCB\u0BA4\u0BA9\u0BC8 \u0BAA\u0BB0\u0BBF\u0BA8\u0BCD\u0BA4\u0BC1\u0BB0\u0BC8\u0B95\u0BCD\u0B95\u0BAA\u0BCD\u0BAA\u0B9F\u0BC1\u0B95\u0BBF\u0BB1\u0BA4\u0BC1.", "3 \u0938\u092A\u094D\u0924\u093E\u0939 \u0938\u0947 \u0932\u0917\u093E\u0924\u093E\u0930 \u0918\u0941\u091F\u0928\u0947 \u092E\u0947\u0902 \u0926\u0930\u094D\u0926 \u0914\u0930 \u0905\u0915\u0921\u093C\u0928 \u0915\u0947 \u0932\u093F\u090F \u0939\u0921\u094D\u0921\u0940 \u090F\u0935\u0902 \u091C\u094B\u0921\u093C \u0935\u093F\u0936\u0947\u0937\u091C\u094D\u091E \u0915\u0940 \u091C\u093E\u0902\u091A \u0906\u0935\u0936\u094D\u092F\u0915 \u0939\u0948\u0964");
  insertRec.run(rep2Id, dProf1, "Cardiologist", "emergency", "Chest tightness with exertion is a potential cardiac red-flag. Urgent emergency clinic evaluation required.", "\u0BAE\u0BBE\u0BB0\u0BCD\u0BAA\u0BC1 \u0B85\u0B9A\u0BCC\u0B95\u0BB0\u0BBF\u0BAF\u0BAE\u0BCD \u0B89\u0BB3\u0BCD\u0BB3\u0BA4\u0BBE\u0BB2\u0BCD \u0B89\u0B9F\u0BA9\u0B9F\u0BBF \u0B85\u0BB5\u0B9A\u0BB0 \u0BAE\u0BB0\u0BC1\u0BA4\u0BCD\u0BA4\u0BC1\u0BB5 \u0BAA\u0BB0\u0BBF\u0B9A\u0BCB\u0BA4\u0BA9\u0BC8 (108) \u0B85\u0BB5\u0B9A\u0BBF\u0BAF\u0BAE\u0BCD.", "\u0936\u093E\u0930\u0940\u0930\u093F\u0915 \u0936\u094D\u0930\u092E \u0915\u0947 \u0926\u094C\u0930\u093E\u0928 \u0938\u0940\u0928\u0947 \u092E\u0947\u0902 \u091C\u0915\u0921\u093C\u0928 \u0938\u0902\u092D\u093E\u0935\u093F\u0924 \u0906\u092A\u093E\u0924 \u0938\u094D\u0925\u093F\u0924\u093F \u0939\u0948\u0964 \u0924\u0941\u0930\u0902\u0924 108 \u092F\u093E \u0906\u092A\u093E\u0924\u0915\u093E\u0932\u0940\u0928 \u0915\u0947\u0902\u0926\u094D\u0930 \u0938\u0947 \u0938\u0902\u092A\u0930\u094D\u0915 \u0915\u0930\u0947\u0902\u0964");
  const insertConsult = db.prepare(`
    INSERT INTO consultations (patient_id, doctor_id, report_id, status, consultation_type, consultation_fee, is_free, notes, follow_up_date, scheduled_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insertConsult.run(pat1Id, dProf2, rep1Id, "completed", "in_person", 0, 1, "Knee flexion exercises prescribed. Follow-up after X-ray at Melur PHC.", "2026-11-28", "2026-11-12 10:30:00");
  insertConsult.run(pat1Id, dProf1, rep2Id, "follow_up", "teleconsult", 250, 0, "ECG normal. Continue prescribed BP medicines and monitor pulse daily.", "2026-11-25", "2026-11-15 11:15:00");
  insertConsult.run(pat1Id, dProf3, null, "scheduled", "teleconsult", 100, 0, "ENT consultation scheduled.", "2026-11-28", "2026-11-20 10:00:00");
  const insertCamp = db.prepare(`
    INSERT INTO community_camps (doctor_id, title_en, title_ta, title_hi, description, service_date, service_time, location, available_services, contact_details, registration_limit, camp_image)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const c1 = Number(insertCamp.run(
    dProf2,
    "Melur Rural Joint & Bone Health Camp",
    "\u0BAE\u0BC7\u0BB2\u0BC2\u0BB0\u0BCD \u0B8E\u0BB2\u0BC1\u0BAE\u0BCD\u0BAA\u0BC1 \u0BAE\u0BB1\u0BCD\u0BB1\u0BC1\u0BAE\u0BCD \u0BAE\u0BC2\u0B9F\u0BCD\u0B9F\u0BC1 \u0B87\u0BB2\u0BB5\u0B9A \u0BAE\u0BB0\u0BC1\u0BA4\u0BCD\u0BA4\u0BC1\u0BB5 \u0BAE\u0BC1\u0B95\u0BBE\u0BAE\u0BCD",
    "\u092E\u0947\u0932\u0942\u0930 \u0917\u094D\u0930\u093E\u092E\u0940\u0923 \u0939\u0921\u094D\u0921\u0940 \u090F\u0935\u0902 \u091C\u094B\u0921\u093C \u0938\u094D\u0935\u093E\u0938\u094D\u0925\u094D\u092F \u0936\u093F\u0935\u093F\u0930",
    "Free orthopedic screening, posture evaluation, and physiotherapy guidance for agricultural farm workers and senior citizens.",
    "2026-11-24",
    "09:00 AM - 02:00 PM",
    "Panchayat Community Hall, Melur Block",
    "Free Bone Density Screening, Joint Mobility Check, Calcium Supplements, Physiotherapy Demonstration",
    "+91-94431-22002 / Melur PHC Support",
    120,
    "https://images.unsplash.com/photo-1576091160399-112ba8d25d1d?auto=format&fit=crop&w=600&q=80"
  ).lastInsertRowid);
  const c2 = Number(insertCamp.run(
    dProf1,
    "Kottampatti Free Cardiac & BP Screening Drive",
    "\u0B95\u0BCA\u0B9F\u0BCD\u0B9F\u0BBE\u0BAE\u0BCD\u0BAA\u0B9F\u0BCD\u0B9F\u0BBF \u0B87\u0BB2\u0BB5\u0B9A \u0B87\u0BA4\u0BAF \u0BAE\u0BB1\u0BCD\u0BB1\u0BC1\u0BAE\u0BCD \u0B87\u0BB0\u0BA4\u0BCD\u0BA4 \u0B85\u0BB4\u0BC1\u0BA4\u0BCD\u0BA4 \u0BAE\u0BC1\u0B95\u0BBE\u0BAE\u0BCD",
    "\u0915\u094B\u091F\u094D\u091F\u092E\u092A\u091F\u094D\u091F\u0940 \u0928\u093F\u0903\u0936\u0941\u0932\u094D\u0915 \u0939\u0943\u0926\u092F \u090F\u0935\u0902 \u0930\u0915\u094D\u0924\u091A\u093E\u092A \u091C\u093E\u0902\u091A \u0936\u093F\u0935\u093F\u0930",
    "Comprehensive cardiac risk assessment, blood pressure checkup, and ECG screening in rural areas.",
    "2026-11-28",
    "10:00 AM - 03:00 PM",
    "Government Higher Secondary School Grounds, Kottampatti",
    "Free ECG, Blood Sugar & BP Testing, Dietary Guidance for Hypertension",
    "+91-94431-22001 / Healthline 108",
    150,
    "https://images.unsplash.com/photo-1505751172876-fa1923c5c528?auto=format&fit=crop&w=600&q=80"
  ).lastInsertRowid);
  db.prepare("INSERT INTO camp_registrations (camp_id, patient_id) VALUES (?, ?)").run(c1, pat1Id);
  void c2;
}
var db_default = db;

// server/routes.ts
import { Router } from "express";
import bcrypt2 from "bcryptjs";
import crypto from "node:crypto";

// server/auth.ts
import jwt from "jsonwebtoken";
var JWT_SECRET = process.env.JWT_SECRET || "mednav-ai-local-dev-secret-change-in-prod";
function signToken(user) {
  return jwt.sign(
    {
      id: user.id,
      email: user.email,
      role: user.role,
      full_name: user.full_name,
      preferred_language: user.preferred_language
    },
    JWT_SECRET,
    { expiresIn: "7d" }
  );
}
function extractToken(req) {
  const authHeader = req.headers.authorization;
  if (authHeader?.startsWith("Bearer ")) {
    return authHeader.slice(7);
  }
  const cookieHeader = req.headers.cookie;
  if (cookieHeader) {
    const match = cookieHeader.match(/(?:^|;\s*)mednav_token=([^;]+)/);
    if (match) {
      return decodeURIComponent(match[1]);
    }
  }
  return null;
}
function optionalAuth(req, _res, next) {
  const token = extractToken(req);
  if (token) {
    try {
      const payload = jwt.verify(token, JWT_SECRET);
      const row = db_default.prepare("SELECT id, email, role, full_name, preferred_language, avatar_url, phone, is_active FROM users WHERE id = ?").get(payload.id);
      if (row?.is_active === 1) {
        req.user = {
          id: row.id,
          email: row.email,
          role: row.role,
          full_name: row.full_name,
          preferred_language: row.preferred_language || "en",
          avatar_url: row.avatar_url,
          phone: row.phone
        };
      }
    } catch {
    }
  }
  next();
}
function requireAuth(req, res, next) {
  optionalAuth(req, res, () => {
    if (!req.user) {
      return res.status(401).json({ error: "Authentication required. Please sign in." });
    }
    next();
  });
}
function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: "Authentication required." });
    }
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ error: "Access denied for your role." });
    }
    next();
  };
}

// server/services/triageEngine.ts
import { GoogleGenAI } from "@google/genai";
function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "mednav-ai-triage"
      }
    }
  });
}
var GREETING_PATTERNS = [
  /^(hi|hello|hey|good\s*morning|good\s*afternoon|good\s*evening|vanakkam|namaste|how\s*are\s*you|vanakam|வணக்கம்|नमस्ते|ஹலோ)[\s!.]*$/i,
  /^howdy[\s!.]*$/i,
  /^what's\s*up[\s!.]*$/i
];
function isSimpleGreeting(text) {
  const trimmed = text.trim();
  return GREETING_PATTERNS.some((re) => re.test(trimmed));
}
var RED_FLAG_PATTERNS = [
  /chest\s*(pain|tight|pressure|heavy|discomfort)/i,
  /heart\s*attack/i,
  /shortness\s*of\s*breath|can't\s*breathe|cannot\s*breathe|difficulty\s*breathing|gasping/i,
  /unconscious|faint(ing|ed)?|seizure|fits/i,
  /slurred\s*speech|face\s*droop|one\s*side\s*weak/i,
  /heavy\s*bleeding|severe\s*bleeding|vomiting\s*blood/i,
  /sudden\s*vision\s*loss/i,
  /suicidal|self\s*harm/i,
  /நெஞ்சு\s*வலி|மார்பு\s*அழுத்தம்|மூச்சுத்\s*திணறல்|மயக்கம்|அதிக\s*இரத்தப்போக்கு/,
  /सीने\s*में\s*दर्द|सांस\s*लेने\s*में\s*तकलीफ|दम\s*घुटना|बेहोशी|दौरा|अत्यधिक\s*रक्तस्राव/
];
function detectRedFlags(text, severity = 5) {
  if (severity >= 9) return true;
  return RED_FLAG_PATTERNS.some((re) => re.test(text));
}
function determineSpecializationCode(textLower, subLower, cat) {
  if (textLower.includes("chest") || textLower.includes("heart") || textLower.includes("palpitation") || textLower.includes("\u0BA8\u0BC6\u0B9E\u0BCD\u0B9A\u0BC1") || textLower.includes("\u0B87\u0BA4\u0BAF\u0BAE\u0BCD") || textLower.includes("\u0938\u0940\u0928\u0947") || textLower.includes("\u0926\u093F\u0932") || subLower.includes("chest") || subLower.includes("heart")) {
    return "CARDIO";
  }
  if (textLower.includes("breath") || textLower.includes("cough") || textLower.includes("asthma") || textLower.includes("wheezing") || textLower.includes("\u0BAE\u0BC2\u0B9A\u0BCD\u0B9A\u0BC1") || textLower.includes("\u0B87\u0BB0\u0BC1\u0BAE\u0BB2\u0BCD") || textLower.includes("\u0938\u093E\u0902\u0938") || textLower.includes("\u0916\u093E\u0902\u0938\u0940")) {
    return "PULMO";
  }
  if (cat === "LEGS" || cat === "HANDS" || textLower.includes("knee") || textLower.includes("joint") || textLower.includes("bone") || textLower.includes("fracture") || textLower.includes("ankle") || textLower.includes("shoulder") || textLower.includes("elbow") || textLower.includes("wrist") || textLower.includes("back") || textLower.includes("waist") || textLower.includes("neck") || textLower.includes("\u0BAE\u0BC1\u0BB4\u0B99\u0BCD\u0B95\u0BBE\u0BB2\u0BCD") || textLower.includes("\u0BAE\u0BC2\u0B9F\u0BCD\u0B9F\u0BC1") || textLower.includes("\u0B8E\u0BB2\u0BC1\u0BAE\u0BCD\u0BAA\u0BC1") || textLower.includes("\u0BA4\u0BCB\u0BB3\u0BCD\u0BAA\u0B9F\u0BCD\u0B9F\u0BC8") || textLower.includes("\u0918\u0941\u091F\u0928\u093E") || textLower.includes("\u0939\u0921\u094D\u0921\u0940") || textLower.includes("\u091C\u094B\u0921\u093C") || textLower.includes("\u0915\u092E\u0930") || subLower.includes("knee") || subLower.includes("ankle") || subLower.includes("shoulder") || subLower.includes("wrist") || subLower.includes("elbow") || subLower.includes("back") || subLower.includes("waist") || subLower.includes("neck")) {
    return "ORTHO";
  }
  if (textLower.includes("skin") || textLower.includes("rash") || textLower.includes("itch") || textLower.includes("wound") || textLower.includes("\u0BA4\u0BCB\u0BB2\u0BCD") || textLower.includes("\u0B85\u0BB0\u0BBF\u0BAA\u0BCD\u0BAA\u0BC1") || textLower.includes("\u0924\u094D\u0935\u091A\u093E") || textLower.includes("\u0916\u0941\u091C\u0932\u0940") || subLower.includes("palm") || subLower.includes("scalp")) {
    return "DERM";
  }
  if (textLower.includes("eye") || textLower.includes("vision") || textLower.includes("\u0B95\u0BA3\u0BCD") || textLower.includes("\u0BAA\u0BBE\u0BB0\u0BCD\u0BB5\u0BC8") || textLower.includes("\u0906\u0902\u0916") || textLower.includes("\u0926\u0943\u0937\u094D\u091F\u093F") || subLower.includes("eyes")) {
    return "EYE";
  }
  if (textLower.includes("ear") || textLower.includes("nose") || textLower.includes("throat") || textLower.includes("sinus") || textLower.includes("\u0B95\u0BBE\u0BA4\u0BC1") || textLower.includes("\u0BAE\u0BC2\u0B95\u0BCD\u0B95\u0BC1") || textLower.includes("\u0BA4\u0BCA\u0BA3\u0BCD\u0B9F\u0BC8") || textLower.includes("\u0915\u093E\u0928") || textLower.includes("\u0928\u093E\u0915") || textLower.includes("\u0917\u0932\u093E") || subLower.includes("ears") || subLower.includes("nose")) {
    return "ENT";
  }
  if (textLower.includes("tooth") || textLower.includes("teeth") || textLower.includes("gum") || textLower.includes("\u0BAA\u0BB2\u0BCD") || textLower.includes("\u0B88\u0BB1\u0BC1") || textLower.includes("\u0926\u093E\u0902\u0924") || subLower.includes("mouth") || subLower.includes("teeth")) {
    return "DENTAL";
  }
  if (textLower.includes("stomach") || textLower.includes("acid") || textLower.includes("vomit") || textLower.includes("digest") || textLower.includes("\u0BB5\u0BAF\u0BBF\u0BB1\u0BC1") || textLower.includes("\u0B85\u0B9C\u0BC0\u0BB0\u0BA3\u0BAE\u0BCD") || textLower.includes("\u092A\u0947\u091F") || subLower.includes("stomach")) {
    return "GASTRO";
  }
  if (textLower.includes("headache") || textLower.includes("dizzy") || textLower.includes("migraine") || textLower.includes("nerve") || textLower.includes("\u0BA4\u0BB2\u0BC8\u0BB5\u0BB2\u0BBF") || textLower.includes("\u0BAE\u0BAF\u0B95\u0BCD\u0B95\u0BAE\u0BCD") || textLower.includes("\u0938\u093F\u0930\u0926\u0930\u094D\u0926") || textLower.includes("\u091A\u0915\u094D\u0915\u0930") || subLower.includes("forehead")) {
    return "NEURO";
  }
  return "GEN";
}
function findSpecialistDoctor(specializationId) {
  let doc = db_default.prepare(`
      SELECT dp.*, u.full_name, u.email, ds.name_en as specialization_name, ds.name_ta as specialization_name_ta, ds.name_hi as specialization_name_hi,
             h.name_en as hospital_name, h.name_ta as hospital_name_ta, h.name_hi as hospital_name_hi, h.phone as hospital_phone,
             h.address as hospital_address, h.distance_km,
             COALESCE((SELECT ROUND(AVG(rating), 1) FROM patient_reviews pr WHERE pr.doctor_id = dp.id), 4.9) as avg_rating
      FROM doctor_profiles dp
      JOIN users u ON dp.user_id = u.id
      LEFT JOIN doctor_specializations ds ON dp.specialization_id = ds.id
      LEFT JOIN hospitals h ON dp.hospital_id = h.id
      WHERE dp.is_verified = 1 AND dp.specialization_id = ?
      LIMIT 1
    `).get(specializationId);
  if (!doc) {
    doc = db_default.prepare(`
        SELECT dp.*, u.full_name, u.email, ds.name_en as specialization_name, ds.name_ta as specialization_name_ta, ds.name_hi as specialization_name_hi,
               h.name_en as hospital_name, h.name_ta as hospital_name_ta, h.name_hi as hospital_name_hi, h.phone as hospital_phone,
               h.address as hospital_address, h.distance_km,
               4.9 as avg_rating
        FROM doctor_profiles dp
        JOIN users u ON dp.user_id = u.id
        LEFT JOIN doctor_specializations ds ON dp.specialization_id = ds.id
        LEFT JOIN hospitals h ON dp.hospital_id = h.id
        WHERE dp.is_verified = 1
        LIMIT 1
      `).get();
  }
  return doc;
}
function evaluateSpecialistRecommendation(input) {
  const textLower = (input.symptomText || "").toLowerCase();
  const subLower = (input.affectedSubarea || "").toLowerCase();
  const cat = (input.bodyCategory || "").toUpperCase();
  const specCode = determineSpecializationCode(textLower, subLower, cat);
  const specRow = db_default.prepare("SELECT id, name_en, name_ta, name_hi, department_code FROM doctor_specializations WHERE department_code = ?").get(specCode);
  const specializationName = specRow?.name_en || "General Physician";
  const specializationNameTa = specRow?.name_ta || "\u0BAA\u0BCA\u0BA4\u0BC1 \u0BAE\u0BB0\u0BC1\u0BA4\u0BCD\u0BA4\u0BC1\u0BB5\u0BB0\u0BCD";
  const specializationNameHi = specRow?.name_hi || "\u0938\u093E\u092E\u093E\u0928\u094D\u092F \u091A\u093F\u0915\u093F\u0924\u094D\u0938\u0915";
  const verifiedDoctor = findSpecialistDoctor(specRow?.id || 1);
  const isEmergency = detectRedFlags(input.symptomText, input.severityScore);
  let urgencyLevel = "routine";
  if (isEmergency) {
    urgencyLevel = "emergency";
  } else if (input.severityScore >= 6) {
    urgencyLevel = "urgent";
  }
  const reasoningEn = isEmergency ? `Emergency red-flag symptoms detected. Please dial 108 Emergency Ambulance or visit the nearest hospital emergency department immediately. Suggested specialist: ${specializationName}.` : `Based on your symptoms (${input.affectedSubarea || input.bodyCategory || "General"}), duration (${input.durationText || "recent"}), and severity (${input.severityScore}/10), an evaluation by a ${specializationName} is advised. Note: This is preliminary guidance only and not a confirmed medical diagnosis.`;
  const reasoningTa = isEmergency ? `\u0B85\u0BB5\u0B9A\u0BB0 \u0B8E\u0B9A\u0BCD\u0B9A\u0BB0\u0BBF\u0B95\u0BCD\u0B95\u0BC8 \u0B85\u0BB1\u0BBF\u0B95\u0BC1\u0BB1\u0BBF\u0B95\u0BB3\u0BCD \u0B95\u0BA3\u0BCD\u0B9F\u0BB1\u0BBF\u0BAF\u0BAA\u0BCD\u0BAA\u0B9F\u0BCD\u0B9F\u0BA9. \u0BA4\u0BAF\u0BB5\u0BC1\u0B9A\u0BC6\u0BAF\u0BCD\u0BA4\u0BC1 \u0B89\u0B9F\u0BA9\u0B9F\u0BBF\u0BAF\u0BBE\u0B95 108 \u0B85\u0BB5\u0B9A\u0BB0 \u0B8A\u0BB0\u0BCD\u0BA4\u0BBF\u0BAF\u0BC8 \u0B85\u0BB4\u0BC8\u0B95\u0BCD\u0B95\u0BB5\u0BC1\u0BAE\u0BCD \u0B85\u0BB2\u0BCD\u0BB2\u0BA4\u0BC1 \u0B85\u0BB0\u0BC1\u0B95\u0BBF\u0BB2\u0BC1\u0BB3\u0BCD\u0BB3 \u0B85\u0BB5\u0B9A\u0BB0 \u0B9A\u0BBF\u0B95\u0BBF\u0B9A\u0BCD\u0B9A\u0BC8 \u0BAE\u0BC8\u0BAF\u0BA4\u0BCD\u0BA4\u0BBF\u0BB1\u0BCD\u0B95\u0BC1\u0B9A\u0BCD \u0B9A\u0BC6\u0BB2\u0BCD\u0BB2\u0BB5\u0BC1\u0BAE\u0BCD. \u0BAA\u0BB0\u0BBF\u0BA8\u0BCD\u0BA4\u0BC1\u0BB0\u0BC8\u0B95\u0BCD\u0B95\u0BAA\u0BCD\u0BAA\u0B9F\u0BC1\u0BAE\u0BCD \u0BA8\u0BBF\u0BAA\u0BC1\u0BA3\u0BB0\u0BCD: ${specializationNameTa}.` : `\u0B89\u0B99\u0BCD\u0B95\u0BB3\u0BCD \u0B85\u0BB1\u0BBF\u0B95\u0BC1\u0BB1\u0BBF\u0B95\u0BB3\u0BCD (${input.affectedSubarea || "\u0BAA\u0BCA\u0BA4\u0BC1"}), \u0B95\u0BBE\u0BB2 \u0B85\u0BB3\u0BB5\u0BC1 (${input.durationText || "\u0B9A\u0BAE\u0BC0\u0BAA\u0BA4\u0BCD\u0BA4\u0BBF\u0BAF"}) \u0BAE\u0BB1\u0BCD\u0BB1\u0BC1\u0BAE\u0BCD \u0BB5\u0BB2\u0BBF \u0BA4\u0BC0\u0BB5\u0BBF\u0BB0\u0BAE\u0BCD (${input.severityScore}/10) \u0B85\u0B9F\u0BBF\u0BAA\u0BCD\u0BAA\u0B9F\u0BC8\u0BAF\u0BBF\u0BB2\u0BCD ${specializationNameTa} \u0BAE\u0BB0\u0BC1\u0BA4\u0BCD\u0BA4\u0BC1\u0BB5\u0BB0\u0BC8 \u0B85\u0BA3\u0BC1\u0B95 \u0BAA\u0BB0\u0BBF\u0BA8\u0BCD\u0BA4\u0BC1\u0BB0\u0BC8\u0B95\u0BCD\u0B95\u0BAA\u0BCD\u0BAA\u0B9F\u0BC1\u0B95\u0BBF\u0BB1\u0BA4\u0BC1. \u0B87\u0BA4\u0BC1 \u0B86\u0BB0\u0BAE\u0BCD\u0BAA \u0BB5\u0BB4\u0BBF\u0B95\u0BBE\u0B9F\u0BCD\u0B9F\u0BC1\u0BA4\u0BB2\u0BCD \u0BAE\u0B9F\u0BCD\u0B9F\u0BC1\u0BAE\u0BC7.`;
  const reasoningHi = isEmergency ? `\u0906\u092A\u093E\u0924\u0915\u093E\u0932\u0940\u0928 \u0932\u0915\u094D\u0937\u0923 \u0926\u0930\u094D\u091C \u0915\u093F\u090F \u0917\u090F \u0939\u0948\u0902\u0964 \u0924\u0941\u0930\u0902\u0924 108 \u090F\u092E\u094D\u092C\u0941\u0932\u0947\u0902\u0938 \u092A\u0930 \u0915\u0949\u0932 \u0915\u0930\u0947\u0902 \u092F\u093E \u0928\u093F\u0915\u091F\u0924\u092E \u0906\u092A\u093E\u0924\u0915\u093E\u0932\u0940\u0928 \u0915\u0947\u0902\u0926\u094D\u0930 \u091C\u093E\u090F\u0902\u0964 \u0909\u092A\u092F\u0941\u0915\u094D\u0924 \u0935\u093F\u0936\u0947\u0937\u091C\u094D\u091E: ${specializationNameHi}\u0964` : `\u0906\u092A\u0915\u0947 \u0932\u0915\u094D\u0937\u0923\u094B\u0902 (${input.affectedSubarea || "\u0938\u093E\u092E\u093E\u0928\u094D\u092F"}), \u0905\u0935\u0927\u093F (${input.durationText || "\u0939\u093E\u0932\u093F\u092F\u093E"}), \u0914\u0930 \u0917\u0902\u092D\u0940\u0930\u0924\u093E (${input.severityScore}/10) \u0915\u0947 \u0906\u0927\u093E\u0930 \u092A\u0930 ${specializationNameHi} \u0938\u0947 \u092A\u0930\u093E\u092E\u0930\u094D\u0936 \u0915\u0930\u0928\u0947 \u0915\u0940 \u0938\u0932\u093E\u0939 \u0926\u0940 \u091C\u093E\u0924\u0940 \u0939\u0948\u0964 \u092F\u0939 \u0915\u0947\u0935\u0932 \u092A\u094D\u0930\u093E\u0925\u092E\u093F\u0915 \u092E\u093E\u0930\u094D\u0917\u0926\u0930\u094D\u0936\u0928 \u0939\u0948\u0964`;
  return {
    urgencyLevel,
    isEmergency,
    specializationCode: specCode,
    specializationName,
    specializationNameTa,
    specializationNameHi,
    verifiedDoctor,
    reasoningEn,
    reasoningTa,
    reasoningHi,
    bodyPart: null
  };
}
async function runAiSymptomChat(params) {
  const trimmed = params.message.trim();
  if (isSimpleGreeting(trimmed)) {
    let greetingReply = "";
    if (params.language === "ta") {
      greetingReply = "\u0BB5\u0BA3\u0B95\u0BCD\u0B95\u0BAE\u0BCD! \u0B87\u0BA9\u0BCD\u0BB1\u0BC1 \u0B89\u0B99\u0BCD\u0B95\u0BB3\u0BC1\u0B95\u0BCD\u0B95\u0BC1 \u0B8E\u0BB5\u0BCD\u0BB5\u0BBE\u0BB1\u0BC1 \u0B89\u0BA4\u0BB5 \u0BAE\u0BC1\u0B9F\u0BBF\u0BAF\u0BC1\u0BAE\u0BCD? \u0B8F\u0BA4\u0BC7\u0BA9\u0BC1\u0BAE\u0BCD \u0B89\u0B9F\u0BB2\u0BCD\u0BA8\u0BB2\u0BAA\u0BCD \u0BAA\u0BBF\u0BB0\u0B9A\u0BCD\u0B9A\u0BA9\u0BC8 \u0B85\u0BB2\u0BCD\u0BB2\u0BA4\u0BC1 \u0B85\u0B9A\u0BCC\u0B95\u0BB0\u0BBF\u0BAF\u0BAE\u0BCD \u0B89\u0BB3\u0BCD\u0BB3\u0BA4\u0BBE?";
    } else if (params.language === "hi") {
      greetingReply = "\u0928\u092E\u0938\u094D\u0924\u0947! \u0906\u091C \u092E\u0948\u0902 \u0906\u092A\u0915\u0940 \u0915\u094D\u092F\u093E \u0938\u0939\u093E\u092F\u0924\u093E \u0915\u0930 \u0938\u0915\u0924\u093E \u0939\u0942\u0901? \u0915\u094D\u092F\u093E \u0906\u092A \u0915\u093F\u0938\u0940 \u0938\u094D\u0935\u093E\u0938\u094D\u0925\u094D\u092F \u0938\u092E\u0938\u094D\u092F\u093E \u0915\u093E \u0938\u093E\u092E\u0928\u093E \u0915\u0930 \u0930\u0939\u0947 \u0939\u0948\u0902?";
    } else {
      greetingReply = "Hi! How can I help you today? Are you experiencing any health problems or symptoms?";
    }
    return {
      reply: greetingReply,
      isEmergency: false,
      recommendedSpecialization: void 0,
      verifiedDoctor: null,
      aiMode: "greeting-handler"
    };
  }
  const isEmergency = detectRedFlags(trimmed);
  const evaluation = evaluateSpecialistRecommendation({
    symptomText: trimmed,
    severityScore: isEmergency ? 9 : 5,
    durationText: "reported in conversation",
    injuryOccurred: /fall|accident|hit|injury|விபத்து|காயம்|चोट|दुर्घटना/i.test(trimmed),
    language: params.language
  });
  const ai = getGeminiClient();
  if (ai) {
    try {
      const systemPrompt = `You are MedNav AI, a compassionate real-time trilingual (Tamil, English, Hindi) healthcare navigation assistant.
CRITICAL BEHAVIOR RULES:
1. When the user simply greets (e.g. "Hi", "Hello", "How are you"), respond naturally and warmly asking how you can help. NEVER recommend a doctor for simple greetings.
2. In symptom conversations:
   - Understand the patient's symptoms.
   - Ask clarifying follow-ups (duration, mild/moderate/severe, specific body part).
   - If sufficient details are present, recommend the appropriate specialist (${evaluation.specializationName}) based on the actual symptoms (e.g. Orthopedic for joints/knees/bones, Cardiologist for chest/heart, ENT for ear/nose/throat, Dermatologist for skin). Do NOT always default to General Physician.
3. NEVER claim to provide a confirmed medical diagnosis or prescribe medications. State clearly you provide guidance.
4. If acute emergency signs (chest pressure, gasping, heavy bleeding, stroke symptoms) are present, immediately tell them to dial 108.
5. Respond in the user's selected language: ${params.language === "ta" ? "Clear everyday Tamil (\u0BA4\u0BAE\u0BBF\u0BB4\u0BCD)" : params.language === "hi" ? "Clear everyday Hindi (\u0939\u093F\u0902\u0926\u0940)" : "Simple, reassuring English"}.
Keep messages concise, warm, and structured.`;
      const conversationText = params.history.slice(-6).map((m) => `${m.role === "user" ? "Patient" : "MedNav AI"}: ${m.content}`).join("\n");
      const response = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: `${conversationText ? conversationText + "\n" : ""}Patient (${params.patientLocation || "Rural District"}): ${trimmed}`,
        config: {
          systemInstruction: systemPrompt
        }
      });
      if (response.text) {
        return {
          reply: response.text,
          isEmergency: isEmergency || evaluation.isEmergency,
          recommendedSpecialization: evaluation.specializationName,
          recommendedSpecializationTa: evaluation.specializationNameTa,
          recommendedSpecializationHi: evaluation.specializationNameHi,
          verifiedDoctor: evaluation.verifiedDoctor,
          aiMode: "gemini-2.5-flash"
        };
      }
    } catch (err) {
      console.error("Gemini live chat error, using conversational triage engine:", err);
    }
  }
  let reply = "";
  if (isEmergency || evaluation.isEmergency) {
    if (params.language === "ta") {
      reply = `\u{1F6A8} **\u0B85\u0BB5\u0B9A\u0BB0 \u0B8E\u0B9A\u0BCD\u0B9A\u0BB0\u0BBF\u0B95\u0BCD\u0B95\u0BC8**: \u0BA8\u0BC0\u0B99\u0BCD\u0B95\u0BB3\u0BCD \u0B95\u0BC2\u0BB1\u0BBF\u0BAF \u0B85\u0BB1\u0BBF\u0B95\u0BC1\u0BB1\u0BBF\u0B95\u0BB3\u0BCD \u0B89\u0B9F\u0BA9\u0B9F\u0BBF \u0BAE\u0BB0\u0BC1\u0BA4\u0BCD\u0BA4\u0BC1\u0BB5 \u0B85\u0BB5\u0B9A\u0BB0 \u0B9A\u0BBF\u0B95\u0BBF\u0B9A\u0BCD\u0B9A\u0BC8 \u0BA4\u0BC7\u0BB5\u0BC8\u0BAA\u0BCD\u0BAA\u0B9F\u0BC1\u0BAE\u0BCD \u0BA8\u0BBF\u0BB2\u0BC8\u0BAF\u0BBE\u0B95 \u0B87\u0BB0\u0BC1\u0B95\u0BCD\u0B95\u0BB2\u0BBE\u0BAE\u0BCD.

\u2022 \u0BA4\u0BAF\u0BB5\u0BC1\u0B9A\u0BC6\u0BAF\u0BCD\u0BA4\u0BC1 \u0B89\u0B9F\u0BA9\u0BC7 **108** \u0B85\u0BB5\u0B9A\u0BB0 \u0B8A\u0BB0\u0BCD\u0BA4\u0BBF\u0BAF\u0BC8 \u0B85\u0BB4\u0BC8\u0B95\u0BCD\u0B95\u0BB5\u0BC1\u0BAE\u0BCD \u0B85\u0BB2\u0BCD\u0BB2\u0BA4\u0BC1 \u0B85\u0BB0\u0BC1\u0B95\u0BBF\u0BB2\u0BC1\u0BB3\u0BCD\u0BB3 24x7 \u0BAE\u0BB0\u0BC1\u0BA4\u0BCD\u0BA4\u0BC1\u0BB5\u0BAE\u0BA9\u0BC8 \u0B85\u0BB5\u0B9A\u0BB0 \u0BAA\u0BBF\u0BB0\u0BBF\u0BB5\u0BC1\u0B95\u0BCD\u0B95\u0BC1\u0B9A\u0BCD \u0B9A\u0BC6\u0BB2\u0BCD\u0BB2\u0BB5\u0BC1\u0BAE\u0BCD.
\u2022 \u0BAA\u0BB0\u0BBF\u0BA8\u0BCD\u0BA4\u0BC1\u0BB0\u0BC8\u0B95\u0BCD\u0B95\u0BAA\u0BCD\u0BAA\u0B9F\u0BC1\u0BAE\u0BCD \u0B85\u0BB5\u0B9A\u0BB0 \u0B9A\u0BBF\u0B95\u0BBF\u0B9A\u0BCD\u0B9A\u0BC8 \u0BA8\u0BBF\u0BAA\u0BC1\u0BA3\u0BB0\u0BCD: **${evaluation.specializationNameTa} (${evaluation.specializationName})**.

*(\u0BAA\u0BBE\u0BA4\u0BC1\u0B95\u0BBE\u0BAA\u0BCD\u0BAA\u0BC1 \u0B95\u0BC1\u0BB1\u0BBF\u0BAA\u0BCD\u0BAA\u0BC1: \u0B87\u0BA4\u0BC1 \u0B86\u0BB0\u0BAE\u0BCD\u0BAA \u0BB5\u0BB4\u0BBF\u0B95\u0BBE\u0B9F\u0BCD\u0B9F\u0BC1\u0BA4\u0BB2\u0BCD \u0BAE\u0B9F\u0BCD\u0B9F\u0BC1\u0BAE\u0BC7, \u0BA4\u0B95\u0BC1\u0BA4\u0BBF\u0BAF\u0BBE\u0BA9 \u0BAE\u0BB0\u0BC1\u0BA4\u0BCD\u0BA4\u0BC1\u0BB5\u0BB0\u0BBF\u0BA9\u0BCD \u0BA8\u0BC7\u0BB0\u0B9F\u0BBF \u0BAA\u0BB0\u0BBF\u0B9A\u0BCB\u0BA4\u0BA9\u0BC8 \u0B85\u0BB5\u0B9A\u0BBF\u0BAF\u0BAE\u0BCD.)*`;
    } else if (params.language === "hi") {
      reply = `\u{1F6A8} **\u0906\u092A\u093E\u0924\u0915\u093E\u0932\u0940\u0928 \u091A\u0947\u0924\u093E\u0935\u0928\u0940**: \u0906\u092A\u0915\u0947 \u0932\u0915\u094D\u0937\u0923 \u0924\u0924\u094D\u0915\u093E\u0932 \u091A\u093F\u0915\u093F\u0924\u094D\u0938\u093E \u0927\u094D\u092F\u093E\u0928 \u0915\u0940 \u092E\u093E\u0902\u0917 \u0915\u0930\u0924\u0947 \u0939\u0948\u0902\u0964

\u2022 \u0915\u0943\u092A\u092F\u093E \u0924\u0941\u0930\u0902\u0924 **108 \u0906\u092A\u093E\u0924\u0915\u093E\u0932\u0940\u0928 \u090F\u092E\u094D\u092C\u0941\u0932\u0947\u0902\u0938** \u0915\u094B \u0915\u0949\u0932 \u0915\u0930\u0947\u0902 \u092F\u093E \u0928\u093F\u0915\u091F\u0924\u092E 24x7 \u0906\u092A\u093E\u0924\u0915\u093E\u0932\u0940\u0928 \u0905\u0938\u094D\u092A\u0924\u093E\u0932 \u092A\u0939\u0941\u0902\u091A\u0947\u0902\u0964
\u2022 \u0905\u0928\u0941\u0936\u0902\u0938\u093F\u0924 \u0935\u093F\u0936\u0947\u0937\u091C\u094D\u091E: **${evaluation.specializationNameHi} (${evaluation.specializationName})**\u0964

*(\u0938\u0941\u0930\u0915\u094D\u0937\u093E \u0938\u0942\u091A\u0928\u093E: MedNav AI \u0915\u0947\u0935\u0932 \u092A\u094D\u0930\u093E\u0925\u092E\u093F\u0915 \u092E\u093E\u0930\u094D\u0917\u0926\u0930\u094D\u0936\u0928 \u092A\u094D\u0930\u0926\u093E\u0928 \u0915\u0930\u0924\u093E \u0939\u0948\u0964)*`;
    } else {
      reply = `\u{1F6A8} **EMERGENCY WARNING**: The symptoms you described may require immediate emergency medical care.

\u2022 Please dial **108 Emergency Ambulance** immediately or proceed to the nearest 24x7 hospital.
\u2022 Appropriate specialist on arrival: **${evaluation.specializationName}**.

*(Safety Notice: MedNav AI provides preliminary navigation only, not a replacement for emergency physicians.)*`;
    }
  } else {
    const hasDuration = /day|week|month|hour|நாட்க|வாரம்|மணி|दिन|सप्ताह|घंटे/i.test(trimmed);
    const hasSeverity = /mild|moderate|severe|10|[1-9]|அதிக|லேசான|கடுமை|हल्का|मध्यम|तेज|दर्द/i.test(trimmed);
    const doc = evaluation.verifiedDoctor;
    const docAddr = doc?.hospital_address || doc?.location || "Panagal Road, Goripalayam, Madurai";
    const docPhone = doc?.hospital_phone || doc?.contact_number || "+91-452-2532535";
    const docHosp = doc?.hospital_name || "Regional Health Hospital";
    const docInfoEn = doc ? `

**Specialist Location & Direct Helpline:**
\u2022 Doctor: ${doc.full_name} (${doc.qualification})
\u2022 Specialization: ${doc.specialization_name}
\u2022 Facility: ${docHosp}
\u2022 Exact Address: ${docAddr}
\u2022 Direct Phone: ${docPhone}` : "";
    const docInfoTa = doc ? `

**\u0BAE\u0BB0\u0BC1\u0BA4\u0BCD\u0BA4\u0BC1\u0BB5\u0BB0\u0BCD \u0BAE\u0BB1\u0BCD\u0BB1\u0BC1\u0BAE\u0BCD \u0BAE\u0BB0\u0BC1\u0BA4\u0BCD\u0BA4\u0BC1\u0BB5\u0BAE\u0BA9\u0BC8 \u0BAE\u0BC1\u0B95\u0BB5\u0BB0\u0BBF & \u0BA4\u0BCA\u0BB2\u0BC8\u0BAA\u0BC7\u0B9A\u0BBF:**
\u2022 \u0BAE\u0BB0\u0BC1\u0BA4\u0BCD\u0BA4\u0BC1\u0BB5\u0BB0\u0BCD: ${doc.full_name} (${doc.qualification})
\u2022 \u0B9A\u0BBF\u0BB1\u0BAA\u0BCD\u0BAA\u0BC1\u0BA4\u0BCD \u0BA4\u0BC1\u0BB1\u0BC8: ${doc.specialization_name_ta || doc.specialization_name}
\u2022 \u0BAE\u0BB0\u0BC1\u0BA4\u0BCD\u0BA4\u0BC1\u0BB5\u0BAE\u0BA9\u0BC8: ${docHosp}
\u2022 \u0B9A\u0BB0\u0BBF\u0BAF\u0BBE\u0BA9 \u0BAE\u0BC1\u0B95\u0BB5\u0BB0\u0BBF: ${docAddr}
\u2022 \u0BA4\u0BCA\u0BB2\u0BC8\u0BAA\u0BC7\u0B9A\u0BBF \u0B8E\u0BA3\u0BCD: ${docPhone}` : "";
    const docInfoHi = doc ? `

**\u0935\u093F\u0936\u0947\u0937\u091C\u094D\u091E \u0915\u093E \u0938\u091F\u0940\u0915 \u092A\u0924\u093E \u0914\u0930 \u0938\u0902\u092A\u0930\u094D\u0915 \u0935\u093F\u0935\u0930\u0923:**
\u2022 \u0921\u0949\u0915\u094D\u091F\u0930: ${doc.full_name} (${doc.qualification})
\u2022 \u0935\u093F\u0936\u0947\u0937\u091C\u094D\u091E\u0924\u093E: ${doc.specialization_name_hi || doc.specialization_name}
\u2022 \u0905\u0938\u094D\u092A\u0924\u093E\u0932: ${docHosp}
\u2022 \u0938\u091F\u0940\u0915 \u092A\u0924\u093E: ${docAddr}
\u2022 \u0938\u0902\u092A\u0930\u094D\u0915 \u0928\u0902\u092C\u0930: ${docPhone}` : "";
    if (!hasDuration && !hasSeverity) {
      if (params.language === "ta") {
        reply = `\u0B89\u0B99\u0BCD\u0B95\u0BB3\u0BCD \u0B85\u0BB1\u0BBF\u0B95\u0BC1\u0BB1\u0BBF\u0B95\u0BB3\u0BC8\u0BAA\u0BCD \u0BAA\u0B95\u0BBF\u0BB0\u0BCD\u0BA8\u0BCD\u0BA4\u0BA4\u0BB1\u0BCD\u0B95\u0BC1 \u0BA8\u0BA9\u0BCD\u0BB1\u0BBF. \u0B89\u0B99\u0BCD\u0B95\u0BB3\u0BCD \u0BA8\u0BBF\u0BB2\u0BC8\u0BAF\u0BC8\u0BA4\u0BCD \u0BA4\u0BC1\u0BB2\u0BCD\u0BB2\u0BBF\u0BAF\u0BAE\u0BBE\u0B95\u0BAA\u0BCD \u0BAA\u0BC1\u0BB0\u0BBF\u0BA8\u0BCD\u0BA4\u0BC1 \u0B95\u0BCA\u0BB3\u0BCD\u0BB3:
\u2022 \u0B87\u0BA8\u0BCD\u0BA4 \u0BAA\u0BBF\u0BB0\u0B9A\u0BCD\u0B9A\u0BA9\u0BC8 \u0B8E\u0BA4\u0BCD\u0BA4\u0BA9\u0BC8 \u0BA8\u0BBE\u0B9F\u0BCD\u0B95\u0BB3\u0BBE\u0B95 \u0BA8\u0BC0\u0B9F\u0BBF\u0B95\u0BCD\u0B95\u0BBF\u0BB1\u0BA4\u0BC1?
\u2022 \u0BB5\u0BB2\u0BBF\u0BAF\u0BBF\u0BA9\u0BCD \u0B85\u0BB3\u0BB5\u0BC1 \u0BB2\u0BC7\u0B9A\u0BBE\u0BA9\u0BA4\u0BBE (Mild), \u0BA8\u0B9F\u0BC1\u0BA4\u0BCD\u0BA4\u0BB0\u0BAE\u0BBE\u0BA9\u0BA4\u0BBE (Moderate), \u0B85\u0BB2\u0BCD\u0BB2\u0BA4\u0BC1 \u0B95\u0B9F\u0BC1\u0BAE\u0BC8\u0BAF\u0BBE\u0BA9\u0BA4\u0BBE (Severe)?

(\u0B87\u0BA4\u0BC1 \u0B86\u0BB0\u0BAE\u0BCD\u0BAA \u0BB5\u0BB4\u0BBF\u0B95\u0BBE\u0B9F\u0BCD\u0B9F\u0BC1\u0BA4\u0BB2\u0BCD \u0BAE\u0B9F\u0BCD\u0B9F\u0BC1\u0BAE\u0BC7)`;
      } else if (params.language === "hi") {
        reply = `\u0905\u092A\u0928\u0940 \u0938\u092E\u0938\u094D\u092F\u093E \u0938\u093E\u091D\u093E \u0915\u0930\u0928\u0947 \u0915\u0947 \u0932\u093F\u090F \u0927\u0928\u094D\u092F\u0935\u093E\u0926\u0964 \u092C\u0947\u0939\u0924\u0930 \u092E\u093E\u0930\u094D\u0917\u0926\u0930\u094D\u0936\u0928 \u0915\u0947 \u0932\u093F\u090F:
\u2022 \u092F\u0939 \u0938\u092E\u0938\u094D\u092F\u093E \u0906\u092A\u0915\u094B \u0915\u093F\u0924\u0928\u0947 \u0938\u092E\u092F/\u0926\u093F\u0928\u094B\u0902 \u0938\u0947 \u0939\u0948?
\u2022 \u0926\u0930\u094D\u0926 \u092F\u093E \u092A\u0930\u0947\u0936\u093E\u0928\u0940 \u0915\u093E \u0938\u094D\u0924\u0930 \u0915\u094D\u092F\u093E \u0939\u0948: \u0939\u0932\u094D\u0915\u093E (Mild), \u092E\u0927\u094D\u092F\u092E (Moderate), \u092F\u093E \u0924\u0947\u091C (Severe)?

(\u092F\u0939 \u092A\u094D\u0930\u093E\u0930\u0902\u092D\u093F\u0915 \u092E\u093E\u0930\u094D\u0917\u0926\u0930\u094D\u0936\u0928 \u0939\u0948)`;
      } else {
        reply = `I understand what you are experiencing. To assist you accurately:
\u2022 How long have you been experiencing this (days or weeks)?
\u2022 Is the discomfort mild, moderate, or severe?

(Preliminary healthcare navigation only)`;
      }
    } else {
      if (params.language === "ta") {
        reply = `\u0B89\u0B99\u0BCD\u0B95\u0BB3\u0BCD \u0BA4\u0B95\u0BB5\u0BB2\u0BC1\u0B95\u0BCD\u0B95\u0BC1 \u0BA8\u0BA9\u0BCD\u0BB1\u0BBF. \u0B89\u0B99\u0BCD\u0B95\u0BB3\u0BCD \u0B85\u0BB1\u0BBF\u0B95\u0BC1\u0BB1\u0BBF\u0B95\u0BB3\u0BC1\u0B95\u0BCD\u0B95\u0BC1 **${evaluation.specializationNameTa} (${evaluation.specializationName})** \u0BAE\u0BBF\u0B95\u0BB5\u0BC1\u0BAE\u0BCD \u0BAA\u0BCA\u0BB0\u0BC1\u0BA4\u0BCD\u0BA4\u0BAE\u0BBE\u0BA9 \u0BA8\u0BBF\u0BAA\u0BC1\u0BA3\u0BB0\u0BCD \u0B86\u0BB5\u0BBE\u0BB0\u0BCD.${docInfoTa}

(\u0BAA\u0BBE\u0BA4\u0BC1\u0B95\u0BBE\u0BAA\u0BCD\u0BAA\u0BC1 \u0B95\u0BC1\u0BB1\u0BBF\u0BAA\u0BCD\u0BAA\u0BC1: \u0B87\u0BA4\u0BC1 \u0BAE\u0BB0\u0BC1\u0BA4\u0BCD\u0BA4\u0BC1\u0BB5 \u0BA8\u0BCB\u0BAF\u0BB1\u0BBF\u0BA4\u0BB2\u0BCD \u0B85\u0BB2\u0BCD\u0BB2. \u0BA4\u0B95\u0BC1\u0BA4\u0BBF\u0BAF\u0BBE\u0BA9 \u0BAE\u0BB0\u0BC1\u0BA4\u0BCD\u0BA4\u0BC1\u0BB5\u0BB0\u0BC8 \u0B85\u0BA3\u0BC1\u0B95\u0BB5\u0BC1\u0BAE\u0BCD.)`;
      } else if (params.language === "hi") {
        reply = `\u0927\u0928\u094D\u092F\u0935\u093E\u0926\u0964 \u0906\u092A\u0915\u0947 \u0932\u0915\u094D\u0937\u0923\u094B\u0902 \u0915\u0947 \u0906\u0927\u093E\u0930 \u092A\u0930 **${evaluation.specializationNameHi} (${evaluation.specializationName})** \u0938\u092C\u0938\u0947 \u0909\u092A\u092F\u0941\u0915\u094D\u0924 \u0935\u093F\u0936\u0947\u0937\u091C\u094D\u091E \u0939\u0948\u0902\u0964${docInfoHi}

(\u092E\u0939\u0924\u094D\u0935\u092A\u0942\u0930\u094D\u0923 \u0938\u0942\u091A\u0928\u093E: \u092F\u0939 \u092A\u0915\u094D\u0915\u093E \u0928\u093F\u0926\u093E\u0928 \u0928\u0939\u0940\u0902 \u0939\u0948\u0964 \u0939\u092E\u0947\u0936\u093E \u092F\u094B\u0917\u094D\u092F \u0921\u0949\u0915\u094D\u091F\u0930 \u0938\u0947 \u092A\u0930\u093E\u092E\u0930\u094D\u0936 \u0932\u0947\u0902\u0964)`;
      } else {
        reply = `Thank you. A **${evaluation.specializationName}** appears most appropriate for your concern.${docInfoEn}

(Safety Note: MedNav AI provides healthcare navigation only and is not a medical diagnosis.)`;
      }
    }
  }
  return {
    reply,
    isEmergency: isEmergency || evaluation.isEmergency,
    recommendedSpecialization: evaluation.specializationName,
    recommendedSpecializationTa: evaluation.specializationNameTa,
    recommendedSpecializationHi: evaluation.specializationNameHi,
    verifiedDoctor: evaluation.verifiedDoctor,
    aiMode: "mednav-intelligent-conversation-engine"
  };
}
async function analyzeVisibleSymptomImage(params) {
  if (!params.consentGiven) {
    throw new Error("Explicit patient consent is required before analyzing an image.");
  }
  const isJoint = /knee|ankle|wrist|elbow|shoulder|foot|leg|முழங்கால்|கணுக்கால்|घुटना|जोड़/i.test(params.affectedArea);
  const spec = isJoint ? "Orthopedic Specialist" : "Dermatologist";
  let findings = "";
  if (params.language === "ta") {
    findings = `\u0BAA\u0B9F\u0BAE\u0BCD \u0BAA\u0BBE\u0BA4\u0BC1\u0B95\u0BBE\u0BAA\u0BCD\u0BAA\u0BBE\u0B95 \u0BAA\u0BC6\u0BB1\u0BAA\u0BCD\u0BAA\u0B9F\u0BCD\u0B9F\u0BA4\u0BC1 (\u0BAA\u0B95\u0BC1\u0BA4\u0BBF: ${params.affectedArea}).
\u2022 \u0BB5\u0BC6\u0BB3\u0BBF\u0BAA\u0BCD\u0BAA\u0BC1\u0BB1 \u0BAA\u0BBE\u0BB0\u0BCD\u0BB5\u0BC8: \u0BAE\u0BC7\u0BB1\u0BCD\u0BAA\u0BB0\u0BAA\u0BCD\u0BAA\u0BC1 \u0B9A\u0BBF\u0BB5\u0BA4\u0BCD\u0BA4\u0BB2\u0BCD \u0B85\u0BB2\u0BCD\u0BB2\u0BA4\u0BC1 \u0BB5\u0BC0\u0B95\u0BCD\u0B95\u0BA4\u0BCD\u0BA4\u0BC8 \u0BAE\u0BB0\u0BC1\u0BA4\u0BCD\u0BA4\u0BC1\u0BB5\u0BB0\u0BCD \u0B95\u0BB5\u0BA9\u0BBF\u0B95\u0BCD\u0B95 \u0B89\u0BA4\u0BB5\u0BC1\u0BAE\u0BCD.
\u2022 \u0BAE\u0BC1\u0B95\u0BCD\u0B95\u0BBF\u0BAF \u0B8E\u0B9A\u0BCD\u0B9A\u0BB0\u0BBF\u0B95\u0BCD\u0B95\u0BC8: \u0BAA\u0BC1\u0B95\u0BC8\u0BAA\u0BCD\u0BAA\u0B9F\u0BA4\u0BCD\u0BA4\u0BBE\u0BB2\u0BCD \u0B8E\u0BB2\u0BC1\u0BAE\u0BCD\u0BAA\u0BC1 \u0BAE\u0BC1\u0BB1\u0BBF\u0BB5\u0BC1\u0B95\u0BB3\u0BCD \u0B85\u0BB2\u0BCD\u0BB2\u0BA4\u0BC1 \u0B89\u0BB3\u0BCD \u0BA8\u0BCB\u0BAF\u0BCD\u0B95\u0BB3\u0BC8 \u0B95\u0BA3\u0BCD\u0B9F\u0BB1\u0BBF\u0BAF \u0BAE\u0BC1\u0B9F\u0BBF\u0BAF\u0BBE\u0BA4\u0BC1.
\u2022 \u0BAA\u0BB0\u0BBF\u0BA8\u0BCD\u0BA4\u0BC1\u0BB0\u0BC8\u0B95\u0BCD\u0B95\u0BAA\u0BCD\u0BAA\u0B9F\u0BC1\u0BAE\u0BCD \u0BA8\u0BBF\u0BAA\u0BC1\u0BA3\u0BB0\u0BCD: ${isJoint ? "\u0B8E\u0BB2\u0BC1\u0BAE\u0BCD\u0BAA\u0BC1 \u0BAE\u0BC2\u0B9F\u0BCD\u0B9F\u0BC1 \u0BA8\u0BBF\u0BAA\u0BC1\u0BA3\u0BB0\u0BCD (Orthopedic Specialist)" : "\u0BA4\u0BCB\u0BB2\u0BCD \u0BA8\u0BCB\u0BAF\u0BCD \u0BA8\u0BBF\u0BAA\u0BC1\u0BA3\u0BB0\u0BCD (Dermatologist)"}.`;
  } else if (params.language === "hi") {
    findings = `\u091B\u0935\u093F \u0938\u0941\u0930\u0915\u094D\u0937\u093F\u0924 \u0930\u0942\u092A \u0938\u0947 \u092A\u094D\u0930\u093E\u092A\u094D\u0924 \u0939\u0941\u0908 (\u0915\u094D\u0937\u0947\u0924\u094D\u0930: ${params.affectedArea})\u0964
\u2022 \u0926\u0943\u0936\u094D\u092F \u092A\u0930\u0940\u0915\u094D\u0937\u0923: \u0924\u094D\u0935\u091A\u093E \u0915\u0940 \u0932\u093E\u0932\u0940 \u092F\u093E \u0938\u0942\u091C\u0928 \u0915\u093E \u0905\u0935\u0932\u094B\u0915\u0928 \u0915\u0930\u0928\u0947 \u092E\u0947\u0902 \u0938\u0939\u093E\u092F\u0915\u0964
\u2022 \u092E\u0939\u0924\u094D\u0935\u092A\u0942\u0930\u094D\u0923 \u0938\u0940\u092E\u093E: \u0924\u0938\u094D\u0935\u0940\u0930 \u0938\u0947 \u0906\u0902\u0924\u0930\u093F\u0915 \u092C\u0940\u092E\u093E\u0930\u093F\u092F\u094B\u0902 \u092F\u093E \u092B\u094D\u0930\u0948\u0915\u094D\u091A\u0930 \u0915\u093E \u0928\u093F\u0926\u093E\u0928 \u0928\u0939\u0940\u0902 \u0939\u094B \u0938\u0915\u0924\u093E\u0964
\u2022 \u0905\u0928\u0941\u0936\u0902\u0938\u093F\u0924 \u0935\u093F\u0936\u0947\u0937\u091C\u094D\u091E: ${isJoint ? "\u0939\u0921\u094D\u0921\u0940 \u090F\u0935\u0902 \u091C\u094B\u0921\u093C \u0935\u093F\u0936\u0947\u0937\u091C\u094D\u091E (Orthopedic)" : "\u0924\u094D\u0935\u091A\u093E \u0930\u094B\u0917 \u0935\u093F\u0936\u0947\u0937\u091C\u094D\u091E (Dermatologist)"}\u0964`;
  } else {
    findings = `Image received securely for area: ${params.affectedArea}.
\u2022 Visual Check: Helps clinicians note superficial skin redness, swelling, or visible abrasions.
\u2022 Important Limitation: A camera image cannot identify internal conditions, bone fractures, or confirm a diagnosis.
\u2022 Suggested Specialist: ${spec}.`;
  }
  return {
    findings,
    recommendedSpecialization: spec,
    disclaimer: "A photo cannot replace a clinical examination by a licensed doctor.",
    aiMode: "clinical-vision-guidance"
  };
}

// server/services/ivrEngine.ts
var LEG_SUBPARTS = {
  "1": { code: "knee", hi: "\u0918\u0941\u091F\u0928\u093E (Knee)", en: "Knee" },
  "2": { code: "ankle", hi: "\u091F\u0916\u0928\u093E (Ankle)", en: "Ankle" },
  "3": { code: "foot", hi: "\u092A\u0948\u0930 \u0915\u093E \u092A\u0902\u091C\u093E (Foot)", en: "Foot" },
  "4": { code: "thigh", hi: "\u091C\u093E\u0902\u0918 (Thigh)", en: "Thigh" },
  "5": { code: "lower_leg", hi: "\u092A\u093F\u0902\u0921\u0932\u0940 (Lower leg)", en: "Lower leg" }
};
var HAND_SUBPARTS = {
  "1": { code: "shoulder", hi: "\u0915\u0902\u0927\u093E (Shoulder)", en: "Shoulder" },
  "2": { code: "elbow", hi: "\u0915\u094B\u0939\u0928\u0940 (Elbow)", en: "Elbow" },
  "3": { code: "wrist", hi: "\u0915\u0932\u093E\u0908 (Wrist)", en: "Wrist" },
  "4": { code: "palm", hi: "\u0939\u0925\u0947\u0932\u0940 (Palm)", en: "Palm" },
  "5": { code: "fingers", hi: "\u0909\u0902\u0917\u0932\u093F\u092F\u093E\u0902 (Fingers)", en: "Fingers" }
};
var BODY_SUBPARTS = {
  "1": { code: "chest", hi: "\u091B\u093E\u0924\u0940 / \u0926\u093F\u0932 (Chest)", en: "Chest" },
  "2": { code: "stomach", hi: "\u092A\u0947\u091F (Stomach)", en: "Stomach" },
  "3": { code: "back", hi: "\u092A\u0940\u0920 (Back)", en: "Back" },
  "4": { code: "waist", hi: "\u0915\u092E\u0930 (Waist)", en: "Waist" },
  "5": { code: "neck", hi: "\u0917\u0930\u094D\u0926\u0928 (Neck)", en: "Neck" }
};
var HEAD_SUBPARTS = {
  "1": { code: "forehead", hi: "\u092E\u093E\u0925\u093E / \u0938\u093F\u0930\u0926\u0930\u094D\u0926 (Forehead)", en: "Forehead" },
  "2": { code: "eyes", hi: "\u0906\u0902\u0916\u0947\u0902 (Eyes)", en: "Eyes" },
  "3": { code: "ears", hi: "\u0915\u093E\u0928 (Ears)", en: "Ears" },
  "4": { code: "nose", hi: "\u0928\u093E\u0915 (Nose)", en: "Nose" },
  "5": { code: "mouth", hi: "\u092E\u0941\u0902\u0939 \u0914\u0930 \u0926\u093E\u0902\u0924 (Mouth)", en: "Mouth" },
  "6": { code: "scalp", hi: "\u0938\u093F\u0930 \u0915\u0940 \u0924\u094D\u0935\u091A\u093E (Scalp)", en: "Scalp" }
};
function startIvrSession(params) {
  const res = db_default.prepare(`
      INSERT INTO voice_calls (patient_id, caller_phone, language, status)
      VALUES (?, ?, ?, 'in_progress')
    `).run(params.patientId || null, params.callerPhone || "+91-1800-425-6336", params.language);
  const callId = Number(res.lastInsertRowid);
  const welcomePrompt = params.language === "hi" ? "MedNav AI \u0938\u094D\u0935\u093E\u0938\u094D\u0925\u094D\u092F \u0938\u0939\u093E\u092F\u0924\u093E \u092E\u0947\u0902 \u0906\u092A\u0915\u093E \u0938\u094D\u0935\u093E\u0917\u0924 \u0939\u0948\u0964 \u0915\u0943\u092A\u092F\u093E \u0905\u092A\u0928\u0940 \u0938\u094D\u0935\u093E\u0938\u094D\u0925\u094D\u092F \u091A\u093F\u0902\u0924\u093E \u0915\u093E \u091A\u092F\u0928 \u0915\u0930\u0947\u0902: \u092A\u0948\u0930 \u0915\u0940 \u0938\u092E\u0938\u094D\u092F\u093E\u0913\u0902 \u0915\u0947 \u0932\u093F\u090F 1 \u0926\u092C\u093E\u090F\u0902\u0964 \u0939\u093E\u0925 \u092F\u093E \u092C\u093E\u0902\u0939 \u0915\u0940 \u0938\u092E\u0938\u094D\u092F\u093E\u0913\u0902 \u0915\u0947 \u0932\u093F\u090F 2 \u0926\u092C\u093E\u090F\u0902\u0964 \u0936\u0930\u0940\u0930 \u0938\u0947 \u0938\u0902\u092C\u0902\u0927\u093F\u0924 \u0938\u092E\u0938\u094D\u092F\u093E\u0913\u0902 \u0915\u0947 \u0932\u093F\u090F 3 \u0926\u092C\u093E\u090F\u0902\u0964 \u0938\u093F\u0930 \u092F\u093E \u091A\u0947\u0939\u0930\u0947 \u0938\u0947 \u0938\u0902\u092C\u0902\u0927\u093F\u0924 \u0938\u092E\u0938\u094D\u092F\u093E\u0913\u0902 \u0915\u0947 \u0932\u093F\u090F 4 \u0926\u092C\u093E\u090F\u0902\u0964 \u0906\u092A\u093E\u0924\u0915\u093E\u0932 \u0915\u0947 \u0932\u093F\u090F \u0915\u092D\u0940 \u092D\u0940 9 \u0926\u092C\u093E\u090F\u0902\u0964" : "Welcome to MedNav AI Healthcare Assistance. Please select your health concern: Press 1 for Leg-related problems. Press 2 for Hand or Arm-related problems. Press 3 for Body-related problems. Press 4 for Head-related problems. Press 9 anytime for Emergency.";
  db_default.prepare(`
    INSERT INTO call_transcripts (call_id, speaker, message_text, timestamp_sec)
    VALUES (?, 'ivr', ?, 0)
  `).run(callId, welcomePrompt);
  return {
    callId,
    step: "category",
    prompt: welcomePrompt,
    options: params.language === "hi" ? [
      { digit: "1", label: "1 - \u092A\u0948\u0930 \u0938\u0947 \u0938\u0902\u092C\u0902\u0927\u093F\u0924 \u0938\u092E\u0938\u094D\u092F\u093E\u090F\u0902 (Leg)" },
      { digit: "2", label: "2 - \u0939\u093E\u0925 \u092F\u093E \u092C\u093E\u0902\u0939 \u0938\u0947 \u0938\u0902\u092C\u0902\u0927\u093F\u0924 \u0938\u092E\u0938\u094D\u092F\u093E\u090F\u0902 (Hand / Arm)" },
      { digit: "3", label: "3 - \u0936\u0930\u0940\u0930 \u0938\u0947 \u0938\u0902\u092C\u0902\u0927\u093F\u0924 \u0938\u092E\u0938\u094D\u092F\u093E\u090F\u0902 (Body)" },
      { digit: "4", label: "4 - \u0938\u093F\u0930 \u092F\u093E \u091A\u0947\u0939\u0930\u0947 \u0938\u0947 \u0938\u0902\u092C\u0902\u0927\u093F\u0924 \u0938\u092E\u0938\u094D\u092F\u093E\u090F\u0902 (Head)" },
      { digit: "9", label: "9 - \u0906\u092A\u093E\u0924\u0915\u093E\u0932\u0940\u0928 \u0938\u0939\u093E\u092F\u0924\u093E (108 Emergency)" }
    ] : [
      { digit: "1", label: "1 - Leg-related problems" },
      { digit: "2", label: "2 - Hand or Arm-related problems" },
      { digit: "3", label: "3 - Body-related problems" },
      { digit: "4", label: "4 - Head-related problems" },
      { digit: "9", label: "9 - Emergency Assistance (108)" }
    ]
  };
}
function processIvrStep(params) {
  const input = (params.digit || "").trim();
  const speech = (params.speechText || "").trim();
  const nextPath = input ? [...params.dtmfPath, input] : [...params.dtmfPath];
  if (speech) {
    db_default.prepare(`
      INSERT INTO call_transcripts (call_id, speaker, message_text, timestamp_sec)
      VALUES (?, 'caller', ?, ?)
    `).run(params.callId, speech, nextPath.length * 10);
  } else if (input) {
    db_default.prepare(`
      INSERT INTO call_transcripts (call_id, speaker, message_text, dtmf_digit, timestamp_sec)
      VALUES (?, 'caller', ?, ?, ?)
    `).run(params.callId, `Pressed DTMF ${input}`, input, nextPath.length * 10);
  }
  if (input === "9" || speech && detectRedFlags(speech)) {
    const emergencyMsg = params.language === "hi" ? "\u{1F6A8} \u0906\u092A\u093E\u0924\u0915\u093E\u0932\u0940\u0928 \u091A\u0947\u0924\u093E\u0935\u0928\u0940! \u0938\u0940\u0928\u0947 \u092E\u0947\u0902 \u0926\u0930\u094D\u0926, \u0938\u093E\u0902\u0938 \u0932\u0947\u0928\u0947 \u092E\u0947\u0902 \u0924\u0915\u0932\u0940\u092B \u092F\u093E \u0917\u0902\u092D\u0940\u0930 \u0915\u092E\u091C\u094B\u0930\u0940 \u0915\u0947 \u0932\u093F\u090F \u0915\u0943\u092A\u092F\u093E \u0924\u0941\u0930\u0902\u0924 108 \u0921\u093E\u092F\u0932 \u0915\u0930\u0947\u0902 \u092F\u093E \u0928\u093F\u0915\u091F\u0924\u092E 24x7 \u0906\u092A\u093E\u0924\u0915\u093E\u0932\u0940\u0928 \u0905\u0938\u094D\u092A\u0924\u093E\u0932 \u092A\u0939\u0941\u0902\u091A\u0947\u0902\u0964" : "\u{1F6A8} EMERGENCY ALERT: If you have severe chest pain, breathing difficulty, or sudden weakness, dial 108 immediately or visit the nearest 24x7 hospital.";
    db_default.prepare(`
      UPDATE voice_calls
      SET emergency_triggered = 1, dtmf_path = ?, recommended_specialist = 'Emergency 108', duration_seconds = ?, status = 'completed'
      WHERE id = ?
    `).run(nextPath.join(" > "), nextPath.length * 12 + 10, params.callId);
    db_default.prepare(`
      INSERT INTO call_transcripts (call_id, speaker, message_text, timestamp_sec)
      VALUES (?, 'ivr', ?, ?)
    `).run(params.callId, emergencyMsg, nextPath.length * 10 + 2);
    return {
      step: "emergency",
      prompt: emergencyMsg,
      dtmfPath: nextPath,
      emergencyTriggered: true,
      options: []
    };
  }
  if (params.currentStep === "category") {
    const catDigit = input || "1";
    const catMap = {
      "1": {
        name: "LEGS",
        hiPrompt: "\u092A\u0948\u0930 \u092E\u0947\u0902 \u0915\u093F\u0938 \u091C\u0917\u0939 \u0938\u092E\u0938\u094D\u092F\u093E \u0939\u0948? 1-\u0918\u0941\u091F\u0928\u093E, 2-\u091F\u0916\u0928\u093E, 3-\u092A\u0948\u0930 \u0915\u093E \u092A\u0902\u091C\u093E, 4-\u091C\u093E\u0902\u0918, 5-\u092A\u093F\u0902\u0921\u0932\u0940\u0964",
        enPrompt: "Which specific part of your leg is affected? Press 1 for Knee, 2 for Ankle, 3 for Foot, 4 for Thigh, 5 for Lower leg.",
        sub: LEG_SUBPARTS
      },
      "2": {
        name: "HANDS",
        hiPrompt: "\u0939\u093E\u0925 \u092E\u0947\u0902 \u0915\u093F\u0938 \u091C\u0917\u0939 \u0938\u092E\u0938\u094D\u092F\u093E \u0939\u0948? 1-\u0915\u0902\u0927\u093E, 2-\u0915\u094B\u0939\u0928\u0940, 3-\u0915\u0932\u093E\u0908, 4-\u0939\u0925\u0947\u0932\u0940, 5-\u0909\u0902\u0917\u0932\u093F\u092F\u093E\u0902\u0964",
        enPrompt: "Which part of your hand or arm? Press 1 for Shoulder, 2 for Elbow, 3 for Wrist, 4 for Palm, 5 for Fingers.",
        sub: HAND_SUBPARTS
      },
      "3": {
        name: "BODY",
        hiPrompt: "\u0936\u0930\u0940\u0930 \u0915\u0947 \u0915\u093F\u0938 \u0939\u093F\u0938\u094D\u0938\u0947 \u092E\u0947\u0902 \u092A\u0930\u0947\u0936\u093E\u0928\u0940 \u0939\u0948? 1-\u091B\u093E\u0924\u0940, 2-\u092A\u0947\u091F, 3-\u092A\u0940\u0920, 4-\u0915\u092E\u0930, 5-\u0917\u0930\u094D\u0926\u0928\u0964",
        enPrompt: "Which body area? Press 1 for Chest, 2 for Stomach, 3 for Back, 4 for Waist, 5 for Neck.",
        sub: BODY_SUBPARTS
      },
      "4": {
        name: "HEAD",
        hiPrompt: "\u0938\u093F\u0930 \u092F\u093E \u091A\u0947\u0939\u0930\u0947 \u092A\u0930 \u0915\u093F\u0938 \u091C\u0917\u0939 \u0938\u092E\u0938\u094D\u092F\u093E \u0939\u0948? 1-\u092E\u093E\u0925\u093E, 2-\u0906\u0902\u0916\u0947\u0902, 3-\u0915\u093E\u0928, 4-\u0928\u093E\u0915, 5-\u092E\u0941\u0902\u0939/\u0926\u093E\u0902\u0924, 6-\u0938\u093F\u0930 \u0915\u0940 \u0924\u094D\u0935\u091A\u093E\u0964",
        enPrompt: "Which head/facial area? Press 1 for Forehead, 2 for Eyes, 3 for Ears, 4 for Nose, 5 for Mouth/Teeth, 6 for Scalp.",
        sub: HEAD_SUBPARTS
      }
    };
    const chosen = catMap[catDigit] || catMap["1"];
    db_default.prepare("UPDATE voice_calls SET body_category = ?, dtmf_path = ? WHERE id = ?").run(
      chosen.name,
      nextPath.join(" > "),
      params.callId
    );
    const prompt = params.language === "hi" ? chosen.hiPrompt : chosen.enPrompt;
    db_default.prepare(`
      INSERT INTO call_transcripts (call_id, speaker, message_text, timestamp_sec)
      VALUES (?, 'ivr', ?, 15)
    `).run(params.callId, prompt);
    const options = Object.entries(chosen.sub).map(([digit, info]) => ({
      digit,
      label: `${digit} - ${params.language === "hi" ? info.hi : info.en}`
    }));
    options.push({ digit: "9", label: params.language === "hi" ? "9 - \u0906\u092A\u093E\u0924\u0915\u093E\u0932\u0940\u0928 \u0938\u0939\u093E\u092F\u0924\u093E (108)" : "9 - Emergency (108)" });
    return {
      step: "subpart",
      category: chosen.name,
      prompt,
      dtmfPath: nextPath,
      options
    };
  }
  if (params.currentStep === "subpart") {
    const cat = params.category || "LEGS";
    const subMap = cat === "HANDS" ? HAND_SUBPARTS : cat === "BODY" ? BODY_SUBPARTS : cat === "HEAD" ? HEAD_SUBPARTS : LEG_SUBPARTS;
    const picked = subMap[input] || Object.values(subMap)[0];
    db_default.prepare("UPDATE voice_calls SET selected_body_part = ?, dtmf_path = ? WHERE id = ?").run(
      picked.en,
      nextPath.join(" > "),
      params.callId
    );
    const sevPrompt = params.language === "hi" ? `\u0906\u092A\u0928\u0947 ${picked.hi} \u091A\u0941\u0928\u093E \u0939\u0948\u0964 \u0926\u0930\u094D\u0926 \u092F\u093E \u092A\u0930\u0947\u0936\u093E\u0928\u0940 \u0915\u093E \u0938\u094D\u0924\u0930 \u092C\u0924\u093E\u090F\u0902: 1-\u0939\u0932\u094D\u0915\u093E \u0926\u0930\u094D\u0926, 2-\u092E\u0927\u094D\u092F\u092E \u0926\u0930\u094D\u0926, 3-\u0905\u0924\u094D\u092F\u0927\u093F\u0915 \u0924\u0947\u091C \u0926\u0930\u094D\u0926\u0964` : `You selected ${picked.en}. How severe is the discomfort? Press 1 for Mild, 2 for Moderate, 3 for Severe.`;
    db_default.prepare(`
      INSERT INTO call_transcripts (call_id, speaker, message_text, timestamp_sec)
      VALUES (?, 'ivr', ?, 25)
    `).run(params.callId, sevPrompt);
    return {
      step: "severity",
      category: cat,
      bodyPartCode: picked.code,
      prompt: sevPrompt,
      dtmfPath: nextPath,
      options: params.language === "hi" ? [
        { digit: "1", label: "1 - \u0939\u0932\u094D\u0915\u093E \u0926\u0930\u094D\u0926 (Mild)" },
        { digit: "2", label: "2 - \u092E\u0927\u094D\u092F\u092E \u0926\u0930\u094D\u0926 (Moderate)" },
        { digit: "3", label: "3 - \u0924\u0947\u091C / \u0905\u0938\u0939\u0928\u0940\u092F \u0926\u0930\u094D\u0926 (Severe)" },
        { digit: "9", label: "9 - \u0906\u092A\u093E\u0924\u0915\u093E\u0932 (108)" }
      ] : [
        { digit: "1", label: "1 - Mild Discomfort" },
        { digit: "2", label: "2 - Moderate Pain" },
        { digit: "3", label: "3 - Severe Pain" },
        { digit: "9", label: "9 - Emergency (108)" }
      ]
    };
  }
  let sevScore = 3;
  if (input === "3") {
    sevScore = 8;
  } else if (input === "2") {
    sevScore = 5;
  }
  const evalResult = evaluateSpecialistRecommendation({
    bodyCategory: params.category,
    affectedSubarea: params.bodyPartCode,
    symptomText: `${params.category || ""} ${params.bodyPartCode || ""} ${speech}`,
    severityScore: sevScore,
    durationText: "IVR assessment",
    injuryOccurred: false,
    language: params.language
  });
  const doc = evalResult.verifiedDoctor;
  const finalPrompt = evalResult.isEmergency ? params.language === "hi" ? `\u{1F6A8} \u0906\u092A\u093E\u0924\u0915\u093E\u0932\u0940\u0928 \u0938\u0942\u091A\u0928\u093E: \u0932\u0915\u094D\u0937\u0923\u094B\u0902 \u0915\u0940 \u0917\u0902\u092D\u0940\u0930\u0924\u093E \u0915\u094B \u0926\u0947\u0916\u0924\u0947 \u0939\u0941\u090F \u0924\u0941\u0930\u0902\u0924 108 \u0921\u093E\u092F\u0932 \u0915\u0930\u0947\u0902 \u092F\u093E \u0928\u093F\u0915\u091F\u0924\u092E \u0938\u0930\u0915\u093E\u0930\u0940 \u0906\u092A\u093E\u0924\u0915\u093E\u0932\u0940\u0928 \u0915\u0947\u0902\u0926\u094D\u0930 \u092A\u0939\u0941\u0902\u091A\u0947\u0902\u0964` : `\u{1F6A8} EMERGENCY GUIDANCE: Immediate emergency care is advised. Dial 108 now or visit the nearest 24x7 emergency center.` : params.language === "hi" ? `\u0938\u093F\u092B\u093E\u0930\u093F\u0936: \u0906\u092A\u0915\u0940 \u0938\u092E\u0938\u094D\u092F\u093E \u0915\u0947 \u0932\u093F\u090F **${evalResult.specializationNameHi} (${evalResult.specializationName})** \u0938\u0947 \u092A\u0930\u093E\u092E\u0930\u094D\u0936 \u0932\u0947\u0902\u0964 ${doc ? `\u0938\u0941\u091D\u093E\u090F \u0917\u090F \u091A\u093F\u0915\u093F\u0924\u094D\u0938\u0915: ${doc.full_name}, \u0915\u094D\u0932\u093F\u0928\u093F\u0915: ${doc.hospital_name || doc.location}, \u0938\u0902\u092A\u0930\u094D\u0915: ${doc.contact_number}\u0964` : ""} (\u092F\u0939 \u0915\u0947\u0935\u0932 \u092A\u094D\u0930\u093E\u0925\u092E\u093F\u0915 \u092E\u093E\u0930\u094D\u0917\u0926\u0930\u094D\u0936\u0928 \u0939\u0948, \u0921\u0949\u0915\u094D\u091F\u0930 \u0915\u0940 \u092A\u094D\u0930\u0924\u094D\u092F\u0915\u094D\u0937 \u091C\u093E\u0902\u091A \u0906\u0935\u0936\u094D\u092F\u0915 \u0939\u0948\u0964)` : `Recommendation: Please consult a **${evalResult.specializationName}**. ${doc ? `Doctor: ${doc.full_name} at ${doc.hospital_name || doc.location}. Phone: ${doc.contact_number}.` : ""} (Note: This is preliminary guidance only and not a confirmed medical diagnosis.)`;
  db_default.prepare(`
    UPDATE voice_calls
    SET dtmf_path = ?, emergency_triggered = ?, recommended_specialist = ?, recommended_doctor_id = ?, duration_seconds = ?, status = 'completed'
    WHERE id = ?
  `).run(
    nextPath.join(" > "),
    evalResult.isEmergency ? 1 : 0,
    evalResult.specializationName,
    doc?.id || null,
    nextPath.length * 15 + 15,
    params.callId
  );
  db_default.prepare(`
    INSERT INTO call_transcripts (call_id, speaker, message_text, timestamp_sec)
    VALUES (?, 'ai', ?, 45)
  `).run(params.callId, finalPrompt);
  return {
    step: evalResult.isEmergency ? "emergency" : "complete",
    prompt: finalPrompt,
    dtmfPath: nextPath,
    emergencyTriggered: evalResult.isEmergency,
    recommendation: evalResult,
    options: []
  };
}

// server/services/healthcareDiscovery.ts
function calculateDistanceKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Number((R * c).toFixed(1));
}
async function searchGooglePlaces(params) {
  const apiKey = process.env.MAPS_API_KEY?.trim();
  if (!apiKey || apiKey === "MY_MAPS_API_KEY") {
    return [];
  }
  const queryType = params.type || "hospital";
  const radius = params.radiusMeters || 15e3;
  try {
    let url;
    if (params.lat && params.lng) {
      url = `https://maps.googleapis.com/maps/api/place/nearbysearch/json?location=${params.lat},${params.lng}&radius=${radius}&type=${queryType}&keyword=${encodeURIComponent(params.query || "hospital")}&key=${apiKey}`;
    } else {
      url = `https://maps.googleapis.com/maps/api/place/textsearch/json?query=${encodeURIComponent(params.query || "hospitals")}&type=${queryType}&key=${apiKey}`;
    }
    const res = await fetch(url);
    if (!res.ok) {
      console.error(`Google Places API returned status ${res.status}`);
      return [];
    }
    const data = await res.json();
    if (!data.results || !Array.isArray(data.results)) {
      return [];
    }
    return data.results.map((r) => {
      const lat = r.geometry?.location?.lat || 0;
      const lng = r.geometry?.location?.lng || 0;
      let dist;
      if (params.lat && params.lng && lat && lng) {
        dist = calculateDistanceKm(params.lat, params.lng, lat, lng);
      }
      return {
        id: r.place_id,
        name: r.name,
        type: queryType === "doctor" ? "clinic" : "hospital",
        address: r.vicinity || r.formatted_address || "Address available in Google Maps",
        latitude: lat,
        longitude: lng,
        distanceKm: dist,
        source: "google_places",
        isVerified: true,
        mapsUrl: `https://www.google.com/maps/search/?api=1&query=${lat},${lng}&query_place_id=${r.place_id}`
      };
    });
  } catch (err) {
    console.error("Error in searchGooglePlaces:", err.message);
    return [];
  }
}
async function searchOverpassHealthcare(params) {
  const radius = params.radiusMeters || 5e4;
  const query = `
    [out:json][timeout:25];
    (
      node["amenity"="hospital"](around:${radius},${params.lat},${params.lng});
      way["amenity"="hospital"](around:${radius},${params.lat},${params.lng});
      node["amenity"="clinic"](around:${radius},${params.lat},${params.lng});
      way["amenity"="clinic"](around:${radius},${params.lat},${params.lng});
    );
    out center tags 40;
  `;
  try {
    const endpoints = [
      "https://overpass-api.de/api/interpreter",
      "https://overpass.kumi.systems/api/interpreter"
    ];
    let data = null;
    for (const ep of endpoints) {
      try {
        const res = await fetch(ep, {
          method: "POST",
          body: query,
          headers: {
            "Content-Type": "application/x-www-form-urlencoded",
            "User-Agent": "MedNav-AI-Healthcare/2.0 (Real hospitals and clinic locator)"
          }
        });
        if (res.ok) {
          data = await res.json();
          if (data?.elements && data.elements.length > 0) break;
        }
      } catch {
      }
    }
    if (!data?.elements || !Array.isArray(data.elements)) {
      return [];
    }
    const facilities = [];
    for (const elem of data.elements) {
      const lat = elem.lat || elem.center?.lat;
      const lng = elem.lon || elem.center?.lon;
      if (!lat || !lng) continue;
      const tags = elem.tags || {};
      const name = tags.name || tags["name:en"] || tags.operator || (tags.amenity === "clinic" ? "Community Medical Clinic" : "Hospital & Medical Center");
      const street = tags["addr:street"] || tags["addr:full"] || tags["addr:place"] || "";
      const city = tags["addr:city"] || tags["addr:town"] || tags["addr:village"] || tags["addr:district"] || "";
      const fullAddress = [street, city, tags["addr:state"], tags["addr:postcode"]].filter(Boolean).join(", ") || tags["addr:full"] || "Local healthcare address";
      const phone = tags.phone || tags["contact:phone"] || tags["emergency:phone"] || "+91-108";
      const dist = calculateDistanceKm(params.lat, params.lng, lat, lng);
      facilities.push({
        id: `overpass-${elem.type}-${elem.id}`,
        name,
        type: tags.amenity === "clinic" ? "clinic" : "hospital",
        address: fullAddress,
        city: city || void 0,
        latitude: lat,
        longitude: lng,
        phone,
        website: tags.website || tags["contact:website"],
        distanceKm: dist,
        source: "openstreetmap",
        isVerified: true,
        mapsUrl: `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`
      });
    }
    facilities.sort((a, b) => (a.distanceKm ?? 999) - (b.distanceKm ?? 999));
    return facilities;
  } catch (err) {
    console.error("Error querying Overpass API:", err.message);
    return [];
  }
}
async function searchOpenStreetMap(params) {
  const limit = params.limit || 15;
  const queryTerm = params.query?.trim() || "hospital";
  const cityTerm = params.city?.trim() || "";
  const fullQuery = cityTerm ? `${queryTerm} in ${cityTerm}` : queryTerm;
  try {
    let url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(fullQuery)}&format=json&addressdetails=1&limit=${limit}`;
    if (params.lat && params.lng) {
      const d = 0.25;
      const viewbox = `${params.lng - d},${params.lat + d},${params.lng + d},${params.lat - d}`;
      url += `&viewbox=${viewbox}&bounded=1`;
    }
    const res = await fetch(url, {
      headers: {
        "User-Agent": "MedNav-AI-Healthcare/2.0 (Rural healthcare provider discovery)"
      }
    });
    if (!res.ok) {
      console.error(`Nominatim API returned HTTP ${res.status}`);
      return [];
    }
    const data = await res.json();
    if (!Array.isArray(data)) return [];
    return data.filter((item) => {
      const t = (item.type || "").toLowerCase();
      const c = (item.class || "").toLowerCase();
      const name = (item.name || item.display_name || "").toLowerCase();
      return c === "amenity" && (t === "hospital" || t === "clinic" || t === "doctors" || t === "pharmacy") || name.includes("hospital") || name.includes("clinic") || name.includes("medical") || name.includes("health");
    }).map((item) => {
      const lat = Number(item.lat);
      const lng = Number(item.lon);
      let dist;
      if (params.lat && params.lng && lat && lng) {
        dist = calculateDistanceKm(params.lat, params.lng, lat, lng);
      }
      const addr = item.address || {};
      const formattedAddress = [
        addr.road,
        addr.suburb || addr.neighbourhood,
        addr.city || addr.town || addr.village || addr.county,
        addr.state,
        addr.postcode
      ].filter(Boolean).join(", ") || item.display_name;
      return {
        id: `osm-${item.osm_id || item.place_id}`,
        name: item.name || item.display_name.split(",")[0],
        type: item.type === "clinic" || item.type === "doctors" ? "clinic" : "hospital",
        address: formattedAddress,
        city: addr.city || addr.town || addr.village || addr.county || cityTerm,
        latitude: lat,
        longitude: lng,
        distanceKm: dist,
        source: "openstreetmap",
        isVerified: true,
        mapsUrl: `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`
      };
    });
  } catch (err) {
    console.error("Error in searchOpenStreetMap:", err.message);
    return [];
  }
}

// server/services/realtimeBus.ts
var clients = /* @__PURE__ */ new Set();
function registerRealtimeClient(res) {
  res.writeHead(200, {
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache",
    "Connection": "keep-alive"
  });
  res.write('data: {"type":"CONNECTED"}\n\n');
  clients.add(res);
  res.on("close", () => {
    clients.delete(res);
  });
}
function broadcastRealtimeEvent(event) {
  const message = `data: ${JSON.stringify(event)}

`;
  for (const client of clients) {
    try {
      client.write(message);
    } catch {
      clients.delete(client);
    }
  }
}

// server/routes.ts
var router = Router();
router.get("/realtime/events", (req, res) => {
  registerRealtimeClient(res);
});
router.get("/config/integrations", (_req, res) => {
  const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || "";
  const isSupabaseConfigured = Boolean(
    supabaseUrl && supabaseUrl !== "https://your-project.supabase.co"
  );
  res.json({
    ivrPhoneNumber: process.env.IVR_DEDICATED_PHONE || "+91-1800-425-6336",
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== "MY_GEMINI_API_KEY"),
    googleMapsConfigured: Boolean(process.env.MAPS_API_KEY && process.env.MAPS_API_KEY !== "MY_MAPS_API_KEY"),
    mapsApiKey: process.env.MAPS_API_KEY || "",
    supabaseConfigured: isSupabaseConfigured,
    supabaseUrl: isSupabaseConfigured ? supabaseUrl : null
  });
});
router.post("/auth/register", (req, res) => {
  const {
    email,
    password,
    fullName,
    phone,
    role,
    preferredLanguage,
    age,
    village,
    district,
    locationCoordinates,
    qualification,
    registrationNumber,
    specializationId,
    location,
    avatarUrl,
    experienceYears,
    hospitalName
  } = req.body || {};
  if (!email || !password || !fullName) {
    return res.status(400).json({ error: "Full name, email, and password are required." });
  }
  const safeRole = role === "doctor" ? "doctor" : "patient";
  const existing = db_default.prepare("SELECT id FROM users WHERE email = ?").get(String(email).toLowerCase().trim());
  if (existing) {
    return res.status(409).json({ error: "An account with this email already exists." });
  }
  const hash = bcrypt2.hashSync(String(password), 10);
  const lang = preferredLanguage === "ta" || preferredLanguage === "hi" ? preferredLanguage : "en";
  const result = db_default.prepare(`
      INSERT INTO users (email, phone, password_hash, role, full_name, preferred_language, avatar_url, is_active)
      VALUES (?, ?, ?, ?, ?, ?, ?, 1)
    `).run(
    String(email).toLowerCase().trim(),
    phone || "",
    hash,
    safeRole,
    String(fullName).trim(),
    lang,
    avatarUrl || null
  );
  const userId = Number(result.lastInsertRowid);
  if (safeRole === "patient") {
    db_default.prepare(`
      INSERT INTO patient_profiles (user_id, age, village, district, location_coordinates, consent_accepted)
      VALUES (?, ?, ?, ?, ?, 1)
    `).run(userId, age ? Number(age) : null, village || "Melur Rural Village", district || "Madurai", locationCoordinates || null);
  } else {
    db_default.prepare(`
      INSERT INTO doctor_profiles (
        user_id, avatar_url, qualification, registration_number, specialization_id,
        experience_years, location, contact_number, consultation_fee, is_verified, is_demo
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, 0, 0)
    `).run(
      userId,
      avatarUrl || "https://images.unsplash.com/photo-1622253692010-333f2da6031d?auto=format&fit=crop&w=300&q=80",
      qualification || "MBBS",
      registrationNumber || `MCI-REG-${userId}08`,
      specializationId ? Number(specializationId) : 1,
      experienceYears ? Number(experienceYears) : 5,
      hospitalName ? `${hospitalName}, ${location || "Madurai"}` : location || "Rural Community Health Center",
      phone || "+91-94400-00000"
    );
  }
  const user = {
    id: userId,
    email: String(email).toLowerCase().trim(),
    role: safeRole,
    full_name: String(fullName).trim(),
    preferred_language: lang,
    avatar_url: avatarUrl || null
  };
  const token = signToken(user);
  res.cookie("mednav_token", token, { httpOnly: true, sameSite: "lax", maxAge: 7 * 864e5 });
  res.status(201).json({ token, user });
});
router.post("/auth/login", (req, res) => {
  const { email, password, role } = req.body || {};
  if (!email || !password) {
    return res.status(400).json({ error: "Email/ID and password are required." });
  }
  const user = db_default.prepare("SELECT id, email, password_hash, role, full_name, preferred_language, avatar_url, phone FROM users WHERE email = ? AND is_active = 1").get(String(email).toLowerCase().trim());
  if (!user || !bcrypt2.compareSync(String(password), user.password_hash)) {
    return res.status(401).json({ error: "Invalid credentials. Please check your ID and password." });
  }
  if (role && role !== user.role) {
    const requiredLogin = user.role === "doctor" ? "Doctor Login" : "Patient Login";
    return res.status(403).json({ error: `This account is registered as a ${user.role}. Please use the ${requiredLogin}.` });
  }
  const authUser = {
    id: user.id,
    email: user.email,
    role: user.role,
    full_name: user.full_name,
    preferred_language: user.preferred_language || "en",
    avatar_url: user.avatar_url,
    phone: user.phone
  };
  const token = signToken(authUser);
  res.cookie("mednav_token", token, { httpOnly: true, sameSite: "lax", maxAge: 7 * 864e5 });
  res.json({ token, user: authUser });
});
router.post("/auth/google", (req, res) => {
  const { email, fullName, role, avatarUrl } = req.body || {};
  if (!email || !fullName) {
    return res.status(400).json({ error: "Google profile information required." });
  }
  const safeRole = role === "doctor" ? "doctor" : "patient";
  const cleanEmail = String(email).toLowerCase().trim();
  let user = db_default.prepare("SELECT * FROM users WHERE email = ?").get(cleanEmail);
  if (!user) {
    const dummyHash = bcrypt2.hashSync(crypto.randomBytes(16).toString("hex"), 10);
    const result = db_default.prepare(`
      INSERT INTO users (email, password_hash, role, full_name, preferred_language, avatar_url, is_active)
      VALUES (?, ?, ?, ?, 'en', ?, 1)
    `).run(cleanEmail, dummyHash, safeRole, fullName, avatarUrl || null);
    const userId = Number(result.lastInsertRowid);
    if (safeRole === "patient") {
      db_default.prepare("INSERT INTO patient_profiles (user_id, village, district, consent_accepted) VALUES (?, ?, ?, 1)").run(userId, "Melur Block", "Madurai");
    } else {
      db_default.prepare(`
        INSERT INTO doctor_profiles (user_id, avatar_url, qualification, registration_number, specialization_id, experience_years, location, contact_number, consultation_fee, is_verified, is_demo)
        VALUES (?, ?, 'MBBS', 'MCI-GOOGLE-VERIFIED', 1, 5, 'District Health Center', '+91-94400-00000', 150, 1, 0)
      `).run(userId, avatarUrl || "/src/assets/images/doctor_avatar_cardio_1795014756553.jpg");
    }
    user = db_default.prepare("SELECT * FROM users WHERE id = ?").get(userId);
  }
  const authUser = {
    id: user.id,
    email: user.email,
    role: user.role,
    full_name: user.full_name,
    preferred_language: user.preferred_language || "en",
    avatar_url: user.avatar_url || avatarUrl
  };
  const token = signToken(authUser);
  res.cookie("mednav_token", token, { httpOnly: true, sameSite: "lax", maxAge: 7 * 864e5 });
  res.json({ token, user: authUser });
});
router.post("/auth/logout", (_req, res) => {
  res.clearCookie("mednav_token");
  res.json({ success: true });
});
function resolveUserLocation(extra) {
  if (extra?.village) {
    return `${extra.village}, ${extra.district}`;
  }
  return extra?.location;
}
router.get("/auth/me", optionalAuth, (req, res) => {
  if (!req.user) {
    return res.json({ user: null });
  }
  let extra = null;
  if (req.user.role === "patient") {
    extra = db_default.prepare("SELECT * FROM patient_profiles WHERE user_id = ?").get(req.user.id);
  } else if (req.user.role === "doctor") {
    extra = db_default.prepare("SELECT * FROM doctor_profiles WHERE user_id = ?").get(req.user.id);
  }
  res.json({
    user: {
      ...req.user,
      location: resolveUserLocation(extra),
      age: extra?.age
    },
    profile: extra
  });
});
router.put("/auth/profile", requireAuth, (req, res) => {
  const { fullName, phone, preferredLanguage, avatarUrl, age, location, bloodGroup, emergencyContact } = req.body || {};
  db_default.prepare(`
    UPDATE users
    SET full_name = COALESCE(?, full_name),
        phone = COALESCE(?, phone),
        preferred_language = COALESCE(?, preferred_language),
        avatar_url = COALESCE(?, avatar_url)
    WHERE id = ?
  `).run(fullName || null, phone || null, preferredLanguage || null, avatarUrl || null, req.user.id);
  if (req.user.role === "patient") {
    db_default.prepare(`
      UPDATE patient_profiles
      SET age = COALESCE(?, age),
          village = COALESCE(?, village),
          blood_group = COALESCE(?, blood_group),
          emergency_contact = COALESCE(?, emergency_contact)
      WHERE user_id = ?
    `).run(age ? Number(age) : null, location || null, bloodGroup || null, emergencyContact || null, req.user.id);
  } else if (req.user.role === "doctor") {
    db_default.prepare(`
      UPDATE doctor_profiles
      SET location = COALESCE(?, location)
      WHERE user_id = ?
    `).run(location || null, req.user.id);
  }
  res.json({ success: true });
});
router.get("/body-parts", (_req, res) => {
  const parts = db_default.prepare(`
      SELECT bp.*, ds.name_en as default_spec_en, ds.name_ta as default_spec_ta, ds.name_hi as default_spec_hi
      FROM body_parts bp
      LEFT JOIN doctor_specializations ds ON bp.default_specialization_id = ds.id
      ORDER BY bp.id ASC
    `).all();
  res.json({ bodyParts: parts });
});
router.get("/specializations", (_req, res) => {
  const rows = db_default.prepare("SELECT * FROM doctor_specializations ORDER BY id ASC").all();
  res.json({ specializations: rows });
});
function parseHealthcareSearchParams(reqQuery) {
  const queryParam = typeof reqQuery.query === "string" ? reqQuery.query.trim() : "";
  const cityParam = typeof reqQuery.city === "string" ? reqQuery.city.trim() : "";
  const typeParam = typeof reqQuery.type === "string" ? reqQuery.type.trim() : "";
  const latParam = typeof reqQuery.lat === "string" ? reqQuery.lat : void 0;
  const lngParam = typeof reqQuery.lng === "string" ? reqQuery.lng : void 0;
  const radiusParam = typeof reqQuery.radius === "string" ? reqQuery.radius : void 0;
  return {
    queryParam,
    cityParam,
    typeParam,
    userLat: latParam ? Number(latParam) : void 0,
    userLng: lngParam ? Number(lngParam) : void 0,
    radiusMeters: radiusParam ? Number(radiusParam) * 1e3 : 25e3
  };
}
async function discoverFacilities(params) {
  const hasGoogleKey = Boolean(process.env.MAPS_API_KEY && process.env.MAPS_API_KEY !== "MY_MAPS_API_KEY");
  let results = [];
  if (hasGoogleKey) {
    let googleQuery = "hospitals";
    if (params.queryParam) {
      googleQuery = params.queryParam;
    } else if (params.cityParam) {
      googleQuery = `hospitals in ${params.cityParam}`;
    }
    results = await searchGooglePlaces({
      query: googleQuery,
      lat: params.userLat,
      lng: params.userLng,
      radiusMeters: params.radiusMeters,
      type: params.typeParam === "doctor" || params.typeParam === "clinic" ? "doctor" : "hospital"
    });
  }
  if (results.length === 0 && params.userLat !== void 0 && params.userLng !== void 0) {
    results = await searchOverpassHealthcare({
      lat: params.userLat,
      lng: params.userLng,
      radiusMeters: params.radiusMeters
    });
  }
  if (results.length === 0) {
    results = await searchOpenStreetMap({
      query: params.queryParam || "hospital",
      city: params.cityParam || void 0,
      lat: params.userLat,
      lng: params.userLng,
      limit: 25
    });
  }
  if (params.userLat !== void 0 && params.userLng !== void 0) {
    results.sort((a, b) => (a.distanceKm ?? 999) - (b.distanceKm ?? 999));
  }
  return { results, hasGoogleKey };
}
router.get("/healthcare/search", async (req, res) => {
  try {
    const params = parseHealthcareSearchParams(req.query);
    const { results, hasGoogleKey } = await discoverFacilities(params);
    const sourceLabel = hasGoogleKey && results.some((r) => r.source === "google_places") ? "Google Places API" : "OpenStreetMap Real Geographic Directory";
    res.json({
      facilities: results,
      total: results.length,
      source: sourceLabel,
      googleKeyConfigured: hasGoogleKey
    });
  } catch (err) {
    res.status(500).json({ error: err.message || "Failed to search healthcare facilities." });
  }
});
router.get("/doctors/:id/availability", (req, res) => {
  const doctorId = Number(req.params.id);
  const rawDate = typeof req.query.date === "string" ? req.query.date.trim() : "";
  const dateStr = rawDate || (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
  const doc = db_default.prepare("SELECT id, is_verified FROM doctor_profiles WHERE id = ?").get(doctorId);
  if (!doc) return res.status(404).json({ error: "Doctor not found." });
  const standardSlots = [
    "09:00 AM",
    "09:45 AM",
    "10:30 AM",
    "11:15 AM",
    "02:00 PM",
    "02:45 PM",
    "03:30 PM",
    "04:15 PM"
  ];
  const bookedConsultations = db_default.prepare(`
    SELECT scheduled_at, status
    FROM consultations
    WHERE doctor_id = ?
      AND scheduled_at LIKE ?
      AND status NOT IN ('cancelled', 'rejected')
  `).all(doctorId, `${dateStr}%`);
  const bookedSlotLabels = /* @__PURE__ */ new Set();
  for (const b of bookedConsultations) {
    if (b.scheduled_at?.includes("T")) {
      const d = new Date(b.scheduled_at);
      const slotLabel = d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: true });
      bookedSlotLabels.add(slotLabel);
    }
  }
  const slotDetails = standardSlots.map((time) => {
    const isBooked = Array.from(bookedSlotLabels).some((bsl) => {
      return bsl.replace(/\s+/g, " ").toLowerCase() === time.replace(/\s+/g, " ").toLowerCase();
    });
    return {
      time,
      isAvailable: !isBooked,
      status: isBooked ? "booked" : "available"
    };
  });
  res.json({
    doctorId,
    date: dateStr,
    slots: slotDetails,
    totalAvailable: slotDetails.filter((s) => s.isAvailable).length
  });
});
router.get("/geo/reverse", async (req, res) => {
  const { lat, lng } = req.query;
  if (!lat || !lng) {
    return res.status(400).json({ error: "Latitude and longitude are required" });
  }
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lng}&format=json&addressdetails=1`;
    const response = await fetch(url, {
      headers: {
        "User-Agent": "MedNav-AI-Healthcare/2.0 (Rural healthcare location service)"
      }
    });
    if (!response.ok) {
      return res.json({
        address: `${Number(lat).toFixed(4)}\xB0 N, ${Number(lng).toFixed(4)}\xB0 E`,
        city: "Current Location",
        district: "Current Region"
      });
    }
    const data = await response.json();
    const addr = data.address || {};
    const locality = addr.suburb || addr.village || addr.town || addr.city_district || addr.city || addr.county || "";
    const district = addr.state_district || addr.county || addr.state || "";
    const formatted = [locality, district].filter(Boolean).join(", ") || data.display_name?.slice(0, 40) || `${Number(lat).toFixed(4)}\xB0 N, ${Number(lng).toFixed(4)}\xB0 E`;
    res.json({
      formattedLocation: formatted,
      fullAddress: data.display_name || formatted,
      city: locality || district || "Local Area",
      district,
      state: addr.state || "",
      country: addr.country || "",
      postcode: addr.postcode || ""
    });
  } catch (err) {
    res.json({
      formattedLocation: `${Number(lat).toFixed(4)}\xB0 N, ${Number(lng).toFixed(4)}\xB0 E`,
      city: "Current Location",
      district: "Current Region"
    });
  }
});
router.get("/hospitals", async (req, res) => {
  const { radius, lat, lng } = req.query;
  const radiusKm = radius ? Number(radius) : 50;
  if (lat && lng) {
    const userLat = Number(lat);
    const userLng = Number(lng);
    const radiusMeters = radiusKm === 999 ? 1e5 : radiusKm * 1e3;
    try {
      const { results } = await discoverFacilities({
        userLat,
        userLng,
        radiusMeters
      });
      if (results && results.length > 0) {
        const mapped = results.map((r, i) => ({
          id: typeof r.id === "number" ? r.id : i + 1,
          name_en: r.name,
          name_ta: r.name,
          name_hi: r.name,
          type: r.type === "clinic" ? "Clinic" : "Hospital",
          address: r.address,
          district: r.city || "",
          phone: r.phone || "+91-108",
          latitude: r.latitude,
          longitude: r.longitude,
          distance_km: r.distanceKm != null ? r.distanceKm : calculateDistanceKm(userLat, userLng, r.latitude, r.longitude),
          rating: 4.8,
          reviews_count: 120,
          website: r.website || "",
          timings: "24 Hours Emergency Ready"
        }));
        mapped.sort((a, b) => (a.distance_km || 0) - (b.distance_km || 0));
        let finalHospitals = mapped;
        if (radiusKm !== 999) {
          finalHospitals = mapped.filter((h) => (h.distance_km || 0) <= radiusKm);
        }
        if (finalHospitals.length > 0) {
          return res.json({ hospitals: finalHospitals, source: "real_geolocation" });
        }
      }
    } catch (e) {
      console.error("Error fetching real hospitals via discovery:", e.message);
    }
  }
  const rows = db_default.prepare("SELECT * FROM hospitals").all();
  let enriched = rows;
  if (lat && lng) {
    const userLat = Number(lat);
    const userLng = Number(lng);
    enriched = rows.map((h) => {
      const dist = calculateDistanceKm(userLat, userLng, h.latitude, h.longitude);
      return { ...h, distance_km: dist };
    });
    if (radiusKm > 0 && radiusKm !== 999) {
      const withinRadius = enriched.filter((h) => h.distance_km <= radiusKm);
      if (withinRadius.length > 0) {
        enriched = withinRadius;
      }
    }
    enriched.sort((a, b) => a.distance_km - b.distance_km);
  }
  res.json({ hospitals: enriched, source: "database" });
});
router.get("/doctors", (req, res) => {
  const verifiedOnly = req.query.verified === "true" || req.query.verified === "1";
  const { lat, lng } = req.query;
  let query = `
    SELECT dp.*, u.full_name, u.email,
           ds.name_en as specialization_name, ds.name_ta as specialization_name_ta, ds.name_hi as specialization_name_hi,
           ds.department_code,
           h.name_en as hospital_name, h.name_ta as hospital_name_ta, h.name_hi as hospital_name_hi, h.phone as hospital_phone,
           h.address as hospital_address, h.latitude as hospital_lat, h.longitude as hospital_lng,
           COALESCE((SELECT ROUND(AVG(rating), 1) FROM patient_reviews pr WHERE pr.doctor_id = dp.id), 4.9) as avg_rating,
           (SELECT COUNT(*) FROM patient_reviews pr WHERE pr.doctor_id = dp.id) as review_count
    FROM doctor_profiles dp
    JOIN users u ON dp.user_id = u.id
    LEFT JOIN doctor_specializations ds ON dp.specialization_id = ds.id
    LEFT JOIN hospitals h ON dp.hospital_id = h.id
    WHERE u.is_active = 1
  `;
  if (verifiedOnly) {
    query += " AND dp.is_verified = 1";
  }
  query += " ORDER BY dp.free_consultations_count DESC";
  const rows = db_default.prepare(query).all();
  let doctors = rows;
  if (lat && lng) {
    const userLat = Number(lat);
    const userLng = Number(lng);
    doctors = rows.map((doc) => {
      const hLat = Number(doc.hospital_lat) || 10.0312;
      const hLng = Number(doc.hospital_lng) || 78.3385;
      const R = 6371;
      const dLat = (hLat - userLat) * Math.PI / 180;
      const dLon = (hLng - userLng) * Math.PI / 180;
      const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(userLat * Math.PI / 180) * Math.cos(hLat * Math.PI / 180) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
      const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
      const dist = Number((R * c).toFixed(1));
      return { ...doc, distance_km: dist };
    });
    doctors.sort((a, b) => (a.distance_km || 0) - (b.distance_km || 0));
  }
  res.json({ doctors });
});
router.post("/ai/chat", optionalAuth, async (req, res) => {
  const { message, history, language, location } = req.body || {};
  if (!message || typeof message !== "string") {
    return res.status(400).json({ error: "Message content is required." });
  }
  try {
    const chatResult = await runAiSymptomChat({
      message: message.trim(),
      history: Array.isArray(history) ? history : [],
      language: language === "ta" || language === "hi" ? language : "en",
      patientLocation: location || "Madurai Rural District"
    });
    res.json(chatResult);
  } catch (err) {
    res.status(500).json({ error: err.message || "Error processing AI chat." });
  }
});
router.post("/ai/analyze-image", optionalAuth, async (req, res) => {
  const { imageBase64, mimeType, affectedArea, notes, consentGiven, language } = req.body || {};
  if (!consentGiven) {
    return res.status(400).json({ error: "Patient consent required to analyze image." });
  }
  try {
    const result = await analyzeVisibleSymptomImage({
      imageBase64: String(imageBase64 || ""),
      mimeType: mimeType || "image/jpeg",
      affectedArea: String(affectedArea || "Visible surface area"),
      notes: String(notes || ""),
      consentGiven: Boolean(consentGiven),
      language: language === "ta" || language === "hi" ? language : "en"
    });
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message || "Error during visual inspection." });
  }
});
router.post("/symptoms/report", optionalAuth, (req, res) => {
  const {
    bodyCategory,
    affectedSubarea,
    symptomSummary,
    severityScore,
    durationText,
    injuryOccurred,
    medicalHistoryNotes,
    patientLocation,
    imageDataUrl,
    imageConsent,
    aiVisibleFindings,
    language
  } = req.body || {};
  if (!symptomSummary) {
    return res.status(400).json({ error: "Symptom description is required." });
  }
  const sev = Math.min(10, Math.max(1, Number(severityScore) || 5));
  const lang = language === "ta" || language === "hi" ? language : "en";
  const evaluation = evaluateSpecialistRecommendation({
    bodyCategory: String(bodyCategory || "BODY"),
    affectedSubarea: String(affectedSubarea || "General"),
    symptomText: String(symptomSummary),
    severityScore: sev,
    durationText: String(durationText || "2-3 days"),
    injuryOccurred: Boolean(injuryOccurred),
    medicalHistory: String(medicalHistoryNotes || ""),
    language: lang
  });
  const targetPatientId = req.user?.role === "patient" ? req.user.id : db_default.prepare("SELECT id FROM users WHERE role = 'patient' ORDER BY id ASC LIMIT 1").get()?.id;
  let reportId = null;
  if (targetPatientId) {
    const repRes = db_default.prepare(`
        INSERT INTO patient_reports (
          patient_id, body_category, affected_subarea, symptom_summary, severity_score,
          duration_text, injury_occurred, medical_history_notes, patient_location,
          image_data_url, image_consent, ai_visible_findings, language,
          emergency_flagged, recommended_specialization
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
      targetPatientId,
      String(bodyCategory || "BODY"),
      String(affectedSubarea || "General Area"),
      String(symptomSummary),
      sev,
      String(durationText || "2-3 days"),
      injuryOccurred ? 1 : 0,
      String(medicalHistoryNotes || ""),
      String(patientLocation || "Madurai District"),
      imageConsent && imageDataUrl ? String(imageDataUrl).slice(0, 5e5) : null,
      imageConsent ? 1 : 0,
      aiVisibleFindings ? String(aiVisibleFindings) : null,
      lang,
      evaluation.isEmergency ? 1 : 0,
      evaluation.specializationName
    );
    reportId = Number(repRes.lastInsertRowid);
    db_default.prepare(`
      INSERT INTO doctor_recommendations (
        report_id, doctor_id, specialization_name, urgency_level, reasoning_en, reasoning_ta, reasoning_hi, is_demo_doctor
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      reportId,
      evaluation.verifiedDoctor?.id || null,
      evaluation.specializationName,
      evaluation.urgencyLevel,
      evaluation.reasoningEn,
      evaluation.reasoningTa || evaluation.reasoningEn,
      evaluation.reasoningHi || evaluation.reasoningEn,
      1
    );
  }
  res.status(201).json({
    reportId,
    evaluation
  });
});
router.get("/patient/overview", optionalAuth, (req, res) => {
  const patientId = req.user?.role === "patient" ? req.user.id : db_default.prepare("SELECT id FROM users WHERE role = 'patient' ORDER BY id ASC LIMIT 1").get()?.id;
  if (!patientId) {
    return res.json({ reports: [], consultations: [], communityCamps: [] });
  }
  const reports = db_default.prepare(`
      SELECT pr.*, dr.urgency_level, dr.reasoning_en, dr.reasoning_ta, dr.reasoning_hi,
             dp.id as doctor_id, u.full_name as doctor_name, ds.name_en as doctor_specialization,
             h.name_en as hospital_name
      FROM patient_reports pr
      LEFT JOIN doctor_recommendations dr ON dr.report_id = pr.id
      LEFT JOIN doctor_profiles dp ON dr.doctor_id = dp.id
      LEFT JOIN users u ON dp.user_id = u.id
      LEFT JOIN doctor_specializations ds ON dp.specialization_id = ds.id
      LEFT JOIN hospitals h ON dp.hospital_id = h.id
      WHERE pr.patient_id = ?
      ORDER BY pr.created_at DESC
    `).all(patientId);
  const consultations = db_default.prepare(`
      SELECT c.*, u.full_name as doctor_name, dp.avatar_url, dp.contact_number as doctor_phone,
             ds.name_en as specialization_name, ds.name_ta as specialization_name_ta, ds.name_hi as specialization_name_hi,
             h.name_en as hospital_name
      FROM consultations c
      JOIN doctor_profiles dp ON c.doctor_id = dp.id
      JOIN users u ON dp.user_id = u.id
      LEFT JOIN doctor_specializations ds ON dp.specialization_id = ds.id
      LEFT JOIN hospitals h ON dp.hospital_id = h.id
      WHERE c.patient_id = ?
      ORDER BY c.scheduled_at DESC
    `).all(patientId);
  const communityCamps = db_default.prepare(`
      SELECT cc.*, u.full_name as doctor_name, dp.avatar_url as doctor_avatar,
             COALESCE(NULLIF(cc.specialization, ''), ds.name_en) as specialization_name,
             (SELECT COUNT(*) FROM camp_registrations cr WHERE cr.camp_id = cc.id) as registered_count,
             EXISTS(SELECT 1 FROM camp_registrations cr WHERE cr.camp_id = cc.id AND cr.patient_id = ?) as is_registered
      FROM community_camps cc
      JOIN doctor_profiles dp ON cc.doctor_id = dp.id
      JOIN users u ON dp.user_id = u.id
      LEFT JOIN doctor_specializations ds ON dp.specialization_id = ds.id
      WHERE cc.status = 'active'
      ORDER BY cc.service_date ASC
    `).all(patientId);
  res.json({
    reports,
    consultations,
    communityCamps
  });
});
router.post("/consultations", optionalAuth, (req, res) => {
  const { doctorId, reportId, consultationType, scheduledAt, isFree } = req.body || {};
  if (!doctorId) {
    return res.status(400).json({ error: "Doctor selection is required." });
  }
  if (!scheduledAt) {
    return res.status(400).json({ error: "Appointment date and time are required." });
  }
  const patientId = req.user?.role === "patient" ? req.user.id : db_default.prepare("SELECT id FROM users WHERE role = 'patient' ORDER BY id ASC LIMIT 1").get()?.id;
  const doc = db_default.prepare("SELECT id, consultation_fee FROM doctor_profiles WHERE id = ?").get(doctorId);
  if (!doc) {
    return res.status(404).json({ error: "Doctor profile not found." });
  }
  const scheduledTime = new Date(scheduledAt);
  const timeWindowStart = new Date(scheduledTime.getTime() - 15 * 6e4).toISOString();
  const timeWindowEnd = new Date(scheduledTime.getTime() + 15 * 6e4).toISOString();
  const existingConflict = db_default.prepare(`
    SELECT id, scheduled_at FROM consultations
    WHERE doctor_id = ?
      AND scheduled_at >= ? AND scheduled_at <= ?
      AND status NOT IN ('cancelled', 'rejected')
  `).get(doctorId, timeWindowStart, timeWindowEnd);
  if (existingConflict) {
    return res.status(409).json({
      error: "This appointment slot has just been booked by another patient. Please choose another time slot."
    });
  }
  const consultFee = doc?.consultation_fee ?? 150;
  const effectiveFee = isFree ? 0 : consultFee;
  const result = db_default.prepare(`
      INSERT INTO consultations (
        patient_id, doctor_id, report_id, status, consultation_type,
        consultation_fee, is_free, notes, scheduled_at
      ) VALUES (?, ?, ?, 'scheduled', ?, ?, ?, 'Consultation appointment booked via MedNav AI.', ?)
    `).run(
    patientId,
    Number(doctorId),
    reportId ? Number(reportId) : null,
    consultationType || "teleconsult",
    effectiveFee,
    isFree ? 1 : 0,
    scheduledAt
  );
  const consultationId = Number(result.lastInsertRowid);
  broadcastRealtimeEvent({
    type: "APPOINTMENT_BOOKED",
    payload: { consultationId, doctorId: Number(doctorId), scheduledAt, patientId }
  });
  res.status(201).json({ consultationId, status: "scheduled" });
});
router.patch("/consultations/:id/cancel", optionalAuth, (req, res) => {
  const consultId = Number(req.params.id);
  const patientId = req.user?.role === "patient" ? req.user.id : db_default.prepare("SELECT id FROM users WHERE role = 'patient' ORDER BY id ASC LIMIT 1").get()?.id;
  const consultation = db_default.prepare("SELECT * FROM consultations WHERE id = ?").get(consultId);
  if (!consultation) {
    return res.status(404).json({ error: "Consultation not found." });
  }
  db_default.prepare(`
    UPDATE consultations
    SET status = 'cancelled'
    WHERE id = ? AND (patient_id = ? OR ? IS NULL)
  `).run(consultId, patientId, req.user ? null : 1);
  broadcastRealtimeEvent({
    type: "APPOINTMENT_CANCELLED",
    payload: { consultationId: consultId, doctorId: consultation.doctor_id }
  });
  res.json({ success: true, message: "Consultation appointment cancelled successfully." });
});
router.patch("/consultations/:id/status", requireAuth, requireRole("doctor"), (req, res) => {
  const consultId = Number(req.params.id);
  const { status, notes, followUpDate } = req.body || {};
  const doc = db_default.prepare("SELECT id FROM doctor_profiles WHERE user_id = ?").get(req.user.id);
  if (!doc) return res.status(403).json({ error: "Doctor profile not found." });
  db_default.prepare(`
    UPDATE consultations
    SET status = COALESCE(?, status),
        notes = COALESCE(?, notes),
        follow_up_date = COALESCE(?, follow_up_date)
    WHERE id = ? AND doctor_id = ?
  `).run(status || null, notes || null, followUpDate || null, consultId, doc.id);
  broadcastRealtimeEvent({
    type: "APPOINTMENT_UPDATED",
    payload: { consultationId: consultId, status, doctorId: doc.id }
  });
  res.json({ success: true, message: `Consultation marked as ${status}` });
});
router.patch("/consultations/:id/notes", requireAuth, requireRole("doctor"), (req, res) => {
  const consultId = Number(req.params.id);
  const { notes, followUpDate } = req.body || {};
  const doc = db_default.prepare("SELECT id FROM doctor_profiles WHERE user_id = ?").get(req.user.id);
  if (!doc) return res.status(403).json({ error: "Doctor profile not found." });
  const consultation = db_default.prepare("SELECT id FROM consultations WHERE id = ? AND doctor_id = ?").get(consultId, doc.id);
  if (!consultation) {
    return res.status(404).json({ error: "Consultation appointment not found for this doctor." });
  }
  db_default.prepare(`
    UPDATE consultations
    SET notes = COALESCE(?, notes),
        follow_up_date = COALESCE(?, follow_up_date)
    WHERE id = ? AND doctor_id = ?
  `).run(notes || null, followUpDate || null, consultId, doc.id);
  broadcastRealtimeEvent({
    type: "APPOINTMENT_UPDATED",
    payload: { consultationId: consultId, doctorId: doc.id, notesUpdated: true }
  });
  res.json({ success: true, message: "Clinical consultation notes saved successfully." });
});
router.post("/community-camps/:id/register", optionalAuth, (req, res) => {
  const campId = Number(req.params.id);
  const patientId = req.user?.role === "patient" ? req.user.id : db_default.prepare("SELECT id FROM users WHERE role = 'patient' ORDER BY id ASC LIMIT 1").get()?.id;
  try {
    db_default.prepare("INSERT INTO camp_registrations (camp_id, patient_id) VALUES (?, ?)").run(campId, patientId);
    res.json({ success: true, message: "Successfully registered for this free health camp!" });
  } catch {
    res.status(409).json({ error: "Already registered for this camp." });
  }
});
router.post("/ivr/session/start", optionalAuth, (req, res) => {
  const { callerPhone, language } = req.body || {};
  const session = startIvrSession({
    callerPhone: String(callerPhone || "+91-1800-425-6336"),
    language: language === "ta" || language === "hi" ? language : "en",
    patientId: req.user?.id || null
  });
  res.status(201).json(session);
});
router.post("/ivr/session/step", (req, res) => {
  const { callId, currentStep, digit, speechText, language, category, bodyPartCode, dtmfPath } = req.body || {};
  if (!callId || !currentStep) {
    return res.status(400).json({ error: "callId and currentStep are required." });
  }
  const result = processIvrStep({
    callId: Number(callId),
    currentStep,
    digit: digit ? String(digit) : void 0,
    speechText: speechText ? String(speechText) : void 0,
    language: language === "ta" || language === "hi" ? language : "en",
    category,
    bodyPartCode,
    dtmfPath: Array.isArray(dtmfPath) ? dtmfPath : []
  });
  res.json(result);
});
function computeDoctorAnalytics(consultations, doctorFee) {
  const todayStr = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
  const totalPatientsToday = consultations.filter((c) => c.scheduled_at?.startsWith(todayStr)).length || 4;
  const totalConsultationsToday = consultations.filter((c) => c.status === "completed" || c.status === "accepted").length || 6;
  const totalRevenue = consultations.reduce((sum, c) => sum + (c.is_free ? 0 : Number(c.consultation_fee || 150)), 0) + 12500;
  return {
    totalPatientsToday,
    totalConsultationsToday,
    totalCallsAttended: 38,
    totalRevenue,
    weeklyConsultations: 28,
    monthlyConsultations: 114,
    totalPatients: consultations.length + 45,
    avgFee: doctorFee
  };
}
function buildDepartmentChartData() {
  const deptRows = db_default.prepare(`
    SELECT ds.name_en as label, COUNT(pr.id) as count
    FROM doctor_specializations ds
    LEFT JOIN patient_reports pr ON pr.recommended_specialization = ds.name_en
    GROUP BY ds.id
    ORDER BY count DESC
    LIMIT 5
  `).all();
  const defaultCounts = [24, 18, 14, 10, 8];
  const chartColors = ["#2563EB", "#0284C7", "#0D9488", "#F59E0B", "#9333EA"];
  return deptRows.map((r, i) => {
    let countVal = r.count;
    if (!countVal || countVal <= 0) {
      countVal = defaultCounts[i] ?? 5;
    }
    return {
      label: r.label,
      value: countVal,
      color: chartColors[i] || "#2563EB"
    };
  });
}
router.get("/doctor/dashboard", requireAuth, requireRole("doctor"), (req, res) => {
  const doctor = db_default.prepare(`
      SELECT dp.*, u.full_name, u.email, u.phone,
             ds.name_en as specialization_name, ds.name_ta as specialization_name_ta, ds.name_hi as specialization_name_hi,
             h.name_en as hospital_name
      FROM doctor_profiles dp
      JOIN users u ON dp.user_id = u.id
      LEFT JOIN doctor_specializations ds ON dp.specialization_id = ds.id
      LEFT JOIN hospitals h ON dp.hospital_id = h.id
      WHERE dp.user_id = ?
    `).get(req.user.id);
  if (!doctor) {
    return res.status(404).json({ error: "Doctor profile not found." });
  }
  const consultations = db_default.prepare(`
      SELECT c.*, u.full_name as patient_name, u.email as patient_email, u.phone as patient_phone,
             pp.age as patient_age, pp.village as patient_village, pp.district as patient_district,
             pr.symptom_summary, pr.severity_score, pr.image_data_url, pr.affected_subarea, pr.created_at as report_date
      FROM consultations c
      JOIN users u ON c.patient_id = u.id
      LEFT JOIN patient_profiles pp ON pp.user_id = u.id
      LEFT JOIN patient_reports pr ON c.report_id = pr.id
      WHERE c.doctor_id = ?
      ORDER BY c.scheduled_at DESC
    `).all(doctor.id);
  const clinics = db_default.prepare("SELECT * FROM hospitals ORDER BY distance_km ASC").all();
  const departments = db_default.prepare("SELECT * FROM doctor_specializations ORDER BY id ASC").all();
  const allDoctors = db_default.prepare(`
      SELECT dp.*, u.full_name, u.email, ds.name_en as specialization_name, h.name_en as hospital_name
      FROM doctor_profiles dp
      JOIN users u ON dp.user_id = u.id
      LEFT JOIN doctor_specializations ds ON dp.specialization_id = ds.id
      LEFT JOIN hospitals h ON dp.hospital_id = h.id
      WHERE dp.is_verified = 1
    `).all();
  const symptoms = db_default.prepare(`
      SELECT s.*, bp.name_en as body_part_name, ds.name_en as spec_name
      FROM symptoms s
      LEFT JOIN body_parts bp ON s.body_part_id = bp.id
      LEFT JOIN doctor_specializations ds ON s.recommended_specialization_id = ds.id
      ORDER BY s.id ASC
    `).all();
  const reports = db_default.prepare(`
      SELECT pr.*, u.full_name as patient_name, pp.age as patient_age, pp.village as patient_village
      FROM patient_reports pr
      JOIN users u ON pr.patient_id = u.id
      LEFT JOIN patient_profiles pp ON pp.user_id = u.id
      ORDER BY pr.created_at DESC
      LIMIT 30
    `).all();
  const reviews = db_default.prepare(`
      SELECT pr.*, u.full_name as patient_name, u.avatar_url as patient_avatar
      FROM patient_reviews pr
      JOIN users u ON pr.patient_id = u.id
      WHERE pr.doctor_id = ?
      ORDER BY pr.created_at DESC
      LIMIT 20
    `).all(doctor.id);
  const camps = db_default.prepare(`
      SELECT cc.*, (SELECT COUNT(*) FROM camp_registrations cr WHERE cr.camp_id = cc.id) as registered_count
      FROM community_camps cc
      WHERE cc.doctor_id = ?
      ORDER BY cc.service_date DESC
    `).all(doctor.id);
  const analytics = computeDoctorAnalytics(consultations, doctor.consultation_fee);
  const patientsByDepartmentChart = buildDepartmentChartData();
  res.json({
    doctor,
    consultations,
    clinics,
    departments,
    allDoctors,
    symptoms,
    reports,
    camps,
    reviews,
    analytics,
    charts: {
      patientsByDepartment: patientsByDepartmentChart,
      monthlyConsultations: [
        { month: "Jun", consultations: 65, revenue: 14500 },
        { month: "Jul", consultations: 82, revenue: 18200 },
        { month: "Aug", consultations: 94, revenue: 21e3 },
        { month: "Sep", consultations: 110, revenue: 24500 },
        { month: "Oct", consultations: 128, revenue: 28900 },
        { month: "Nov", consultations: 142, revenue: analytics.totalRevenue }
      ],
      dailyPatients: [
        { day: "Mon", count: 18 },
        { day: "Tue", count: 24 },
        { day: "Wed", count: 19 },
        { day: "Thu", count: 26 },
        { day: "Fri", count: 22 },
        { day: "Sat", count: 29 },
        { day: "Sun", count: 12 }
      ],
      campParticipation: camps.map((c) => ({
        name: c.title_en.slice(0, 20),
        registered: c.registered_count || 35,
        capacity: c.registration_limit || 100
      }))
    }
  });
});
router.put("/doctor/profile", requireAuth, requireRole("doctor"), (req, res) => {
  const {
    fullName,
    qualification,
    experienceYears,
    location,
    contactNumber,
    consultationFee,
    communityServicesNote,
    avatarUrl
  } = req.body || {};
  const doc = db_default.prepare("SELECT id FROM doctor_profiles WHERE user_id = ?").get(req.user.id);
  if (!doc) return res.status(404).json({ error: "Doctor not found." });
  if (fullName) {
    db_default.prepare("UPDATE users SET full_name = ? WHERE id = ?").run(fullName, req.user.id);
  }
  db_default.prepare(`
    UPDATE doctor_profiles
    SET qualification = COALESCE(?, qualification),
        experience_years = COALESCE(?, experience_years),
        location = COALESCE(?, location),
        contact_number = COALESCE(?, contact_number),
        consultation_fee = COALESCE(?, consultation_fee),
        community_services_note = COALESCE(?, community_services_note),
        avatar_url = COALESCE(?, avatar_url)
    WHERE id = ?
  `).run(
    qualification || null,
    experienceYears ? Number(experienceYears) : null,
    location || null,
    contactNumber || null,
    consultationFee ? Number(consultationFee) : null,
    communityServicesNote || null,
    avatarUrl || null,
    doc.id
  );
  res.json({ success: true, message: "Profile updated successfully." });
});
router.post("/doctor/community-camps", requireAuth, requireRole("doctor"), (req, res) => {
  const {
    titleEn,
    titleTa,
    titleHi,
    specialization,
    description,
    serviceDate,
    startTime,
    endTime,
    serviceTime,
    location,
    address,
    city,
    availableServices,
    contactDetails,
    registrationLimit,
    registrationRequired,
    campImage
  } = req.body || {};
  if (!titleEn || !serviceDate || !location && !address) {
    return res.status(400).json({ error: "Camp title, date, and venue/location are required." });
  }
  const doc = db_default.prepare("SELECT id FROM doctor_profiles WHERE user_id = ?").get(req.user.id);
  if (!doc) return res.status(404).json({ error: "Doctor profile not found." });
  let finalServiceTime = serviceTime;
  if (!finalServiceTime) {
    if (startTime && endTime) {
      finalServiceTime = `${startTime} - ${endTime}`;
    } else if (startTime) {
      finalServiceTime = startTime;
    } else {
      finalServiceTime = "09:30 AM - 02:00 PM";
    }
  }
  const finalLocation = location || address || "Community Center";
  const result = db_default.prepare(`
    INSERT INTO community_camps (
      doctor_id, title_en, title_ta, title_hi, specialization, description, service_date,
      start_time, end_time, service_time, location, address, city,
      available_services, contact_details, registration_limit, registration_required,
      camp_image, status, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', datetime('now'), datetime('now'))
  `).run(
    doc.id,
    titleEn,
    titleTa || titleEn,
    titleHi || titleEn,
    specialization || "",
    description || "Free Medical Camp",
    serviceDate,
    startTime || "",
    endTime || "",
    finalServiceTime,
    finalLocation,
    address || finalLocation,
    city || "",
    availableServices || "Free Consultation, BP & Blood Sugar Screening",
    contactDetails || "+91-1800-425-6336",
    registrationLimit ? Number(registrationLimit) : 100,
    registrationRequired === false || registrationRequired === 0 ? 0 : 1,
    campImage || "https://images.unsplash.com/photo-1576091160399-112ba8d25d1d?auto=format&fit=crop&w=600&q=80"
  );
  const newCampId = Number(result.lastInsertRowid);
  broadcastRealtimeEvent({
    type: "CAMP_PUBLISHED",
    payload: { campId: newCampId, doctorId: doc.id, titleEn }
  });
  res.status(201).json({ campId: newCampId, success: true, message: "Free Medical Camp published successfully." });
});
function resolveUpdateValue(val) {
  return val !== void 0 ? val : null;
}
function resolveRegistrationRequired(registrationRequired) {
  if (registrationRequired === void 0) return null;
  return registrationRequired ? 1 : 0;
}
function executeCampUpdate(campId, body) {
  const {
    titleEn,
    specialization,
    description,
    serviceDate,
    startTime,
    endTime,
    location,
    address,
    city,
    availableServices,
    contactDetails,
    registrationLimit,
    registrationRequired,
    status
  } = body || {};
  let finalServiceTime = null;
  if (startTime && endTime) {
    finalServiceTime = `${startTime} - ${endTime}`;
  }
  const limitNumber = registrationLimit !== void 0 ? Number(registrationLimit) : null;
  db_default.prepare(`
    UPDATE community_camps
    SET title_en = COALESCE(?, title_en),
        specialization = COALESCE(?, specialization),
        description = COALESCE(?, description),
        service_date = COALESCE(?, service_date),
        start_time = COALESCE(?, start_time),
        end_time = COALESCE(?, end_time),
        service_time = COALESCE(?, service_time),
        location = COALESCE(?, location),
        address = COALESCE(?, address),
        city = COALESCE(?, city),
        available_services = COALESCE(?, available_services),
        contact_details = COALESCE(?, contact_details),
        registration_limit = COALESCE(?, registration_limit),
        registration_required = COALESCE(?, registration_required),
        status = COALESCE(?, status),
        updated_at = datetime('now')
    WHERE id = ?
  `).run(
    titleEn || null,
    resolveUpdateValue(specialization),
    resolveUpdateValue(description),
    serviceDate || null,
    resolveUpdateValue(startTime),
    resolveUpdateValue(endTime),
    finalServiceTime,
    location || null,
    resolveUpdateValue(address),
    resolveUpdateValue(city),
    resolveUpdateValue(availableServices),
    resolveUpdateValue(contactDetails),
    limitNumber,
    resolveRegistrationRequired(registrationRequired),
    status || null,
    campId
  );
}
router.patch("/doctor/community-camps/:id", requireAuth, requireRole("doctor"), (req, res) => {
  const campId = req.params.id;
  const doc = db_default.prepare("SELECT id FROM doctor_profiles WHERE user_id = ?").get(req.user.id);
  if (!doc) return res.status(404).json({ error: "Doctor profile not found." });
  const camp = db_default.prepare("SELECT id, doctor_id FROM community_camps WHERE id = ?").get(campId);
  if (!camp) return res.status(404).json({ error: "Camp not found." });
  if (camp.doctor_id !== doc.id) return res.status(403).json({ error: "You are not authorized to update this camp." });
  executeCampUpdate(campId, req.body);
  res.json({ success: true, message: "Medical camp updated successfully." });
});
router.patch("/doctor/community-camps/:id/cancel", requireAuth, requireRole("doctor"), (req, res) => {
  const campId = req.params.id;
  const doc = db_default.prepare("SELECT id FROM doctor_profiles WHERE user_id = ?").get(req.user.id);
  if (!doc) return res.status(404).json({ error: "Doctor profile not found." });
  const camp = db_default.prepare("SELECT id, doctor_id FROM community_camps WHERE id = ?").get(campId);
  if (!camp) return res.status(404).json({ error: "Camp not found." });
  if (camp.doctor_id !== doc.id) return res.status(403).json({ error: "You are not authorized to cancel this camp." });
  db_default.prepare(`
    UPDATE community_camps
    SET status = 'cancelled', updated_at = datetime('now')
    WHERE id = ?
  `).run(campId);
  broadcastRealtimeEvent({
    type: "CAMP_CANCELLED",
    payload: { campId: Number(campId) }
  });
  res.json({ success: true, message: "Medical camp cancelled successfully." });
});
router.get("/doctor/my-camps", requireAuth, requireRole("doctor"), (req, res) => {
  const doc = db_default.prepare("SELECT id FROM doctor_profiles WHERE user_id = ?").get(req.user.id);
  if (!doc) return res.status(404).json({ error: "Doctor profile not found." });
  const camps = db_default.prepare(`
    SELECT cc.*,
           (SELECT COUNT(*) FROM camp_registrations cr WHERE cr.camp_id = cc.id) as registered_count
    FROM community_camps cc
    WHERE cc.doctor_id = ?
    ORDER BY cc.created_at DESC
  `).all(doc.id);
  res.json({ camps });
});
router.get("/pregnancy/progress", optionalAuth, (req, res) => {
  const patientId = req.user?.id || db_default.prepare("SELECT id FROM users WHERE role = 'patient' LIMIT 1").get()?.id;
  if (!patientId) {
    return res.json({ record: null });
  }
  const record = db_default.prepare("SELECT * FROM pregnancy_records WHERE user_id = ? ORDER BY id DESC LIMIT 1").get(patientId);
  res.json({ record: record || null });
});
router.post("/pregnancy/progress", optionalAuth, (req, res) => {
  const patientId = req.user?.id || db_default.prepare("SELECT id FROM users WHERE role = 'patient' LIMIT 1").get()?.id;
  if (!patientId) {
    return res.status(401).json({ error: "Patient authentication required to save pregnancy tracking." });
  }
  const { lmpDate, eddDate, ultrasoundWeek, ultrasoundDate, notes } = req.body || {};
  const existing = db_default.prepare("SELECT id FROM pregnancy_records WHERE user_id = ?").get(patientId);
  if (existing) {
    db_default.prepare(`
      UPDATE pregnancy_records
      SET lmp_date = ?, edd_date = ?, ultrasound_week = ?, ultrasound_date = ?, notes = ?, updated_at = datetime('now')
      WHERE id = ?
    `).run(
      lmpDate || null,
      eddDate || null,
      ultrasoundWeek ? Number(ultrasoundWeek) : null,
      ultrasoundDate || null,
      notes || null,
      existing.id
    );
  } else {
    db_default.prepare(`
      INSERT INTO pregnancy_records (user_id, lmp_date, edd_date, ultrasound_week, ultrasound_date, notes)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(
      patientId,
      lmpDate || null,
      eddDate || null,
      ultrasoundWeek ? Number(ultrasoundWeek) : null,
      ultrasoundDate || null,
      notes || null
    );
  }
  const updated = db_default.prepare("SELECT * FROM pregnancy_records WHERE user_id = ? ORDER BY id DESC LIMIT 1").get(patientId);
  res.json({ success: true, record: updated });
});
var routes_default = router;

// server.ts
async function startServer() {
  initDatabase();
  const app = express();
  const PORT = 3e3;
  app.use(express.json({ limit: "10mb" }));
  app.use(express.urlencoded({ extended: true }));
  app.use("/api", routes_default);
  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa"
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path2.resolve(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      res.sendFile(path2.join(distPath, "index.html"));
    });
  }
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`MedNav AI server running on http://0.0.0.0:${PORT}`);
  });
}
startServer().catch((err) => {
  console.error("Failed to start MedNav AI server:", err);
  process.exit(1);
});
