CREATE TABLE public.projects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL DEFAULT auth.uid(),
  name text NOT NULL,
  technology text NOT NULL DEFAULT 'pv',
  country text NOT NULL DEFAULT 'DE',
  location text,
  assumptions jsonb NOT NULL DEFAULT '{}'::jsonb,
  assumptions_version int NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.projects TO authenticated;
GRANT ALL ON public.projects TO service_role;
ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own projects select" ON public.projects FOR SELECT TO authenticated USING (owner_id = auth.uid());
CREATE POLICY "own projects insert" ON public.projects FOR INSERT TO authenticated WITH CHECK (owner_id = auth.uid());
CREATE POLICY "own projects update" ON public.projects FOR UPDATE TO authenticated USING (owner_id = auth.uid()) WITH CHECK (owner_id = auth.uid());
CREATE POLICY "own projects delete" ON public.projects FOR DELETE TO authenticated USING (owner_id = auth.uid());

CREATE TABLE public.valuation_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  owner_id uuid NOT NULL DEFAULT auth.uid(),
  assumptions_version int NOT NULL,
  inputs jsonb NOT NULL,
  outputs jsonb,
  status text NOT NULL DEFAULT 'running',
  error text,
  engine_version text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON public.valuation_runs(project_id, created_at DESC);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.valuation_runs TO authenticated;
GRANT ALL ON public.valuation_runs TO service_role;
ALTER TABLE public.valuation_runs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own runs select" ON public.valuation_runs FOR SELECT TO authenticated USING (owner_id = auth.uid());
CREATE POLICY "own runs insert" ON public.valuation_runs FOR INSERT TO authenticated WITH CHECK (owner_id = auth.uid());
CREATE POLICY "own runs update" ON public.valuation_runs FOR UPDATE TO authenticated USING (owner_id = auth.uid());

CREATE TABLE public.audit_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL DEFAULT auth.uid(),
  project_id uuid REFERENCES public.projects(id) ON DELETE CASCADE,
  action text NOT NULL,
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.audit_log TO authenticated;
GRANT ALL ON public.audit_log TO service_role;
ALTER TABLE public.audit_log ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own audit select" ON public.audit_log FOR SELECT TO authenticated USING (owner_id = auth.uid());
CREATE POLICY "own audit insert" ON public.audit_log FOR INSERT TO authenticated WITH CHECK (owner_id = auth.uid());

CREATE TABLE public.chat_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL DEFAULT auth.uid(),
  project_id uuid REFERENCES public.projects(id) ON DELETE CASCADE,
  role text NOT NULL,
  content text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, DELETE ON public.chat_messages TO authenticated;
GRANT ALL ON public.chat_messages TO service_role;
ALTER TABLE public.chat_messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own chat select" ON public.chat_messages FOR SELECT TO authenticated USING (owner_id = auth.uid());
CREATE POLICY "own chat insert" ON public.chat_messages FOR INSERT TO authenticated WITH CHECK (owner_id = auth.uid());
CREATE POLICY "own chat delete" ON public.chat_messages FOR DELETE TO authenticated USING (owner_id = auth.uid());

CREATE OR REPLACE FUNCTION public.bump_assumptions_version() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.assumptions IS DISTINCT FROM OLD.assumptions THEN
    NEW.assumptions_version := OLD.assumptions_version + 1;
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END $$;
CREATE TRIGGER projects_version BEFORE UPDATE ON public.projects FOR EACH ROW EXECUTE FUNCTION public.bump_assumptions_version();