# PaperChecker Supabase Database Schema

The SQL itself lives in code, not duplicated here — this file only describes what's there and where to find it, so it can't drift out of sync with reality again.

## Where the schema actually lives

| File | Purpose |
|---|---|
| [`supabase/schema.sql`](supabase/schema.sql) | Single consolidated bootstrap file — run this on a **fresh** Supabase project to reproduce the current schema in one pass. |
| [`supabase/migrations/`](supabase/migrations/) | The incremental history, in order. On an **existing** project, prefer applying these in sequence (or via `supabase db push` / the Supabase MCP `apply_migration` tool) rather than re-running `schema.sql`. |

## Tables

`teachers`, `classes`, `students`, `exams`, `submissions`, `grading_rate_limits` — see `supabase/schema.sql` for exact columns, constraints, and defaults.

## Access model

- **Row Level Security** is enabled on every table. Teachers can only read/write rows in classes they own (enforced via `teacher_id = auth.uid()`, or a join back to it).
- The `grade-submission` edge function uses the **service-role key**, which bypasses RLS — so it re-checks ownership explicitly in code (exam → class → `teacher_id`, and student → class) before doing any work. See `supabase/functions/grade-submission/index.ts`.
- **Storage** (`exam-files` bucket) is **private**. Access is scoped per-object via `public.owns_exam_storage_object()`, which checks that the exam id embedded in the object's path belongs to a class owned by the calling teacher. Nothing is publicly readable by URL.
- **Rate limiting** for grading requests is enforced server-side via `public.check_and_increment_rate_limit()`, called only by the edge function's service-role client (not exposed to `authenticated` via PostgREST).

## One thing you must set yourself

`ALLOWED_ORIGINS` — the edge function's CORS allowlist — isn't a database setting, so it can't be applied via SQL/MCP. Set it via:

```
supabase secrets set ALLOWED_ORIGINS=https://your-production-domain.com,http://localhost:4200
```

It defaults to `http://localhost:4200` if unset, so local dev keeps working without this.
