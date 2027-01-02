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
    PostgrestVersion: "17.2"
  }
  public: {
    Tables: {
      teacher_notification_preferences: {
        Row: { user_id: string; telegram: boolean; push: boolean }
        Insert: { user_id: string; telegram?: boolean; push?: boolean }
        Update: { user_id?: string; telegram?: boolean; push?: boolean }
        ComputedFields: never
        Relationships: [{
          foreignKeyName: "teacher_notification_preferences_user_id_fkey"
          columns: ["user_id"]
          isOneToOne: true
          referencedRelation: "teachers"
          referencedColumns: ["user_id"]
        }]
      }
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string
          device_name: string
          disabled_at: string | null
          endpoint: string
          id: string
          last_used_at: string
          p256dh: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          auth: string
          created_at?: string
          device_name: string
          disabled_at?: string | null
          endpoint: string
          id?: string
          last_used_at?: string
          p256dh: string
          user_id: string
        }
        Update: {
          auth?: string
          created_at?: string
          device_name?: string
          disabled_at?: string | null
          endpoint?: string
          id?: string
          last_used_at?: string
          p256dh?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "push_subscriptions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "teachers"
            referencedColumns: ["user_id"]
          },
        ]
      }
      rooms: {
        Row: {
          id: string
          name: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          name: string
        }
        Update: {
          id?: string
          name?: string
        }
        Relationships: []
      }
      schedule_members: {
        Row: {
          user_id: string
        }
        ComputedFields: never
        Insert: {
          user_id: string
        }
        Update: {
          user_id?: string
        }
        Relationships: []
      }
      session_progress: {
        Row: {
          completed: boolean
          notes: string
          revision: number
          session_id: string
        }
        ComputedFields: never
        Insert: {
          completed?: boolean
          notes?: string
          revision?: number
          session_id: string
        }
        Update: {
          completed?: boolean
          notes?: string
          revision?: number
          session_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "session_progress_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: true
            referencedRelation: "sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      sessions: {
        Row: {
          color: string
          coordinator: string
          demo: boolean
          ends_at: string
          id: string
          meeting_url: string
          room_id: string | null
          starts_at: string
          teacher: string
          teacher_id: string | null
          title: string
        }
        ComputedFields: never
        Insert: {
          color?: string
          coordinator?: string
          demo?: boolean
          ends_at: string
          id: string
          meeting_url: string
          room_id?: string | null
          starts_at: string
          teacher: string
          teacher_id?: string | null
          title: string
        }
        Update: {
          color?: string
          coordinator?: string
          demo?: boolean
          ends_at?: string
          id?: string
          meeting_url?: string
          room_id?: string | null
          starts_at?: string
          teacher?: string
          teacher_id?: string | null
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "sessions_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "rooms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sessions_teacher_id_fkey"
            columns: ["teacher_id"]
            isOneToOne: false
            referencedRelation: "teachers"
            referencedColumns: ["id"]
          },
        ]
      }
      teacher_invitations: {
        Row: {
          accepted_at: string | null
          created_at: string
          created_by: string | null
          email: string | null
          expires_at: string
          id: string
          revoked_at: string | null
          teacher_id: string
          token_hash: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          created_at?: string
          created_by?: string | null
          email?: string | null
          expires_at?: string
          id?: string
          revoked_at?: string | null
          teacher_id: string
          token_hash: string
        }
        Update: {
          accepted_at?: string | null
          created_at?: string
          created_by?: string | null
          email?: string | null
          expires_at?: string
          id?: string
          revoked_at?: string | null
          teacher_id?: string
          token_hash?: string
        }
        Relationships: [
          {
            foreignKeyName: "teacher_invitations_teacher_id_fkey"
            columns: ["teacher_id"]
            isOneToOne: false
            referencedRelation: "teachers"
            referencedColumns: ["id"]
          },
        ]
      }
      teacher_reminder_delivery: {
        Row: {
          destination: string
          attempt_id: string
          attempts: number
          reminder_kind: string
          retry_at: string | null
          session_id: string
          starts_at: string
          status: string
          teacher_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          destination?: string
          attempt_id?: string
          attempts?: number
          reminder_kind?: string
          retry_at?: string | null
          session_id: string
          starts_at: string
          status?: string
          teacher_id: string
          updated_at?: string
        }
        Update: {
          destination?: string
          attempt_id?: string
          attempts?: number
          reminder_kind?: string
          retry_at?: string | null
          session_id?: string
          starts_at?: string
          status?: string
          teacher_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "teacher_reminder_delivery_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teacher_reminder_delivery_teacher_id_fkey"
            columns: ["teacher_id"]
            isOneToOne: false
            referencedRelation: "teachers"
            referencedColumns: ["id"]
          },
        ]
      }
      teacher_reminder_settings: {
        Row: {
          lead_minutes: number
          singleton: boolean
        }
        ComputedFields: never
        Insert: {
          lead_minutes?: number
          singleton?: boolean
        }
        Update: {
          lead_minutes?: number
          singleton?: boolean
        }
        Relationships: []
      }
      teachers: {
        Row: {
          account_linked_at: string | null
          alerts_enabled: boolean
          id: string
          name: string
          telegram_chat_id: number | null
          telegram_invite_expires_at: string | null
          telegram_invite_hash: string | null
          telegram_linked_at: string | null
          time_zone: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          account_linked_at?: string | null
          alerts_enabled?: boolean
          id?: string
          name: string
          telegram_chat_id?: number | null
          telegram_invite_expires_at?: string | null
          telegram_invite_hash?: string | null
          telegram_linked_at?: string | null
          time_zone?: string
          user_id?: string | null
        }
        Update: {
          account_linked_at?: string | null
          alerts_enabled?: boolean
          id?: string
          name?: string
          telegram_chat_id?: number | null
          telegram_invite_expires_at?: string | null
          telegram_invite_hash?: string | null
          telegram_linked_at?: string | null
          time_zone?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "teachers_time_zone_fk"
            columns: ["time_zone"]
            isOneToOne: false
            referencedRelation: "time_zones"
            referencedColumns: ["id"]
          },
        ]
      }
      telegram_daily_delivery: {
        Row: {
          day: string
          next_part: number
          parts: string[] | null
          status: string
        }
        ComputedFields: never
        Insert: {
          day: string
          next_part?: number
          parts?: string[] | null
          status?: string
        }
        Update: {
          day?: string
          next_part?: number
          parts?: string[] | null
          status?: string
        }
        Relationships: []
      }
      time_zones: {
        Row: {
          iana_name: string | null
          id: string
          label: string
          utc_offset_minutes: number
        }
        ComputedFields: never
        Insert: {
          iana_name?: string | null
          id?: string
          label: string
          utc_offset_minutes: number
        }
        Update: {
          iana_name?: string | null
          id?: string
          label?: string
          utc_offset_minutes?: number
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      teacher_notification_settings: {
        Args: { p_endpoint: string }
        Returns: { alerts_enabled: boolean; telegram_linked: boolean; telegram: boolean; push: boolean; current_device: string | null }[]
      }
      set_teacher_notification_channel: {
        Args: { p_channel: string; p_enabled: boolean }
        Returns: undefined
      }
      remove_teacher_device: { Args: { p_device: string }; Returns: undefined }
      register_teacher_push: {
        Args: { p_endpoint: string; p_p256dh: string; p_auth: string; p_device_name: string }
        Returns: string
      }
      teacher_push_enabled: { Args: { p_endpoint: string }; Returns: boolean }
      remove_teacher_push: { Args: { p_endpoint: string }; Returns: undefined }
      teacher_app_invite_available: { Args: { p_code: string }; Returns: boolean }
      accept_teacher_app_invite: { Args: { p_code: string }; Returns: string }
      issue_teacher_app_invite: {
        Args: { p_email?: string; p_teacher_id: string }
        Returns: Json
      }
      revoke_teacher_app_invite: { Args: { p_invitation_id: string }; Returns: undefined }
      claim_teacher_delivery: { Args: { p_push: boolean }; Returns: Json }
      expire_teacher_push: { Args: { p_attempt_id: string }; Returns: undefined }
      due_teacher_deliveries: {
        Args: Record<PropertyKey, never>
        Returns: {
          destination: string
          reminder_kind: string
          session_id: string
          starts_at: string
          teacher_id: string
        }[]
      }
      claim_teacher_reminder: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      clear_teacher_telegram: {
        Args: { p_teacher_id: string }
        Returns: undefined
      }
      default_teacher_time_zone: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      dispatch_teacher_reminders: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      due_teacher_reminders: {
        Args: Record<PropertyKey, never>
        Returns: {
          reminder_kind: string
          session_id: string
          starts_at: string
          teacher_id: string
        }[]
      }
      finish_teacher_reminder: {
        Args: {
          p_attempt_id: string
          p_retry_seconds?: number
          p_status: string
        }
        Returns: undefined
      }
      get_schedule: { Args: Record<PropertyKey, never>; Returns: Json }
      import_schedule: {
        Args: { p_rooms: string[]; p_sessions: Json }
        Returns: undefined
      }
      is_schedule_member: { Args: Record<PropertyKey, never>; Returns: boolean }
      issue_teacher_telegram_invite: {
        Args: { p_teacher_id: string }
        Returns: Json
      }
      redeem_teacher_telegram_invite: {
        Args: { p_chat_id: number; p_code: string }
        Returns: string
      }
      replace_schedule_week: {
        Args: {
          p_expected_ids: string[]
          p_source: string
          p_target: string
          p_time_zone?: string
        }
        Returns: undefined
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
