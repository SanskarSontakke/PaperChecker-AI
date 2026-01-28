-- PaperChecker Database Schema (PERFORMANCE OPTIMIZED)
-- INSTRUCTIONS: CLEAR YOUR SQL EDITOR and run this entire script to FIX performance warnings.

-- 1. STAGING: Drop existing policies to ensure a clean state
DO $$ 
DECLARE 
    r RECORD;
BEGIN
    FOR r IN (SELECT policyname, tablename FROM pg_policies WHERE schemaname = 'public') LOOP
        EXECUTE 'DROP POLICY IF EXISTS ' || quote_ident(r.policyname) || ' ON ' || quote_ident(r.tablename);
    END LOOP;
    EXECUTE 'DROP POLICY IF EXISTS "storage_authenticated_upload" ON storage.objects';
    EXECUTE 'DROP POLICY IF EXISTS "storage_public_read" ON storage.objects';
    EXECUTE 'DROP POLICY IF EXISTS "storage_authenticated_delete" ON storage.objects';
END $$;

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 2. TABLES
CREATE TABLE IF NOT EXISTS public.teachers (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  name TEXT,
  avatar_url TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.classes (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  teacher_id UUID NOT NULL REFERENCES public.teachers(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  division TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.students (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  class_id UUID NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  roll_number TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(class_id, roll_number)
);

CREATE TABLE IF NOT EXISTS public.exams (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  class_id UUID NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  date DATE NOT NULL,
  total_marks INTEGER NOT NULL,
  question_paper_url TEXT,
  answer_key_url TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.submissions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  exam_id UUID NOT NULL REFERENCES public.exams(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  submission_url TEXT,
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'graded', 'error')),
  marks_obtained DECIMAL,
  ai_response JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  graded_at TIMESTAMPTZ,
  UNIQUE(exam_id, student_id)
);

-- 3. ENABLE RLS
ALTER TABLE public.teachers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.classes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.students ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.submissions ENABLE ROW LEVEL SECURITY;

-- 4. POLICIES (OPTIMIZED for PERFORMANCE)
-- Wrapping auth.uid() in (SELECT auth.uid()) prevents re-evaluation per row.

-- TEACHERS
CREATE POLICY "teachers_self_management" ON public.teachers FOR ALL USING ((SELECT auth.uid()) = id);

-- CLASSES
CREATE POLICY "classes_teacher_access" ON public.classes FOR ALL USING (teacher_id = (SELECT auth.uid()));

-- STUDENTS
CREATE POLICY "students_teacher_access" ON public.students FOR ALL 
USING (EXISTS (SELECT 1 FROM public.classes WHERE id = students.class_id AND teacher_id = (SELECT auth.uid())));

-- EXAMS
CREATE POLICY "exams_teacher_access" ON public.exams FOR ALL 
USING (EXISTS (SELECT 1 FROM public.classes WHERE id = exams.class_id AND teacher_id = (SELECT auth.uid())));

-- SUBMISSIONS
CREATE POLICY "submissions_teacher_access" ON public.submissions FOR ALL 
USING (EXISTS (
  SELECT 1 FROM public.exams 
  JOIN public.classes ON public.exams.class_id = public.classes.id 
  WHERE public.exams.id = submissions.exam_id 
  AND public.classes.teacher_id = (SELECT auth.uid())
));

-- 5. STORAGE (OPTIMIZED)
-- Ensure bucket exists
INSERT INTO storage.buckets (id, name, public)
VALUES ('exam-files', 'exam-files', true)
ON CONFLICT (id) DO NOTHING;

-- Storage Policies
-- Note: We avoid 'ALTER TABLE storage.objects' as it often requires superuser permissions.
-- Policies below will work if RLS is enabled (which is the default for Supabase storage).

DO $$ 
BEGIN
    -- 1. Public Read Access
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Public Read Access' AND tablename = 'objects' AND schemaname = 'storage') THEN
        CREATE POLICY "Public Read Access" ON storage.objects FOR SELECT USING (bucket_id = 'exam-files');
    END IF;

    -- 2. Authenticated Upload Access
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Authenticated Upload Access' AND tablename = 'objects' AND schemaname = 'storage') THEN
        CREATE POLICY "Authenticated Upload Access" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'exam-files');
    END IF;

    -- 3. Authenticated Delete Access
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Authenticated Delete Access' AND tablename = 'objects' AND schemaname = 'storage') THEN
        CREATE POLICY "Authenticated Delete Access" ON storage.objects FOR DELETE TO authenticated USING (bucket_id = 'exam-files');
    END IF;

    -- 4. Authenticated Update Access (Needed for AI to update records if required)
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Authenticated Update Access' AND tablename = 'objects' AND schemaname = 'storage') THEN
        CREATE POLICY "Authenticated Update Access" ON storage.objects FOR UPDATE TO authenticated USING (bucket_id = 'exam-files');
    END IF;
END $$;


-- 6. HARDENED TRIGGER for new users
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER 
LANGUAGE plpgsql 
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.teachers (id, email, name, avatar_url)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name'),
    NEW.raw_user_meta_data->>'avatar_url'
  )
  ON CONFLICT (id) DO UPDATE SET
    email = EXCLUDED.email,
    name = COALESCE(EXCLUDED.name, public.teachers.name),
    avatar_url = COALESCE(EXCLUDED.avatar_url, public.teachers.avatar_url);
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
