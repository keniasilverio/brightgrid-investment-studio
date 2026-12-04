-- Business plan workspaces: one private workspace per consulting project.
-- Each workspace stores only the inputs imported from Excel and the engine
-- results of each run. No company data lives in the code.
-- Apply once in the Supabase SQL editor (a GitHub commit does not apply it).

CREATE TABLE IF NOT EXISTS public.bp_workspaces (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 200),
  client_label text NOT NULL DEFAULT '' CHECK (char_length(client_label) <= 200),
  sector text NOT NULL CHECK (sector IN ('generic', 'solar')),
  notes text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS bp_workspaces_owner_idx ON public.bp_workspaces(owner_id, updated_at DESC);

CREATE TABLE IF NOT EXISTS public.bp_input_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.bp_workspaces(id) ON DELETE CASCADE,
  owner_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  version integer NOT NULL CHECK (version > 0),
  source text NOT NULL DEFAULT 'excel_import' CHECK (source IN ('excel_import')),
  filename text NOT NULL DEFAULT '',
  inputs jsonb NOT NULL,
  warnings jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (workspace_id, version)
);

CREATE TABLE IF NOT EXISTS public.bp_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.bp_workspaces(id) ON DELETE CASCADE,
  input_version_id uuid NOT NULL REFERENCES public.bp_input_versions(id) ON DELETE CASCADE,
  owner_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'running' CHECK (status IN ('running', 'valid', 'error')),
  results jsonb,
  error text,
  engine_version text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS bp_runs_workspace_idx ON public.bp_runs(workspace_id, created_at DESC);

ALTER TABLE public.bp_workspaces ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bp_input_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bp_runs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.bp_workspaces, public.bp_input_versions, public.bp_runs FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.bp_workspaces, public.bp_input_versions, public.bp_runs TO authenticated;

-- Only the owner sees and changes a workspace and everything in it.
CREATE POLICY "bp workspaces owner" ON public.bp_workspaces FOR ALL TO authenticated
  USING (owner_id = (SELECT auth.uid()) AND EXISTS (SELECT 1 FROM public.company_memberships m WHERE m.user_id = (SELECT auth.uid()))) WITH CHECK (owner_id = (SELECT auth.uid()) AND EXISTS (SELECT 1 FROM public.company_memberships m WHERE m.user_id = (SELECT auth.uid())));

CREATE POLICY "bp inputs owner" ON public.bp_input_versions FOR ALL TO authenticated
  USING (owner_id = (SELECT auth.uid()) AND EXISTS (SELECT 1 FROM public.company_memberships m WHERE m.user_id = (SELECT auth.uid())))
  WITH CHECK (owner_id = (SELECT auth.uid()) AND EXISTS (SELECT 1 FROM public.company_memberships m WHERE m.user_id = (SELECT auth.uid())) AND EXISTS (
    SELECT 1 FROM public.bp_workspaces w WHERE w.id = bp_input_versions.workspace_id AND w.owner_id = (SELECT auth.uid())));

CREATE POLICY "bp runs owner" ON public.bp_runs FOR ALL TO authenticated
  USING (owner_id = (SELECT auth.uid()) AND EXISTS (SELECT 1 FROM public.company_memberships m WHERE m.user_id = (SELECT auth.uid())))
  WITH CHECK (owner_id = (SELECT auth.uid()) AND EXISTS (SELECT 1 FROM public.company_memberships m WHERE m.user_id = (SELECT auth.uid())) AND EXISTS (
    SELECT 1 FROM public.bp_workspaces w WHERE w.id = bp_runs.workspace_id AND w.owner_id = (SELECT auth.uid())) AND EXISTS (SELECT 1 FROM public.bp_input_versions i WHERE i.id = bp_runs.input_version_id AND i.workspace_id = bp_runs.workspace_id AND i.owner_id = (SELECT auth.uid())));

-- Input versions are immutable once imported (a new import creates a new version).
REVOKE UPDATE ON public.bp_input_versions FROM authenticated;

CREATE OR REPLACE FUNCTION public.bp_touch_workspace()
RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
BEGIN
  IF TG_TABLE_NAME = 'bp_workspaces' THEN
    NEW.updated_at := now();
    RETURN NEW;
  END IF;
  UPDATE public.bp_workspaces SET updated_at = now() WHERE id = NEW.workspace_id;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS bp_workspaces_touch ON public.bp_workspaces;
CREATE TRIGGER bp_workspaces_touch BEFORE UPDATE ON public.bp_workspaces
  FOR EACH ROW EXECUTE FUNCTION public.bp_touch_workspace();
DROP TRIGGER IF EXISTS bp_inputs_touch ON public.bp_input_versions;
CREATE TRIGGER bp_inputs_touch AFTER INSERT ON public.bp_input_versions
  FOR EACH ROW EXECUTE FUNCTION public.bp_touch_workspace();
DROP TRIGGER IF EXISTS bp_runs_touch ON public.bp_runs;
CREATE TRIGGER bp_runs_touch AFTER INSERT ON public.bp_runs
  FOR EACH ROW EXECUTE FUNCTION public.bp_touch_workspace();
