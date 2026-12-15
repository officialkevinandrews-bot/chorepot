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
      family_invites: {
        Row: {
          code: string
          email: string | null
          expires_at: string
          household_id: string
          id: string
          role: string
        }
        ComputedFields: never
        Insert: {
          code?: string
          email?: string | null
          expires_at?: string
          household_id: string
          id?: string
          role: string
        }
        Update: {
          code?: string
          email?: string | null
          expires_at?: string
          household_id?: string
          id?: string
          role?: string
        }
        Relationships: [
          {
            foreignKeyName: "family_invites_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
        ]
      }
      household_subscriptions: {
        Row: {
          billing_period: string | null
          cancel_at_period_end: boolean
          comped_note: string | null
          current_period_end: string | null
          google_play_base_plan_id: string | null
          google_play_purchase_token: string | null
          household_id: string
          is_founder_free: boolean
          licensed_children: number
          provider: string
          status: string
          stripe_customer_id: string | null
          stripe_subscription_id: string | null
          trial_ends_at: string
          trial_starts_at: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          billing_period?: string | null
          cancel_at_period_end?: boolean
          comped_note?: string | null
          current_period_end?: string | null
          google_play_base_plan_id?: string | null
          google_play_purchase_token?: string | null
          household_id: string
          is_founder_free?: boolean
          licensed_children?: number
          provider?: string
          status?: string
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          trial_ends_at?: string
          trial_starts_at?: string
          updated_at?: string
        }
        Update: {
          billing_period?: string | null
          cancel_at_period_end?: boolean
          comped_note?: string | null
          current_period_end?: string | null
          google_play_base_plan_id?: string | null
          google_play_purchase_token?: string | null
          household_id?: string
          is_founder_free?: boolean
          licensed_children?: number
          provider?: string
          status?: string
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          trial_ends_at?: string
          trial_starts_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "household_subscriptions_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: true
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
        ]
      }
      households: {
        Row: {
          code: string
          id: string
          name: string
          state: NonNullable<Json>
          version: number
        }
        ComputedFields: never
        Insert: {
          code?: string
          id?: string
          name: string
          state?: NonNullable<Json>
          version?: number
        }
        Update: {
          code?: string
          id?: string
          name?: string
          state?: NonNullable<Json>
          version?: number
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar: string
          id: string
          name: string
          preferences: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          avatar?: string
          id: string
          name?: string
          preferences?: NonNullable<Json>
        }
        Update: {
          avatar?: string
          id?: string
          name?: string
          preferences?: NonNullable<Json>
        }
        Relationships: []
      }
      push_devices: {
        Row: {
          token: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          token: string
          user_id: string
        }
        Update: {
          token?: string
          user_id?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          household_id: string
          id: string
          role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          household_id: string
          id?: string
          role: string
          user_id: string
        }
        Update: {
          household_id?: string
          id?: string
          role?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_roles_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      family_action: { Args: { action: string; payload: Json }; Returns: Json }
      family_invite: {
        Args: { invite_email?: string; invite_role: string }
        Returns: string
      }
      family_member: { Args: { h: string }; Returns: boolean }
      family_setup: {
        Args: { family_name?: string; join_code?: string }
        Returns: string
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
