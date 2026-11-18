import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

export type CompanyRole = "admin" | "editor" | "reviewer" | "viewer";
export type TaskStatus = "todo" | "in_progress" | "data_review" | "blocked" | "done";
export type ReviewStatus = "not_submitted" | "pending" | "changes_requested" | "approved";
export type GroupType = "portfolio" | "project" | "department" | "other";

export type CompanyRecord = { id: string; name: string; created_at: string };
export type MemberRecord = { company_id: string; user_id: string; role: CompanyRole; created_at: string };
export type GroupRecord = { id: string; company_id: string; name: string; group_type: GroupType; created_at: string };
export type TaskRecord = {
  id: string; company_id: string; group_id: string; title: string;
  status: TaskStatus; owner_id: string | null; owner_label: string;
  notes: string; review_notes: string; review_status: ReviewStatus;
  reviewer_id: string | null; reviewed_at: string | null; due_date: string | null;
  sort_order: number; created_at: string; updated_at: string;
};

type Table<Row, Insert> = {
  Row: Row;
  Insert: Insert;
  Update: Partial<Insert>;
  Relationships: [];
};

type WorkspaceDatabase = {
  public: {
    Tables: {
      companies: Table<CompanyRecord, { id?: string; name: string; created_at?: string }>;
      company_memberships: Table<MemberRecord, {
        company_id: string; user_id: string; role: CompanyRole; created_at?: string;
      }>;
      company_work_groups: Table<GroupRecord, {
        id?: string; company_id: string; name: string; group_type?: GroupType; created_at?: string;
      }>;
      company_tasks: Table<TaskRecord, {
        id?: string; company_id: string; group_id: string; title: string;
        status?: TaskStatus; owner_id?: string | null; owner_label?: string;
        notes?: string; review_notes?: string; review_status?: ReviewStatus;
        reviewer_id?: string | null; reviewed_at?: string | null; due_date?: string | null;
        sort_order?: number; created_at?: string; updated_at?: string;
      }>;
    };
    Views: { [_ in never]: never };
    Functions: { [_ in never]: never };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
};

// Preserve Lovable's generated Supabase client; this local type adds the new
// private-workspace tables until Lovable regenerates the shared database types.
export const workspaceDb = supabase as unknown as SupabaseClient<WorkspaceDatabase>;

export const workflowLanes: { id: TaskStatus; label: string }[] = [
  { id: "todo", label: "To do" },
  { id: "in_progress", label: "In progress" },
  { id: "blocked", label: "Blocked" },
  { id: "data_review", label: "Data Review" },
  { id: "done", label: "Done" },
];