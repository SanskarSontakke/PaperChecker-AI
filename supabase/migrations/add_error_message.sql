-- Migration: Add error_message column to submissions table
-- Run this in Supabase SQL Editor

-- Add error_message column to track error details
ALTER TABLE public.submissions 
ADD COLUMN IF NOT EXISTS error_message TEXT;

-- Update grading_difficulty column on exams table if not exists
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_schema = 'public' 
        AND table_name = 'exams' 
        AND column_name = 'grading_difficulty'
    ) THEN
        ALTER TABLE public.exams 
        ADD COLUMN grading_difficulty TEXT DEFAULT 'medium' 
        CHECK (grading_difficulty IN ('easy', 'medium', 'hard'));
    END IF;
END $$;

-- Policy for service role to update submissions (used by Edge Function)
-- This allows the Edge Function to update any submission using the service role key
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies 
        WHERE policyname = 'service_role_full_access' 
        AND tablename = 'submissions'
    ) THEN
        CREATE POLICY "service_role_full_access" ON public.submissions
        FOR ALL TO service_role USING (true) WITH CHECK (true);
    END IF;
END $$;

-- Enable realtime for submissions table (for live status updates)
ALTER PUBLICATION supabase_realtime ADD TABLE public.submissions;
