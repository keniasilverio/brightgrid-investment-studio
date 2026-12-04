export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      audit_log: {
        Row: {
          action: string
          created_at: string
          details: NonNullable<Json>
          id: string
          owner_id: string
          project_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          created_at?: string
          details?: NonNullable<Json>
          id?: string
          owner_id?: string
          project_id?: string | null
        }
        Update: {
          action?: string
          created_at?: string
          details?: NonNullable<Json>
          id?: string
          owner_id?: string
          project_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "audit_log_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      bp_input_versions: {
        Row: {
          created_at: string
          filename: string
          id: string
          inputs: NonNullable<Json>
          owner_id: string
          source: string
          version: number
          warnings: NonNullable<Json>
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          filename?: string
          id?: string
          inputs: NonNullable<Json>
          owner_id?: string
          source?: string
          version: number
          warnings?: NonNullable<Json>
          workspace_id: string
        }
        Update: {
          created_at?: string
          filename?: string
          id?: string
          inputs?: NonNullable<Json>
          owner_id?: string
          source?: string
          version?: number
          warnings?: NonNullable<Json>
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "bp_input_versions_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "bp_workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      bp_runs: {
        Row: {
          created_at: string
          engine_version: string | null
          error: string | null
          id: string
          input_version_id: string
          owner_id: string
          results: Json | null
          status: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          engine_version?: string | null
          error?: string | null
          id?: string
          input_version_id: string
          owner_id?: string
          results?: Json | null
          status?: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          engine_version?: string | null
          error?: string | null
          id?: string
          input_version_id?: string
          owner_id?: string
          results?: Json | null
          status?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "bp_runs_input_version_id_fkey"
            columns: ["input_version_id"]
            isOneToOne: false
            referencedRelation: "bp_input_versions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bp_runs_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "bp_workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      bp_workspaces: {
        Row: {
          client_label: string
          created_at: string
          id: string
          name: string
          notes: string
          owner_id: string
          sector: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          client_label?: string
          created_at?: string
          id?: string
          name: string
          notes?: string
          owner_id?: string
          sector: string
          updated_at?: string
        }
        Update: {
          client_label?: string
          created_at?: string
          id?: string
          name?: string
          notes?: string
          owner_id?: string
          sector?: string
          updated_at?: string
        }
        Relationships: []
      }
      chat_messages: {
        Row: {
          content: string
          created_at: string
          id: string
          owner_id: string
          project_id: string | null
          role: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          id?: string
          owner_id?: string
          project_id?: string | null
          role: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          owner_id?: string
          project_id?: string | null
          role?: string
        }
        Relationships: [
          {
            foreignKeyName: "chat_messages_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      companies: {
        Row: {
          created_at: string
          id: string
          name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
        }
        Relationships: []
      }
      company_memberships: {
        Row: {
          company_id: string
          created_at: string
          role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          role: string
          user_id: string
        }
        Update: {
          company_id?: string
          created_at?: string
          role?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "company_memberships_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      company_tasks: {
        Row: {
          company_id: string
          created_at: string
          due_date: string | null
          group_id: string
          id: string
          notes: string
          owner_id: string | null
          owner_label: string
          review_notes: string
          review_status: string
          reviewed_at: string | null
          reviewer_id: string | null
          sort_order: number
          status: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          due_date?: string | null
          group_id: string
          id?: string
          notes?: string
          owner_id?: string | null
          owner_label?: string
          review_notes?: string
          review_status?: string
          reviewed_at?: string | null
          reviewer_id?: string | null
          sort_order?: number
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          company_id?: string
          created_at?: string
          due_date?: string | null
          group_id?: string
          id?: string
          notes?: string
          owner_id?: string | null
          owner_label?: string
          review_notes?: string
          review_status?: string
          reviewed_at?: string | null
          reviewer_id?: string | null
          sort_order?: number
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "company_tasks_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "company_tasks_company_id_group_id_fkey"
            columns: ["company_id", "group_id"]
            isOneToOne: false
            referencedRelation: "company_work_groups"
            referencedColumns: ["company_id", "id"]
          },
          {
            foreignKeyName: "company_tasks_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "company_work_groups"
            referencedColumns: ["id"]
          },
        ]
      }
      company_work_groups: {
        Row: {
          company_id: string
          created_at: string
          group_type: string
          id: string
          name: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          group_type?: string
          id?: string
          name: string
        }
        Update: {
          company_id?: string
          created_at?: string
          group_type?: string
          id?: string
          name?: string
        }
        Relationships: [
          {
            foreignKeyName: "company_work_groups_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      projects: {
        Row: {
          assumptions: NonNullable<Json>
          assumptions_version: number
          country: string
          created_at: string
          id: string
          location: string | null
          name: string
          owner_id: string
          technology: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assumptions?: NonNullable<Json>
          assumptions_version?: number
          country?: string
          created_at?: string
          id?: string
          location?: string | null
          name: string
          owner_id?: string
          technology?: string
          updated_at?: string
        }
        Update: {
          assumptions?: NonNullable<Json>
          assumptions_version?: number
          country?: string
          created_at?: string
          id?: string
          location?: string | null
          name?: string
          owner_id?: string
          technology?: string
          updated_at?: string
        }
        Relationships: []
      }
      valuation_runs: {
        Row: {
          assumptions_version: number
          created_at: string
          engine_version: string | null
          error: string | null
          id: string
          inputs: NonNullable<Json>
          outputs: Json | null
          owner_id: string
          project_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          assumptions_version: number
          created_at?: string
          engine_version?: string | null
          error?: string | null
          id?: string
          inputs: NonNullable<Json>
          outputs?: Json | null
          owner_id?: string
          project_id: string
          status?: string
        }
        Update: {
          assumptions_version?: number
          created_at?: string
          engine_version?: string | null
          error?: string | null
          id?: string
          inputs?: NonNullable<Json>
          outputs?: Json | null
          owner_id?: string
          project_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "valuation_runs_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      is_company_editor: { Args: { target_company: string }; Returns: boolean }
      is_company_member: { Args: { target_company: string }; Returns: boolean }
      is_company_reviewer: {
        Args: { target_company: string }
        Returns: boolean
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
