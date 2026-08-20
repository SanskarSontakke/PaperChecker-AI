# Supabase Storage Bucket — `exam-files`

The bucket is **private** and its RLS policies are managed entirely through migrations (`supabase/migrations/20260701121647_scope_storage_policies_to_exam_owner.sql`) — there is nothing to configure by hand in the Dashboard. This replaces the earlier "make it public + broad authenticated policies" setup, which allowed any signed-up user to read, overwrite, or delete any file in the bucket.

## How access works now

Every object path in the bucket is `<prefix>/<examId>/...`:

```
exam-files/
├── question-papers/{examId}/{filename}
├── answer-keys/{examId}/{filename}
└── submissions/{examId}/{studentId}/{filename}
```

A Postgres function, `public.owns_exam_storage_object(name)`, extracts the `examId` segment from the path and checks it belongs to a class owned by the calling teacher (`exams → classes → teacher_id = auth.uid()`). Storage policies for `SELECT`/`INSERT`/`UPDATE`/`DELETE` all call this function — so a teacher can only ever touch files under their own exams.

- **Frontend**: `exam.service.ts` and `grading.service.ts` upload through the normal authenticated Supabase client, and store the *storage path* (not a public URL) in `question_paper_url` / `answer_key_url` / `submission_url`.
- **Edge function** (`grade-submission`): uses the service-role key, which bypasses storage RLS entirely, and downloads files directly by path — so grading works the same regardless of the bucket's public/private flag. It re-validates ownership itself before touching anything (see `SUPABASE_SCHEMA.md`).

## If you need to bootstrap a fresh project

Run `supabase/schema.sql` (creates the bucket as private and applies these policies) — no manual Dashboard steps required.

## Troubleshooting

**"new row violates row-level security policy" on upload** — the exam row must exist *before* you upload files for it (the app already does this: `createExam()` then `uploadQuestionPaper()`/`uploadAnswerKey()`). If you're testing manually, make sure the `exams` row referenced by the path's `examId` exists and its class's `teacher_id` matches your logged-in user.

**"Object not found" during grading** — check `submissions.submission_url` / `exams.answer_key_url` actually hold a storage *path* (e.g. `submissions/<uuid>/<uuid>/file.pdf`), not a leftover public URL from before this fix.
