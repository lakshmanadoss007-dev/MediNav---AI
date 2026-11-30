export type Language = 'en' | 'ta' | 'hi';
export type UserRole = 'patient' | 'doctor' | 'admin';

export interface AuthUser {
  id: string | number;
  email: string;
  role: UserRole;
  full_name: string;
  phone?: string;
  preferred_language: Language;
  avatar_url?: string;
  location?: string;
  age?: number | null;
}

export interface SymptomItem {
  id: number;
  body_part_id: number;
  name_en: string;
  name_ta: string;
  name_hi: string;
  is_red_flag: number;
  recommended_specialization_id: number;
  follow_up_question_en: string;
  follow_up_question_ta: string;
  follow_up_question_hi: string;
  spec_en?: string;
  spec_ta?: string;
  spec_hi?: string;
}

export interface BodyPartItem {
  id: number;
  category: 'LEGS' | 'HANDS' | 'BODY' | 'HEAD' | 'CONFIDENTIAL';
  code: string;
  name_en: string;
  name_ta: string;
  name_hi: string;
  default_specialization_id: number;
  default_spec_en: string;
  default_spec_ta: string;
  default_spec_hi: string;
  symptoms?: SymptomItem[];
}

export interface DoctorItem {
  id: number;
  user_id: number;
  full_name: string;
  email: string;
  avatar_url: string;
  qualification: string;
  registration_number: string;
  specialization_id: number;
  specialization_name: string;
  specialization_name_ta?: string;
  specialization_name_hi?: string;
  department_code?: string;
  experience_years: number;
  hospital_id?: number;
  hospital_name?: string;
  hospital_name_ta?: string;
  hospital_name_hi?: string;
  hospital_phone?: string;
  location: string;
  contact_number: string;
  consultation_fee: number;
  free_consultations_count: number;
  community_services_note?: string;
  is_verified: number;
  is_demo: number;
  is_active?: number;
  avg_rating: number;
  review_count?: number;
  availability?: Array<{
    id: number;
    day_of_week: string;
    start_time: string;
    end_time: string;
    is_available: number;
    teleconsult_enabled: number;
  }>;
}

export interface HospitalItem {
  id: number;
  name_en: string;
  name_ta?: string;
  name_hi?: string;
  type: string;
  address: string;
  district: string;
  phone: string;
  latitude: number;
  longitude: number;
  emergency_24x7: number;
  distance_km: number;
  doctors_count?: number;
}

export interface CommunityCampItem {
  id: number;
  doctor_id: number;
  doctor_name: string;
  doctor_avatar?: string;
  specialization_name?: string;
  title: string;
  description: string;
  date: string;
  time: string;
  location: string;
  available_services: string;
  contact_details: string;
  registration_limit: number;
  registered_count: number;
  camp_image?: string;
  is_registered?: boolean;
}

export interface TriageEvaluation {
  urgencyLevel: 'emergency' | 'urgent' | 'routine';
  isEmergency: boolean;
  specializationCode: string;
  specializationName: string;
  specializationNameTa?: string;
  specializationNameHi?: string;
  verifiedDoctor: DoctorItem | null;
  reasoningEn: string;
  reasoningTa?: string;
  reasoningHi?: string;
  bodyPart: BodyPartItem | null;
}
