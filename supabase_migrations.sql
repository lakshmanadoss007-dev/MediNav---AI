-- ==============================================================================
-- MedNav AI - Full Supabase PostgreSQL Database Schema & RLS Setup
-- ==============================================================================

-- 1. EXTENSIONS
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 2. ENUMS & TYPES
DO $$ BEGIN
    CREATE TYPE user_role AS ENUM ('patient', 'doctor', 'admin');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- 3. PROFILES TABLE (Linked with Supabase auth.users)
CREATE TABLE IF NOT EXISTS public.profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    full_name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    phone TEXT,
    role user_role NOT NULL DEFAULT 'patient',
    preferred_language TEXT DEFAULT 'en',
    avatar_url TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Index on role for fast lookups
CREATE INDEX IF NOT EXISTS idx_profiles_role ON public.profiles(role);

-- Helper security definer function to get current user role without triggering recursive RLS
CREATE OR REPLACE FUNCTION public.get_current_user_role()
RETURNS user_role
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT role FROM public.profiles WHERE id = auth.uid();
$$;

-- 4. PATIENT PROFILES
CREATE TABLE IF NOT EXISTS public.patient_profiles (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
    date_of_birth DATE,
    gender TEXT,
    blood_group TEXT,
    address TEXT,
    emergency_contact TEXT,
    allergies TEXT[] DEFAULT ARRAY[]::TEXT[],
    chronic_conditions TEXT[] DEFAULT ARRAY[]::TEXT[],
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. DOCTORS TABLE
CREATE TABLE IF NOT EXISTS public.doctors (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
    specialization TEXT NOT NULL,
    qualification TEXT,
    experience INTEGER DEFAULT 0,
    hospital_name TEXT,
    consultation_fee NUMERIC(10,2) DEFAULT 0.00,
    rating NUMERIC(3,2) DEFAULT 4.8,
    availability JSONB DEFAULT '["09:00 AM", "10:00 AM", "11:30 AM", "02:00 PM", "04:00 PM"]'::JSONB,
    verification_status BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 6. HOSPITALS TABLE
CREATE TABLE IF NOT EXISTS public.hospitals (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name TEXT NOT NULL,
    address TEXT NOT NULL,
    phone TEXT,
    location JSONB, -- { lat: float, lng: float, city: text }
    services TEXT[] DEFAULT ARRAY[]::TEXT[],
    emergency_available BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 7. APPOINTMENTS TABLE
CREATE TABLE IF NOT EXISTS public.appointments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    patient_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    doctor_id UUID REFERENCES public.doctors(id) ON DELETE SET NULL,
    hospital_name TEXT,
    appointment_date DATE NOT NULL,
    appointment_time TEXT NOT NULL,
    reason TEXT,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'completed', 'cancelled')),
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_appointments_patient ON public.appointments(patient_id);
CREATE INDEX IF NOT EXISTS idx_appointments_doctor ON public.appointments(doctor_id);

-- 8. CHAT HISTORY TABLE
CREATE TABLE IF NOT EXISTS public.chat_history (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    message TEXT NOT NULL,
    response TEXT NOT NULL,
    language TEXT DEFAULT 'en',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_chat_history_user ON public.chat_history(user_id);

-- 9. MEDICAL REPORTS TABLE
CREATE TABLE IF NOT EXISTS public.medical_reports (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    patient_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    report_name TEXT NOT NULL,
    report_type TEXT,
    file_path TEXT NOT NULL,
    description TEXT,
    file_size BIGINT,
    mime_type TEXT,
    uploaded_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_medical_reports_patient ON public.medical_reports(patient_id);

-- 10. HEALTH RECORDS TABLE
CREATE TABLE IF NOT EXISTS public.health_records (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    patient_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    record_type TEXT NOT NULL,
    record_data JSONB NOT NULL DEFAULT '{}'::JSONB,
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_health_records_patient ON public.health_records(patient_id);

-- 11. NOTIFICATIONS TABLE
CREATE TABLE IF NOT EXISTS public.notifications (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    type TEXT DEFAULT 'info',
    is_read BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notifications_user ON public.notifications(user_id);

-- ==============================================================================
-- 12. AUTOMATIC PROFILE CREATION TRIGGER ON SIGNUP
-- ==============================================================================
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    INSERT INTO public.profiles (
        id,
        full_name,
        email,
        phone,
        role,
        preferred_language
    )
    VALUES (
        NEW.id,
        COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1)),
        NEW.email,
        NEW.raw_user_meta_data->>'phone',
        -- Public registrations default strictly to 'patient' to avoid privilege escalation
        'patient',
        COALESCE(NEW.raw_user_meta_data->>'preferred_language', 'en')
    )
    ON CONFLICT (id) DO UPDATE SET
        full_name = EXCLUDED.full_name,
        email = EXCLUDED.email;

    -- Also create base patient_profile
    INSERT INTO public.patient_profiles (user_id)
    VALUES (NEW.id)
    ON CONFLICT (user_id) DO NOTHING;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ==============================================================================
-- 13. ROW LEVEL SECURITY (RLS) POLICIES
-- ==============================================================================

-- Enable RLS on all tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.patient_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.doctors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hospitals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.appointments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chat_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.medical_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.health_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

-- ------------------------------------------------------------------------------
-- PROFILES POLICIES
-- ------------------------------------------------------------------------------
-- Anyone authenticated or public can read doctor profiles
DROP POLICY IF EXISTS "Anyone can view doctor profiles" ON public.profiles;
CREATE POLICY "Anyone can view doctor profiles"
    ON public.profiles FOR SELECT
    USING (role = 'doctor');

-- Users can read their own profile; Admins can read all profiles
DROP POLICY IF EXISTS "Users view own profile or Admin reads all" ON public.profiles;
CREATE POLICY "Users view own profile or Admin reads all"
    ON public.profiles FOR SELECT
    USING (
        auth.uid() = id
        OR public.get_current_user_role() = 'admin'
    );

-- Users can update their own profile, but cannot elevate their role to doctor/admin
DROP POLICY IF EXISTS "Users update own profile" ON public.profiles;
CREATE POLICY "Users update own profile"
    ON public.profiles FOR UPDATE
    USING (auth.uid() = id)
    WITH CHECK (
        auth.uid() = id
        AND (role = (SELECT role FROM public.profiles WHERE id = auth.uid()) OR public.get_current_user_role() = 'admin')
    );

-- Admins can update any profile
DROP POLICY IF EXISTS "Admins can update any profile" ON public.profiles;
CREATE POLICY "Admins can update any profile"
    ON public.profiles FOR ALL
    USING (public.get_current_user_role() = 'admin');

-- ------------------------------------------------------------------------------
-- PATIENT PROFILES POLICIES
-- ------------------------------------------------------------------------------
DROP POLICY IF EXISTS "Patients manage own profile" ON public.patient_profiles;
CREATE POLICY "Patients manage own profile"
    ON public.patient_profiles FOR ALL
    USING (auth.uid() = user_id OR public.get_current_user_role() = 'admin');

-- Doctors can view patient profile only if they have an active appointment with that patient
DROP POLICY IF EXISTS "Doctors can view appointed patient profiles" ON public.patient_profiles;
CREATE POLICY "Doctors can view appointed patient profiles"
    ON public.patient_profiles FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM public.appointments a
            JOIN public.doctors d ON d.id = a.doctor_id
            WHERE d.user_id = auth.uid() AND a.patient_id = public.patient_profiles.user_id
        )
    );

-- ------------------------------------------------------------------------------
-- DOCTORS POLICIES
-- ------------------------------------------------------------------------------
-- Everyone can view verified doctors (or doctors themselves & admin view all)
DROP POLICY IF EXISTS "Public can view verified doctors" ON public.doctors;
CREATE POLICY "Public can view verified doctors"
    ON public.doctors FOR SELECT
    USING (
        verification_status = TRUE
        OR auth.uid() = user_id
        OR public.get_current_user_role() = 'admin'
    );

-- Doctors can update their own doctor record
DROP POLICY IF EXISTS "Doctors manage own record" ON public.doctors;
CREATE POLICY "Doctors manage own record"
    ON public.doctors FOR UPDATE
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id AND verification_status = (SELECT verification_status FROM public.doctors WHERE user_id = auth.uid()));

-- Admins can insert/update/delete doctors
DROP POLICY IF EXISTS "Admins manage all doctors" ON public.doctors;
CREATE POLICY "Admins manage all doctors"
    ON public.doctors FOR ALL
    USING (public.get_current_user_role() = 'admin');

-- ------------------------------------------------------------------------------
-- HOSPITALS POLICIES
-- ------------------------------------------------------------------------------
-- Publicly readable
DROP POLICY IF EXISTS "Anyone can view hospitals" ON public.hospitals;
CREATE POLICY "Anyone can view hospitals"
    ON public.hospitals FOR SELECT
    USING (true);

-- Admins can manage hospitals
DROP POLICY IF EXISTS "Admins manage hospitals" ON public.hospitals;
CREATE POLICY "Admins manage hospitals"
    ON public.hospitals FOR ALL
    USING (public.get_current_user_role() = 'admin');

-- ------------------------------------------------------------------------------
-- APPOINTMENTS POLICIES
-- ------------------------------------------------------------------------------
-- Patients can view their own appointments
DROP POLICY IF EXISTS "Patients view own appointments" ON public.appointments;
CREATE POLICY "Patients view own appointments"
    ON public.appointments FOR SELECT
    USING (
        auth.uid() = patient_id
        OR EXISTS (
            SELECT 1 FROM public.doctors d
            WHERE d.id = public.appointments.doctor_id AND d.user_id = auth.uid()
        )
        OR public.get_current_user_role() = 'admin'
    );

-- Patients can create appointments for themselves
DROP POLICY IF EXISTS "Patients create own appointments" ON public.appointments;
CREATE POLICY "Patients create own appointments"
    ON public.appointments FOR INSERT
    WITH CHECK (auth.uid() = patient_id);

-- Patients can update/cancel their own appointment; Doctors can update status of their appointments
DROP POLICY IF EXISTS "Update appointments" ON public.appointments;
CREATE POLICY "Update appointments"
    ON public.appointments FOR UPDATE
    USING (
        auth.uid() = patient_id
        OR EXISTS (
            SELECT 1 FROM public.doctors d
            WHERE d.id = public.appointments.doctor_id AND d.user_id = auth.uid()
        )
        OR public.get_current_user_role() = 'admin'
    );

-- ------------------------------------------------------------------------------
-- CHAT HISTORY POLICIES
-- ------------------------------------------------------------------------------
DROP POLICY IF EXISTS "Users manage own chat history" ON public.chat_history;
CREATE POLICY "Users manage own chat history"
    ON public.chat_history FOR ALL
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

-- ------------------------------------------------------------------------------
-- MEDICAL REPORTS POLICIES
-- ------------------------------------------------------------------------------
DROP POLICY IF EXISTS "Patients view and upload own reports" ON public.medical_reports;
CREATE POLICY "Patients view and upload own reports"
    ON public.medical_reports FOR ALL
    USING (
        auth.uid() = patient_id
        OR EXISTS (
            SELECT 1 FROM public.appointments a
            JOIN public.doctors d ON d.id = a.doctor_id
            WHERE d.user_id = auth.uid() AND a.patient_id = public.medical_reports.patient_id
        )
        OR public.get_current_user_role() = 'admin'
    )
    WITH CHECK (auth.uid() = patient_id);

-- ------------------------------------------------------------------------------
-- HEALTH RECORDS POLICIES
-- ------------------------------------------------------------------------------
DROP POLICY IF EXISTS "Patients view and manage own health records" ON public.health_records;
CREATE POLICY "Patients view and manage own health records"
    ON public.health_records FOR ALL
    USING (
        auth.uid() = patient_id
        OR EXISTS (
            SELECT 1 FROM public.appointments a
            JOIN public.doctors d ON d.id = a.doctor_id
            WHERE d.user_id = auth.uid() AND a.patient_id = public.health_records.patient_id
        )
        OR public.get_current_user_role() = 'admin'
    )
    WITH CHECK (auth.uid() = patient_id);

-- ------------------------------------------------------------------------------
-- NOTIFICATIONS POLICIES
-- ------------------------------------------------------------------------------
DROP POLICY IF EXISTS "Users manage own notifications" ON public.notifications;
CREATE POLICY "Users manage own notifications"
    ON public.notifications FOR ALL
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

-- ==============================================================================
-- 14. SUPABASE STORAGE BUCKET POLICIES (FOR 'medical-reports')
-- ==============================================================================
-- In Supabase Storage, buckets can be created via the Storage UI or SQL:
INSERT INTO storage.buckets (id, name, public)
VALUES ('medical-reports', 'medical-reports', FALSE)
ON CONFLICT (id) DO NOTHING;

-- Storage RLS:
-- 1. Users can upload to medical-reports if the object name starts with their auth.uid()
DROP POLICY IF EXISTS "Authenticated users upload their own reports" ON storage.objects;
CREATE POLICY "Authenticated users upload their own reports"
    ON storage.objects FOR INSERT
    WITH CHECK (
        bucket_id = 'medical-reports'
        AND auth.uid()::text = (storage.foldername(name))[1]
    );

-- 2. Users can read/download their own reports
DROP POLICY IF EXISTS "Users read own reports" ON storage.objects;
CREATE POLICY "Users read own reports"
    ON storage.objects FOR SELECT
    USING (
        bucket_id = 'medical-reports'
        AND (
            auth.uid()::text = (storage.foldername(name))[1]
            OR public.get_current_user_role() = 'admin'
        )
    );

-- 3. Users can delete their own reports
DROP POLICY IF EXISTS "Users delete own reports" ON storage.objects;
CREATE POLICY "Users delete own reports"
    ON storage.objects FOR DELETE
    USING (
        bucket_id = 'medical-reports'
        AND auth.uid()::text = (storage.foldername(name))[1]
    );
