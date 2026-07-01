# Supabase Storage Bucket Setup Guide

## Storage Configuration (Do NOT run in SQL Editor)

Due to Supabase permission restrictions on `storage.objects`, configure the storage bucket via the **Supabase Dashboard UI** instead of SQL:

### Step 1: Create Storage Bucket

1. Go to **Storage** → **Buckets** in Supabase Dashboard
2. Click **New Bucket**
3. Configure:
   - **Name**: `exam-files`
   - **Public bucket**: ✅ **ENABLED** (toggle ON)
   - **File size limit**: 100 MB (or higher)
4. Click **Create Bucket**

### Step 2: Set Up Folder Structure

Create these folders in the `exam-files` bucket:
```
exam-files/
├── question-papers/
├── answer-keys/
└── submissions/
```

To create folders:
1. Click into `exam-files` bucket
2. Click **New Folder** button
3. Name it `question-papers`
4. Repeat for `answer-keys` and `submissions`

### Step 3: Configure Storage Policies (via Dashboard)

1. In `exam-files` bucket, click **Policies** tab
2. Click **New Policy** → **For queries only**

**Policy 1: Public Read Access**
- Template: `SELECT`
- Policy name: `Public Read Access`
- Allowed: ✓
- Click **Review** → **Save policy**

**Policy 2: Authenticated Users Can Upload**
- Template: `INSERT`
- Policy name: `Authenticated Upload Access`
- Allowed for: `authenticated` users
- Click **Review** → **Save policy**

**Policy 3: Authenticated Users Can Delete**
- Template: `DELETE`
- Policy name: `Authenticated Delete Access`
- Allowed for: `authenticated` users
- Click **Review** → **Save policy**

---

## Storage URL Format

Once configured, your files will be accessible at:

```
https://{PROJECT_ID}.supabase.co/storage/v1/object/public/exam-files/{path}/{filename}
```

**Example**:
```
https://tyezxnwussfrsxxziuhq.supabase.co/storage/v1/object/public/exam-files/submissions/exam-123/student-456/answers.pdf
```

---

## File Upload Flow

When a student submits an answer sheet:

1. **Frontend uploads to**: `/exam-files/submissions/{exam_id}/{student_id}/{filename}.pdf`
2. **Supabase returns public URL**
3. **URL stored in** `submissions.submission_url` column
4. **Edge Function accesses** the PDF via public URL for grading

---

## Troubleshooting

### "Access Denied" on uploads
- Verify `exam-files` bucket is **Public** (toggle ON)
- Check "Authenticated Upload Access" policy exists
- Ensure user is logged in

### "File not found" when grading
- Verify submission file exists in `exam-files/submissions/`
- Check the stored URL in `submissions.submission_url`
- Confirm file permissions are public

### Storage quota exceeded
- Go to **Billing** → check storage usage
- Delete old submissions or upgrade plan
- 100GB free tier per month for new projects

---

## SQL Verification (Optional)

After manual setup, you can verify via SQL:

```sql
-- Check bucket exists
SELECT id, name, public FROM storage.buckets WHERE id = 'exam-files';

-- Check policies exist
SELECT policyname, tablename FROM pg_policies 
WHERE schemaname = 'storage' AND tablename = 'objects';

-- List all files in bucket
SELECT name FROM storage.objects WHERE bucket_id = 'exam-files';
```

Run these in the SQL Editor to confirm setup is complete.
