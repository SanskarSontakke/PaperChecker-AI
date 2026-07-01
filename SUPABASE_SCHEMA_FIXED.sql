-- PaperChecker Database Schema (SUPABASE-COMPATIBLE)
-- This version avoids permission issues with storage.objects
-- Run this entire script in Supabase SQL Editor

-- 1. ENABLE EXTENSIONS
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 2. TEACHERS TABLE
CREATE TABLE IF NOT EXISTS public.teachers (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  name TEXT,
  avatar_url TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. CLASSES TABLE
CREATE TABLE IF NOT EXISTS public.classes (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  teacher_id UUID NOT NULL REFERENCES public.teachers(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  division TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. STUDENTS TABLE
CREATE TABLE IF NOT EXISTS public.students (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  class_id UUID NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  roll_number TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(class_id, roll_number)
);

-- 5. EXAMS TABLE
CREATE TABLE IF NOT EXISTS public.exams (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  class_id UUID NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  date DATE NOT NULL,
  total_marks INTEGER NOT NULL,
  question_paper_url TEXT,
  answer_key_url TEXT,
  grading_difficulty TEXT DEFAULT 'medium' CHECK (grading_difficulty IN ('easy', 'medium', 'hard')),
  handwriting_check BOOLEAN DEFAULT false,
  handwriting_max_marks INTEGER DEFAULT 0,
  grammar_check BOOLEAN DEFAULT false,
  grammar_max_marks INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 6. SUBMISSIONS TABLE
CREATE TABLE IF NOT EXISTS public.submissions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  exam_id UUID NOT NULL REFERENCES public.exams(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  submission_url TEXT,
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'graded', 'error')),
  marks_obtained DECIMAL,
  ai_response JSONB,
  error_message TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  graded_at TIMESTAMPTZ,
  UNIQUE(exam_id, student_id)
);

-- 7. ENABLE ROW LEVEL SECURITY (RLS)
ALTER TABLE public.teachers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.classes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.students ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.submissions ENABLE ROW LEVEL SECURITY;

-- 8. RLS POLICIES
-- Teachers: Only access own records
CREATE POLICY "teachers_self_management" ON public.teachers
  FOR ALL USING ((SELECT auth.uid()) = id);

-- Classes: Teachers access their own classes
CREATE POLICY "classes_teacher_access" ON public.classes
  FOR ALL USING (teacher_id = (SELECT auth.uid()));

-- Students: Teachers access students in their classes
CREATE POLICY "students_teacher_access" ON public.students
  FOR ALL USING (EXISTS (
    SELECT 1 FROM public.classes
    WHERE id = students.class_id
    AND teacher_id = (SELECT auth.uid())
  ));

-- Exams: Teachers access exams in their classes
CREATE POLICY "exams_teacher_access" ON public.exams
  FOR ALL USING (EXISTS (
    SELECT 1 FROM public.classes
    WHERE id = exams.class_id
    AND teacher_id = (SELECT auth.uid())
  ));

-- Submissions: Teachers access submissions for their exams
CREATE POLICY "submissions_teacher_access" ON public.submissions
  FOR ALL USING (EXISTS (
    SELECT 1 FROM public.exams
    JOIN public.classes ON public.exams.class_id = public.classes.id
    WHERE public.exams.id = submissions.exam_id
    AND public.classes.teacher_id = (SELECT auth.uid())
  ));

-- Service role full access (for Edge Functions)
CREATE POLICY "service_role_full_access" ON public.submissions
  FOR ALL TO service_role USING (true) WITH CHECK (true);

-- 9. ENABLE REALTIME FOR LIVE UPDATES
ALTER PUBLICATION supabase_realtime ADD TABLE public.submissions;

-- 10. TRIGGER FOR NEW USERS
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
