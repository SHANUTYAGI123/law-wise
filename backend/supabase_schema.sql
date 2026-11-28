-- ============================================================
-- LawWise — Supabase PostgreSQL Schema
-- Run this entire script in: Supabase Dashboard → SQL Editor
-- ============================================================

-- 1. PROFILES (extends auth.users — one row per user)
CREATE TABLE IF NOT EXISTS public.profiles (
  id               uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  name             text NOT NULL DEFAULT '',
  role             text NOT NULL DEFAULT 'client' CHECK (role IN ('client', 'lawyer', 'admin')),
  profile_pic      text NOT NULL DEFAULT '',
  languages        text[] NOT NULL DEFAULT ARRAY['English'],

  -- Lawyer-only fields (NULL for clients/admins)
  practice_area    text,
  bar_number       text,
  experience       int,
  consultation_fee int,
  is_approved      boolean NOT NULL DEFAULT false,
  rating           numeric NOT NULL DEFAULT 5.0,
  earnings         int NOT NULL DEFAULT 0,

  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now()
);

-- Auto-update updated_at trigger function
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS profiles_updated_at ON public.profiles;
CREATE TRIGGER profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- Auto-create profile row when a new user signs up via Supabase Auth
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (
    id, 
    name, 
    role, 
    profile_pic,
    practice_area,
    bar_number,
    experience,
    consultation_fee,
    is_approved
  )
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'name', ''),
    COALESCE(NEW.raw_user_meta_data->>'role', 'client'),
    COALESCE(NEW.raw_user_meta_data->>'profilePic', ''),
    NEW.raw_user_meta_data->>'practiceArea',
    NEW.raw_user_meta_data->>'barNumber',
    (NEW.raw_user_meta_data->>'experience')::int,
    (NEW.raw_user_meta_data->>'consultationFee')::int,
    COALESCE((NEW.raw_user_meta_data->>'isApproved')::boolean, CASE WHEN NEW.raw_user_meta_data->>'role' = 'lawyer' THEN false ELSE true END)
  )
  ON CONFLICT (id) DO UPDATE SET
    name = EXCLUDED.name,
    role = EXCLUDED.role,
    practice_area = COALESCE(EXCLUDED.practice_area, public.profiles.practice_area),
    bar_number = COALESCE(EXCLUDED.bar_number, public.profiles.bar_number),
    consultation_fee = COALESCE(EXCLUDED.consultation_fee, public.profiles.consultation_fee);
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();


-- 2. SLOTS
CREATE TABLE IF NOT EXISTS public.slots (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  lawyer_id   uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  date        text NOT NULL,        -- YYYY-MM-DD
  start_time  text NOT NULL,        -- HH:MM
  end_time    text NOT NULL,
  status      text NOT NULL DEFAULT 'available' CHECK (status IN ('available', 'booked')),
  created_at  timestamptz NOT NULL DEFAULT now(),

  UNIQUE (lawyer_id, date, start_time)
);

CREATE INDEX IF NOT EXISTS slots_lawyer_date ON public.slots (lawyer_id, date);


-- 3. APPOINTMENTS
CREATE TABLE IF NOT EXISTS public.appointments (
  id                           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id                    uuid NOT NULL REFERENCES public.profiles(id),
  lawyer_id                    uuid NOT NULL REFERENCES public.profiles(id),
  slot_id                      uuid NOT NULL REFERENCES public.slots(id),
  date                         text NOT NULL,
  start_time                   text NOT NULL,
  end_time                     text NOT NULL,
  status                       text NOT NULL DEFAULT 'pending'
                                 CHECK (status IN ('pending','accepted','rejected','completed','cancelled')),
  case_description             text NOT NULL,
  ai_practice_area_suggestion  text,
  payment_id                   text,
  payment_status               text NOT NULL DEFAULT 'pending'
                                 CHECK (payment_status IN ('pending','paid','refunded')),
  ai_summary                   text NOT NULL DEFAULT '',
  follow_up_reminder           text NOT NULL DEFAULT '',
  cancellation_reason          text,
  created_at                   timestamptz NOT NULL DEFAULT now(),
  updated_at                   timestamptz NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS appointments_updated_at ON public.appointments;
CREATE TRIGGER appointments_updated_at
  BEFORE UPDATE ON public.appointments
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE INDEX IF NOT EXISTS appointments_client ON public.appointments (client_id);
CREATE INDEX IF NOT EXISTS appointments_lawyer ON public.appointments (lawyer_id);


-- 4. MESSAGES
CREATE TABLE IF NOT EXISTS public.messages (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  appointment_id  uuid NOT NULL REFERENCES public.appointments(id) ON DELETE CASCADE,
  sender_id       uuid NOT NULL REFERENCES public.profiles(id),
  content         text NOT NULL DEFAULT '',
  image           text NOT NULL DEFAULT '',
  created_at      timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS messages_appointment ON public.messages (appointment_id, created_at);


-- 5. LEGAL OPINIONS
CREATE TABLE IF NOT EXISTS public.legal_opinions (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  appointment_id   uuid NOT NULL UNIQUE REFERENCES public.appointments(id) ON DELETE CASCADE,
  client_id        uuid NOT NULL REFERENCES public.profiles(id),
  lawyer_id        uuid NOT NULL REFERENCES public.profiles(id),
  legal_assessment text NOT NULL,
  recommendations  jsonb NOT NULL DEFAULT '[]'::jsonb,
  notes            text NOT NULL DEFAULT '',
  created_at       timestamptz NOT NULL DEFAULT now()
);


-- 6. REPORTS (Legal documents AI analysis)
CREATE TABLE IF NOT EXISTS public.reports (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id       uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  file_name       text NOT NULL,
  file_url        text NOT NULL DEFAULT '',
  extracted_text  text NOT NULL,
  status          text NOT NULL DEFAULT 'completed'
                  CHECK (status IN ('processing', 'completed', 'failed')),
  error           text,
  error_code      text,
  analysis        jsonb NOT NULL DEFAULT '{}'::jsonb,
  chat_history    jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now()
);

-- Idempotent schema migration for existing deployments
ALTER TABLE public.reports ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'completed';
ALTER TABLE public.reports ADD COLUMN IF NOT EXISTS error text;
ALTER TABLE public.reports ADD COLUMN IF NOT EXISTS error_code text;
ALTER TABLE public.reports ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

CREATE INDEX IF NOT EXISTS reports_client ON public.reports (client_id, created_at DESC);
CREATE INDEX IF NOT EXISTS reports_status ON public.reports (status);


-- ============================================================
-- Row Level Security (RLS)
-- The backend uses SUPABASE_SERVICE_ROLE_KEY which bypasses RLS.
-- ============================================================
ALTER TABLE public.profiles       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.slots          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.appointments   ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.legal_opinions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reports        ENABLE ROW LEVEL SECURITY;

-- Allow authenticated users to view profiles
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Anyone can view lawyer profiles' AND tablename = 'profiles') THEN
    CREATE POLICY "Anyone can view lawyer profiles" ON public.profiles FOR SELECT USING (true);
  END IF;
END $$;

-- ============================================================
-- 7. Supabase Storage Bucket for File & Image Uploads
-- ============================================================
INSERT INTO storage.buckets (id, name, public)
VALUES ('lawwise', 'lawwise', true)
ON CONFLICT (id) DO UPDATE SET public = true;

-- Allow public read access to the lawwise bucket files
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Public Access to LawWise Bucket' AND tablename = 'objects') THEN
    CREATE POLICY "Public Access to LawWise Bucket"
      ON storage.objects FOR SELECT
      USING (bucket_id = 'lawwise');
  END IF;
END $$;

