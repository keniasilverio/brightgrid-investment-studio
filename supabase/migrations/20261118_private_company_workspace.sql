-- Private, invitation-only company workspace foundation.
-- Apply in Supabase SQL editor after reviewing the bootstrap instructions.
-- Existing personal project RLS is intentionally unchanged until migration.
CREATE TABLE IF NOT EXISTS public.companies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS public.company_memberships (
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('admin','editor','reviewer','viewer')),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(company_id,user_id)
);
CREATE TABLE IF NOT EXISTS public.company_work_groups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  name text NOT NULL,
  group_type text NOT NULL DEFAULT 'portfolio' CHECK (group_type IN ('portfolio','project','department','other')),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(company_id,name)
);
CREATE UNIQUE INDEX IF NOT EXISTS company_work_groups_company_id_id_key ON public.company_work_groups(company_id,id);
CREATE TABLE IF NOT EXISTS public.company_tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  group_id uuid NOT NULL REFERENCES public.company_work_groups(id) ON DELETE CASCADE,
  title text NOT NULL,
  status text NOT NULL DEFAULT 'todo' CHECK (status IN ('todo','in_progress','data_review','blocked','done')),
  owner_id uuid REFERENCES auth.users(id),
  owner_label text NOT NULL DEFAULT 'Unassigned',
  notes text NOT NULL DEFAULT '',
  review_notes text NOT NULL DEFAULT '',
  review_status text NOT NULL DEFAULT 'not_submitted' CHECK (review_status IN ('not_submitted','pending','changes_requested','approved')),
  reviewer_id uuid REFERENCES auth.users(id),
  reviewed_at timestamptz,
  due_date date,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (company_id,group_id) REFERENCES public.company_work_groups(company_id,id)
);
-- Composite key needed for same-company group references.
CREATE INDEX IF NOT EXISTS company_tasks_company_group_idx ON public.company_tasks(company_id,group_id,status);
ALTER TABLE public.companies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.company_memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.company_work_groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.company_tasks ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.companies,public.company_memberships,public.company_work_groups,public.company_tasks FROM anon;
GRANT SELECT ON public.companies,public.company_memberships TO authenticated;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.company_work_groups,public.company_tasks TO authenticated;
-- SECURITY DEFINER only checks current user's membership. No client-side membership creation.
CREATE OR REPLACE FUNCTION public.is_company_member(target_company uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
 SELECT EXISTS (SELECT 1 FROM public.company_memberships m
 WHERE m.company_id=target_company AND m.user_id=(SELECT auth.uid()))
$$;
CREATE OR REPLACE FUNCTION public.is_company_reviewer(target_company uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
 SELECT EXISTS (SELECT 1 FROM public.company_memberships m
 WHERE m.company_id=target_company AND m.user_id=(SELECT auth.uid())
 AND m.role IN ('admin','reviewer'))
$$;
CREATE OR REPLACE FUNCTION public.is_company_editor(target_company uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
 SELECT EXISTS (SELECT 1 FROM public.company_memberships m
 WHERE m.company_id=target_company AND m.user_id=(SELECT auth.uid())
 AND m.role IN ('admin','editor'))
$$;
REVOKE ALL ON FUNCTION public.is_company_member(uuid),public.is_company_editor(uuid),public.is_company_reviewer(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_company_member(uuid),public.is_company_editor(uuid),public.is_company_reviewer(uuid) TO authenticated;
CREATE POLICY "company visible to members" ON public.companies FOR SELECT TO authenticated USING (public.is_company_member(id));
CREATE POLICY "membership visible to company members" ON public.company_memberships FOR SELECT TO authenticated USING (public.is_company_member(company_id));
CREATE POLICY "work groups read by members" ON public.company_work_groups FOR SELECT TO authenticated USING (public.is_company_member(company_id));
CREATE POLICY "work groups write by editors" ON public.company_work_groups FOR INSERT TO authenticated WITH CHECK (public.is_company_editor(company_id));
CREATE POLICY "work groups update by editors" ON public.company_work_groups FOR UPDATE TO authenticated USING (public.is_company_editor(company_id)) WITH CHECK (public.is_company_editor(company_id));
CREATE POLICY "work groups delete by editors" ON public.company_work_groups FOR DELETE TO authenticated USING (public.is_company_editor(company_id));
CREATE POLICY "tasks read by members" ON public.company_tasks FOR SELECT TO authenticated USING (public.is_company_member(company_id));
CREATE POLICY "tasks insert by editors" ON public.company_tasks FOR INSERT TO authenticated WITH CHECK (public.is_company_editor(company_id));
CREATE POLICY "tasks update by editors" ON public.company_tasks FOR UPDATE TO authenticated USING (public.is_company_editor(company_id)) WITH CHECK (public.is_company_editor(company_id));
CREATE POLICY "tasks update by reviewers" ON public.company_tasks FOR UPDATE TO authenticated USING (public.is_company_reviewer(company_id)) WITH CHECK (public.is_company_reviewer(company_id));
CREATE POLICY "tasks delete by editors" ON public.company_tasks FOR DELETE TO authenticated USING (public.is_company_editor(company_id));
-- No INSERT/UPDATE/DELETE grant for memberships or companies to browser clients.
-- Provision the first company and its admin via trusted SQL/service-role operation only.

-- Approval is a separate, authenticated action; imported "Done" items are not automatically approved.
CREATE OR REPLACE FUNCTION public.enforce_company_task_review()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.review_status = 'approved' THEN RAISE EXCEPTION 'Cannot preapprove imported tasks'; END IF;
    NEW.reviewer_id := NULL;
    NEW.reviewed_at := NULL;
  ELSE
    IF NEW.company_id IS DISTINCT FROM OLD.company_id THEN
      RAISE EXCEPTION 'Tasks cannot change company';
    END IF;
    -- Reviewer-only accounts may sign off or request changes, but may not
    -- rewrite financial task content, ownership, status, group or deadlines.
    IF public.is_company_reviewer(NEW.company_id)
       AND NOT public.is_company_editor(NEW.company_id)
       AND (NEW.group_id, NEW.title, NEW.status, NEW.owner_id, NEW.owner_label, NEW.notes, NEW.due_date, NEW.sort_order)
           IS DISTINCT FROM
           (OLD.group_id, OLD.title, OLD.status, OLD.owner_id, OLD.owner_label, OLD.notes, OLD.due_date, OLD.sort_order) THEN
      RAISE EXCEPTION 'Reviewers cannot change task content';
    END IF;
    IF (NEW.reviewer_id, NEW.reviewed_at) IS DISTINCT FROM (OLD.reviewer_id, OLD.reviewed_at) THEN
      RAISE EXCEPTION 'Review metadata cannot be assigned directly';
    END IF;
    IF NEW.review_notes IS DISTINCT FROM OLD.review_notes
       AND NOT public.is_company_reviewer(NEW.company_id) THEN
      RAISE EXCEPTION 'Only a reviewer can change review notes';
    END IF;
    -- A substantive edit after approval invalidates the earlier sign-off.
    IF OLD.review_status = 'approved' AND
       (NEW.title, NEW.notes, NEW.owner_label, NEW.group_id, NEW.due_date)
       IS DISTINCT FROM
       (OLD.title, OLD.notes, OLD.owner_label, OLD.group_id, OLD.due_date) THEN
      NEW.review_status := 'pending';
      NEW.reviewer_id := NULL;
      NEW.reviewed_at := NULL;
      IF NEW.status = 'done' THEN NEW.status := 'data_review'; END IF;
    END IF;
    IF NEW.review_status = 'approved' AND OLD.review_status IS DISTINCT FROM 'approved' THEN
      IF NOT public.is_company_reviewer(NEW.company_id) THEN RAISE EXCEPTION 'Reviewer permission required'; END IF;
      NEW.reviewer_id := (SELECT auth.uid());
      NEW.reviewed_at := now();
    ELSIF NEW.review_status IS DISTINCT FROM OLD.review_status THEN
      NEW.reviewer_id := NULL;
      NEW.reviewed_at := NULL;
    END IF;
    IF NEW.status = 'done' AND OLD.status IS DISTINCT FROM 'done'
       AND NEW.review_status <> 'approved' THEN
      RAISE EXCEPTION 'Approve data review before marking as done';
    END IF;
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END $$;
CREATE TRIGGER company_task_review_guard BEFORE INSERT OR UPDATE ON public.company_tasks
FOR EACH ROW EXECUTE FUNCTION public.enforce_company_task_review();

-- Only administrators with trusted database access can provision a company or membership.
-- Disable self-registration in Supabase Auth settings; UI-level sign-up removal alone is not sufficient.
