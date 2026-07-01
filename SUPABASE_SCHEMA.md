# PaperChecker Supabase Database Schema

## Quick Setup
Run all SQL scripts in order in your Supabase SQL Editor:
1. `schema.sql` - Main schema (run this first)
2. `migrations/add_error_message.sql` - Add error tracking
3. `migrations/add_handwriting_grammar_to_exams.sql` - Add handwriting/grammar checks
4. `fix-bucket.sql` - Configure storage bucket

---

## Complete SQL Schema (All-in-One)

```sql
-- PaperChecker Database Schema (PERFORMANCE OPTIMIZED)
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

-- 9. STORAGE SETUP
-- Create bucket
INSERT INTO storage.buckets (id, name, public) 
VALUES ('exam-files', 'exam-files', true)
ON CONFLICT (id) DO NOTHING;

-- Enable RLS on storage
ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;

-- Storage Policies
CREATE POLICY "Public Read Access" ON storage.objects 
  FOR SELECT USING (bucket_id = 'exam-files');

CREATE POLICY "Authenticated Upload Access" ON storage.objects 
  FOR INSERT TO authenticated 
  WITH CHECK (bucket_id = 'exam-files');

CREATE POLICY "Authenticated Delete Access" ON storage.objects 
  FOR DELETE TO authenticated 
  USING (bucket_id = 'exam-files');

CREATE POLICY "Authenticated Update Access" ON storage.objects 
  FOR UPDATE TO authenticated 
  USING (bucket_id = 'exam-files');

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

-- 11. ENABLE REALTIME FOR LIVE UPDATES
ALTER PUBLICATION supabase_realtime ADD TABLE public.submissions;
```

---

## Table Relationships

```
┌─────────────────────────────────────┐
│          auth.users                 │
│  (Supabase Auth - External)         │
└──────────────┬──────────────────────┘
               │ references id
               ▼
┌─────────────────────────────────────┐
│          teachers                   │
│  id (FK: auth.users)                │
│  email, name, avatar_url            │
│  created_at                         │
└──────────────┬──────────────────────┘
               │ teacher_id
               ▼
┌─────────────────────────────────────┐
│          classes                    │
│  id, teacher_id (FK)                │
│  name, division, created_at         │
└──────────────┬──────────────────────┘
               │ class_id
               ├─────────────┬─────────────┐
               ▼             ▼             ▼
         ┌─────────────┐ ┌─────────────┐
         │  students   │ │    exams    │
         │  id, class_id  │  id, class_id  │
         │  name, roll    │  name, date,   │
         │  _number      │  total_marks, etc
         └─────┬────────┘ └──────┬──────┘
               │                 │
               │                 │
               └────────┬────────┘
                        ▼
              ┌─────────────────────┐
              │   submissions       │
              │  id, exam_id        │
              │  student_id (FK)    │
              │  status, marks,     │
              │  ai_response, etc   │
              └─────────────────────┘
```

---

## Column Details

### teachers
- `id` (UUID, PK) - From Supabase Auth
- `email` (TEXT) - User email
- `name` (TEXT) - Full name
- `avatar_url` (TEXT) - Profile picture URL
- `created_at` (TIMESTAMPTZ) - Account creation timestamp

### classes
- `id` (UUID, PK) - Auto-generated
- `teacher_id` (UUID, FK) - References teachers.id
- `name` (TEXT) - Class name
- `division` (TEXT) - Class section/division
- `created_at` (TIMESTAMPTZ)

### students
- `id` (UUID, PK) - Auto-generated
- `class_id` (UUID, FK) - References classes.id
- `name` (TEXT) - Student name
- `roll_number` (TEXT) - Unique within class
- `created_at` (TIMESTAMPTZ)
- **UNIQUE constraint**: (class_id, roll_number)

### exams
- `id` (UUID, PK) - Auto-generated
- `class_id` (UUID, FK) - References classes.id
- `name` (TEXT) - Exam name
- `date` (DATE) - Exam date
- `total_marks` (INTEGER) - Maximum marks
- `question_paper_url` (TEXT) - Link to question paper PDF
- `answer_key_url` (TEXT) - Link to answer key PDF
- `grading_difficulty` (TEXT) - 'easy', 'medium', 'hard' (default: 'medium')
- `handwriting_check` (BOOLEAN) - Enable handwriting check
- `handwriting_max_marks` (INTEGER) - Deduction for poor handwriting
- `grammar_check` (BOOLEAN) - Enable grammar check
- `grammar_max_marks` (INTEGER) - Deduction for grammar errors
- `created_at` (TIMESTAMPTZ)

### submissions
- `id` (UUID, PK) - Auto-generated
- `exam_id` (UUID, FK) - References exams.id
- `student_id` (UUID, FK) - References students.id
- `submission_url` (TEXT) - URL to student's answer sheet PDF
- `status` (TEXT) - 'pending', 'processing', 'graded', 'error'
- `marks_obtained` (DECIMAL) - AI-assigned marks
- `ai_response` (JSONB) - Complete grading result (JSON)
- `error_message` (TEXT) - Error details if grading failed
- `created_at` (TIMESTAMPTZ) - Submission time
- `graded_at` (TIMESTAMPTZ) - Grading completion time
- **UNIQUE constraint**: (exam_id, student_id)

---

## Storage Bucket

**Bucket Name**: `exam-files` (Public)

**Folder Structure**:
```
exam-files/
├── question-papers/
│   └── {exam_id}/
│       └── question.pdf
├── answer-keys/
│   └── {exam_id}/
│       └── answer-key.pdf
└── submissions/
    └── {exam_id}/
        └── {student_id}/
            └── {submission_filename}.pdf
```

---

## How to Set Up

### Via Supabase CLI (Local Development)
```bash
cd supabase
supabase start
# Then run schema.sql in local SQL editor
```

### Via Supabase Dashboard (Cloud Project)
1. Go to SQL Editor in your Supabase Dashboard
2. Create a new query
3. Paste the complete SQL schema above
4. Click "Run"
5. Configure environment variables with your Supabase URL and keys

---

## Environment Configuration

Set these in your `.env.local`:
```
NVIDIA_API_KEY=your_nvidia_api_key_here
```

In Supabase Edge Function secrets:
```bash
supabase secrets set NVIDIA_API_KEY=your_key_here
```

---

## Key Features

✅ **Row Level Security (RLS)**: Teachers only access their own data
✅ **Cascading Deletes**: Deleting a class deletes all related records
✅ **Real-time Updates**: Submissions table has realtime enabled
✅ **Service Role Access**: Edge Functions can update submissions
✅ **Public Storage**: PDFs accessible via public URLs
✅ **Unique Constraints**: Prevent duplicate submissions
✅ **Auto Timestamps**: created_at and graded_at fields
