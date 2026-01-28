
-- Storage Bucket Policy Fix
-- Run this in Supabase SQL Editor

-- 1. Create bucket if not exists
INSERT INTO storage.buckets (id, name, public) 
VALUES ('exam-files', 'exam-files', true)
ON CONFLICT (id) DO NOTHING;

-- 2. Enable RLS
ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;

-- 3. Policy: Public Read Access
CREATE POLICY "Public Read Access"
ON storage.objects FOR SELECT
USING ( bucket_id = 'exam-files' );

-- 4. Policy: Authenticated Upload Access
CREATE POLICY "Authenticated Upload Access"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK ( bucket_id = 'exam-files' );

-- 5. Policy: Authenticated Delete Access
CREATE POLICY "Authenticated Delete Access"
ON storage.objects FOR DELETE
TO authenticated
USING ( bucket_id = 'exam-files' );
