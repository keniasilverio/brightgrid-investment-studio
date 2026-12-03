#private workspace — activation checklist

The company board is now cloud-backed: `src/routes/_authenticated/portfolio.tsx` reads and writes company-specific tasks to Supabase. It does **not** use localStorage as a fallback and does **not** embed private company financial data in the repo.

## One-time administration (required before confidential use)

1. In the **correct Lovable Cloud / Supabase project**, apply `supabase/migrations/20261118_private_company_workspace.sql` **once**, using the SQL editor / migration system with trusted administrative privileges. A GitHub commit by itself does not apply the SQL migration. The migration creates company/membership/group/task tables with RLS.
2. Sign in to the app using the actual account that should administer the company workspace (or confirm it exists under Supabase Authentication → Users).
3. In the **Supabase SQL editor**, replace `YOUR_EXISTING_LOGIN_EMAIL` with the exact email of that account and run this trusted bootstrap SQL:

```sql
BEGIN;
INSERT INTO public.companies(name)
VALUES ('Example Company')
ON CONFLICT (name) DO NOTHING;

INSERT INTO public.company_memberships(company_id, user_id, role)
SELECT c.id, u.id, 'admin'
FROM public.companies AS c
JOIN auth.users AS u ON lower(u.email) = lower('YOUR_EXISTING_LOGIN_EMAIL')
WHERE c.name = 'Example Company'
ON CONFLICT (company_id, user_id) DO UPDATE SET role = EXCLUDED.role;
COMMIT;

SELECT c.name, m.role, u.email
FROM public.company_memberships m
JOIN public.companies c ON c.id = m.company_id
JOIN auth.users u ON u.id = m.user_id
WHERE c.name = 'Example Company';
```

The final query must return the intended user with `admin`. If it returns no rows, **stop** — do not import company data. Memberships must be provisioned through a trusted admin path; untrusted frontend clients have no permission to grant access.

4. In Supabase Auth / Lovable Cloud settings, disable public self-registration (or configure invitations only). The app removes the signup button, but backend-side restrictions are also necessary.
5. Publish the current frontend commit in Lovable if GitHub sync does not automatically deploy it.
6. Verify with two accounts: the admin sees `Example Company` and can save a test task; an authenticated user **without** membership sees zero company rows/tasks and no private data. Check after refreshing and signing in on a second device. Only after this test import private company data.

## Import

Use the **Import workspace JSON** control in **Company Workspace** with `company_workspace_import.json` from the conversation, or a validated file of format `brightgrid-workspace-v1`. The import is scoped to the signed-in company's exact name. It creates missing work groups and tasks and skips existing matching task titles. RLS authorizes every database operation.

Original map statuses are **not** an approval record. Historical `Done` imports remain unapproved until an authorized reviewer explicitly approves. Changes to title, notes, owner, group, or deadline invalidate previous review approval and reopen a completed task in Data Review. When a task is moved to Done via the application, its review must already be approved.

## Invite future company colleagues

Create/invite the person through the trusted Supabase authentication/admin interface. Once their user UUID is available, an administrator may add the UUID to `company_memberships` with role `viewer`, `editor`, or `reviewer`. Do **not** share a password. Regular users have no client permission to grant membership.

## Scope and known limits

- This protects **company work groups and tasks**. Existing valuation `projects` retain their earlier per-owner RLS and are not yet associated with a company. Do not infer that every app module is multi-user or company-scoped.
- Task fields auto-save about 900 ms after typing stops; each write is sent to Supabase. Cloud storage requires a working connection. Failed saves display errors. Confirm the save message before closing a tab with recent edits.
- This migration has not been applied to the live database through GitHub, and the live application has not been tested with real member/nonmember sessions from this repository change alone.
- The import is not one atomic transaction; a partial import can be retried because matching tasks are skipped.
- Protect administrator credentials, turn on MFA where supported, verify backups, and treat all company financial files as confidential.
