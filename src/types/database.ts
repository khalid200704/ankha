export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.18";
  };
  graphql_public: {
    Tables: {
      [_ in never]: never;
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      graphql: {
        Args: {
          extensions?: Json;
          operationName?: string;
          query?: string;
          variables?: Json;
        };
        Returns: Json;
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
  public: {
    Tables: {
      categories: {
        Row: {
          created_at: string;
          id: string;
          nama: string;
          owner_id: string | null;
          updated_at: string;
        };
        Insert: {
          created_at?: string;
          id?: string;
          nama: string;
          owner_id?: string | null;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          nama?: string;
          owner_id?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      events: {
        Row: {
          created_at: string;
          id: string;
          nama_event: string;
          owner_id: string;
          properti: Json;
          transaction_id: string;
        };
        Insert: {
          created_at?: string;
          id?: string;
          nama_event: string;
          owner_id: string;
          properti?: Json;
          transaction_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          nama_event?: string;
          owner_id?: string;
          properti?: Json;
          transaction_id?: string;
        };
        Relationships: [];
      };
      goals: {
        Row: {
          aktif: boolean;
          created_at: string;
          creator_id: string | null;
          hari_jatuh_tempo: number | null;
          id: string;
          jenis: string;
          nama: string;
          nominal_siklus: number | null;
          nominal_target: number;
          tanggal_target: string | null;
          updated_at: string;
        };
        Insert: {
          aktif?: boolean;
          created_at?: string;
          creator_id?: string | null;
          hari_jatuh_tempo?: number | null;
          id?: string;
          jenis: string;
          nama: string;
          nominal_siklus?: number | null;
          nominal_target: number;
          tanggal_target?: string | null;
          updated_at?: string;
        };
        Update: {
          aktif?: boolean;
          created_at?: string;
          creator_id?: string | null;
          hari_jatuh_tempo?: number | null;
          id?: string;
          jenis?: string;
          nama?: string;
          nominal_siklus?: number | null;
          nominal_target?: number;
          tanggal_target?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      goal_sharing: {
        Row: {
          aktif: boolean;
          created_at: string;
          goal_id: string;
          owner_id: string;
          recipient_id: string;
          updated_at: string;
        };
        Insert: {
          aktif?: boolean;
          created_at?: string;
          goal_id: string;
          owner_id: string;
          recipient_id: string;
          updated_at?: string;
        };
        Update: {
          aktif?: boolean;
          created_at?: string;
          goal_id?: string;
          owner_id?: string;
          recipient_id?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      goal_members: {
        Row: {
          goal_id: string;
          joined_at: string;
          keluar_at: string | null;
          peran: string;
          status: string;
          user_id: string;
        };
        Insert: {
          goal_id: string;
          joined_at?: string;
          keluar_at?: string | null;
          peran: string;
          status?: string;
          user_id: string;
        };
        Update: {
          goal_id?: string;
          joined_at?: string;
          keluar_at?: string | null;
          peran?: string;
          status?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      goal_cycles: {
        Row: {
          created_at: string;
          goal_id: string;
          id: string;
          nominal: number;
          periode_mulai: string;
          periode_selesai: string;
        };
        Insert: {
          created_at?: string;
          goal_id: string;
          id?: string;
          nominal: number;
          periode_mulai: string;
          periode_selesai: string;
        };
        Update: {
          created_at?: string;
          goal_id?: string;
          id?: string;
          nominal?: number;
          periode_mulai?: string;
          periode_selesai?: string;
        };
        Relationships: [];
      };
      goal_contributions: {
        Row: {
          catatan: string | null;
          created_at: string;
          cycle_id: string | null;
          goal_id: string;
          id: string;
          jenis: string;
          nominal: number;
          user_id: string | null;
        };
        Insert: {
          catatan?: string | null;
          created_at?: string;
          cycle_id?: string | null;
          goal_id: string;
          id?: string;
          jenis: string;
          nominal: number;
          user_id?: string | null;
        };
        Update: {
          catatan?: string | null;
          created_at?: string;
          cycle_id?: string | null;
          goal_id?: string;
          id?: string;
          jenis?: string;
          nominal?: number;
          user_id?: string | null;
        };
        Relationships: [];
      };
      goal_withdrawals: {
        Row: {
          alasan: string;
          created_at: string;
          diminta_oleh: string;
          diputuskan_at: string | null;
          goal_id: string;
          id: string;
          nominal: number;
          status: string;
          suara_dibutuhkan: number;
        };
        Insert: {
          alasan: string;
          created_at?: string;
          diminta_oleh: string;
          diputuskan_at?: string | null;
          goal_id: string;
          id?: string;
          nominal: number;
          status?: string;
          suara_dibutuhkan: number;
        };
        Update: {
          alasan?: string;
          created_at?: string;
          diminta_oleh?: string;
          diputuskan_at?: string | null;
          goal_id?: string;
          id?: string;
          nominal?: number;
          status?: string;
          suara_dibutuhkan?: number;
        };
        Relationships: [];
      };
      goal_votes: {
        Row: {
          created_at: string;
          suara: string;
          user_id: string;
          withdrawal_id: string;
        };
        Insert: {
          created_at?: string;
          suara: string;
          user_id: string;
          withdrawal_id: string;
        };
        Update: {
          created_at?: string;
          suara?: string;
          user_id?: string;
          withdrawal_id?: string;
        };
        Relationships: [];
      };
      goal_delete_requests: {
        Row: {
          created_at: string;
          diminta_oleh: string;
          diputuskan_at: string | null;
          goal_id: string;
          id: string;
          status: string;
          suara_dibutuhkan: number;
        };
        Insert: {
          created_at?: string;
          diminta_oleh: string;
          diputuskan_at?: string | null;
          goal_id: string;
          id?: string;
          status?: string;
          suara_dibutuhkan: number;
        };
        Update: {
          created_at?: string;
          diminta_oleh?: string;
          diputuskan_at?: string | null;
          goal_id?: string;
          id?: string;
          status?: string;
          suara_dibutuhkan?: number;
        };
        Relationships: [];
      };
      goal_delete_votes: {
        Row: {
          created_at: string;
          request_id: string;
          suara: string;
          user_id: string;
        };
        Insert: {
          created_at?: string;
          request_id: string;
          suara: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          request_id?: string;
          suara?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      invites: {
        Row: {
          created_at: string;
          dibuat_oleh: string;
          dipakai_at: string | null;
          kedaluwarsa_at: string;
          goal_id: string | null;
          circle_id: string | null;
          id: string;
          token_hash: string;
        };
        Insert: {
          created_at?: string;
          dibuat_oleh: string;
          dipakai_at?: string | null;
          kedaluwarsa_at: string;
          goal_id?: string | null;
          circle_id?: string | null;
          id?: string;
          token_hash: string;
        };
        Update: {
          created_at?: string;
          dibuat_oleh?: string;
          dipakai_at?: string | null;
          kedaluwarsa_at?: string;
          goal_id?: string | null;
          circle_id?: string | null;
          id?: string;
          token_hash?: string;
        };
        Relationships: [];
      };
      circles: {
        Row: {
          created_at: string;
          creator_id: string | null;
          id: string;
          nama: string;
          updated_at: string;
        };
        Insert: {
          created_at?: string;
          creator_id?: string | null;
          id?: string;
          nama: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          creator_id?: string | null;
          id?: string;
          nama?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      circle_members: {
        Row: {
          circle_id: string;
          joined_at: string;
          peran: string;
          status: string;
          user_id: string;
        };
        Insert: {
          circle_id: string;
          joined_at?: string;
          peran: string;
          status?: string;
          user_id: string;
        };
        Update: {
          circle_id?: string;
          joined_at?: string;
          peran?: string;
          status?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      circle_invites: {
        Row: {
          circle_id: string;
          created_at: string;
          dibuat_oleh: string;
          dipakai_at: string | null;
          id: string;
          kedaluwarsa_at: string;
          token_hash: string;
        };
        Insert: {
          circle_id: string;
          created_at?: string;
          dibuat_oleh?: string | null;
          dipakai_at?: string | null;
          id?: string;
          kedaluwarsa_at: string;
          token_hash: string;
        };
        Update: {
          circle_id?: string;
          created_at?: string;
          dibuat_oleh?: string | null;
          dipakai_at?: string | null;
          id?: string;
          kedaluwarsa_at?: string;
          token_hash?: string;
        };
        Relationships: [];
      };
      splits: {
        Row: {
          circle_id: string;
          created_at: string;
          dibuat_oleh: string | null;
          id: string;
          judul: string;
          total: number;
          transaction_id: string | null;
        };
        Insert: {
          circle_id: string;
          created_at?: string;
          dibuat_oleh: string;
          id?: string;
          judul: string;
          total: number;
          transaction_id?: string | null;
        };
        Update: {
          circle_id?: string;
          created_at?: string;
          dibuat_oleh?: string | null;
          id?: string;
          judul?: string;
          total?: number;
          transaction_id?: string | null;
        };
        Relationships: [];
      };
      split_shares: {
        Row: {
          created_at: string;
          id: string;
          lunas_at: string | null;
          nominal: number;
          split_id: string;
          user_id: string | null;
        };
        Insert: {
          created_at?: string;
          id?: string;
          lunas_at?: string | null;
          nominal: number;
          split_id: string;
          user_id?: string | null;
        };
        Update: {
          created_at?: string;
          id?: string;
          lunas_at?: string | null;
          nominal?: number;
          split_id?: string;
          user_id?: string | null;
        };
        Relationships: [];
      };
      goal_events: {
        Row: {
          actor_id: string | null;
          created_at: string;
          goal_id: string;
          id: string;
          nama_event: string;
          properti: Json;
        };
        Insert: {
          actor_id?: string | null;
          created_at?: string;
          goal_id: string;
          id?: string;
          nama_event: string;
          properti?: Json;
        };
        Update: {
          actor_id?: string | null;
          created_at?: string;
          goal_id?: string;
          id?: string;
          nama_event?: string;
          properti?: Json;
        };
        Relationships: [];
      };
      budgets: {
        Row: {
          batas_bulanan: number;
          created_at: string;
          id: string;
          kategori_id: string;
          owner_id: string;
          updated_at: string;
        };
        Insert: {
          batas_bulanan: number;
          created_at?: string;
          id?: string;
          kategori_id: string;
          owner_id: string;
          updated_at?: string;
        };
        Update: {
          batas_bulanan?: number;
          created_at?: string;
          id?: string;
          kategori_id?: string;
          owner_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "budgets_kategori_id_fkey";
            columns: ["kategori_id"];
            isOneToOne: false;
            referencedRelation: "categories";
            referencedColumns: ["id"];
          },
        ];
      };
      receipt_scans: {
        Row: {
          created_at: string;
          error_code: string | null;
          expires_at: string;
          hasil: Json | null;
          id: string;
          owner_id: string;
          quota_period: string;
          status: string;
          storage_path: string;
          tanggal: string | null;
          toko: string | null;
          total: number | null;
          updated_at: string;
        };
        Insert: {
          created_at?: string;
          error_code?: string | null;
          expires_at?: string;
          hasil?: Json | null;
          id?: string;
          owner_id: string;
          quota_period: string;
          status: string;
          storage_path: string;
          tanggal?: string | null;
          toko?: string | null;
          total?: number | null;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          error_code?: string | null;
          expires_at?: string;
          hasil?: Json | null;
          id?: string;
          owner_id?: string;
          quota_period?: string;
          status?: string;
          storage_path?: string;
          tanggal?: string | null;
          toko?: string | null;
          total?: number | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      scan_usage: {
        Row: {
          digunakan: number;
          owner_id: string;
          periode: string;
        };
        Insert: {
          digunakan?: number;
          owner_id: string;
          periode: string;
        };
        Update: {
          digunakan?: number;
          owner_id?: string;
          periode?: string;
        };
        Relationships: [];
      };
      profiles: {
        Row: {
          created_at: string;
          dihapus_pada: string | null;
          display_name: string | null;
          updated_at: string;
          user_id: string;
        };
        Insert: {
          created_at?: string;
          dihapus_pada?: string | null;
          display_name?: string | null;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          dihapus_pada?: string | null;
          display_name?: string | null;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      transactions: {
        Row: {
          catatan: string | null;
          created_at: string;
          guest_draft_id: string | null;
          id: string;
          kategori_id: string | null;
          nominal: number;
          owner_id: string;
          scan_id: string | null;
          split_id: string | null;
          sumber: string;
          tanggal: string;
          tipe: string;
          updated_at: string;
        };
        Insert: {
          catatan?: string | null;
          created_at?: string;
          guest_draft_id?: string | null;
          id?: string;
          kategori_id?: string | null;
          nominal: number;
          owner_id: string;
          scan_id?: string | null;
          split_id?: string | null;
          sumber: string;
          tanggal?: string;
          tipe: string;
          updated_at?: string;
        };
        Update: {
          catatan?: string | null;
          created_at?: string;
          guest_draft_id?: string | null;
          id?: string;
          kategori_id?: string | null;
          nominal?: number;
          owner_id?: string;
          scan_id?: string | null;
          split_id?: string | null;
          sumber?: string;
          tanggal?: string;
          tipe?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "transactions_kategori_id_fkey";
            columns: ["kategori_id"];
            isOneToOne: false;
            referencedRelation: "categories";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      get_scan_quota: {
        Args: { p_owner_id: string };
        Returns: {
          digunakan: number;
          tersisa: number;
          batas: number;
          periode: string;
        }[];
      };
      register_receipt_scan: {
        Args: {
          p_owner_id: string;
          p_scan_id: string;
          p_storage_path: string;
        };
        Returns: {
          allowed: boolean;
          digunakan: number;
          tersisa: number;
          batas: number;
          periode: string;
        }[];
      };
      claim_receipt_scan: {
        Args: { p_owner_id: string; p_scan_id: string };
        Returns: {
          id: string;
          storage_path: string;
          quota_period: string;
        }[];
      };
      fail_receipt_scan: {
        Args: {
          p_owner_id: string;
          p_scan_id: string;
          p_error_code: string;
        };
        Returns: boolean;
      };
      get_dashboard_data: {
        Args: {
          p_start_date: string;
          p_end_date: string;
          p_budget_start: string;
          p_budget_end: string;
        };
        Returns: Json;
      };
      create_goal: {
        Args: {
          p_nama: string;
          p_nominal_target: number;
          p_tanggal_target: string | null;
          p_jenis: string;
          p_nominal_siklus: number | null;
          p_hari_jatuh_tempo: number | null;
        };
        Returns: string;
      };
      add_goal_contribution: {
        Args: {
          p_goal_id: string;
          p_nominal: number;
          p_catatan?: string | null;
          p_cycle_id?: string | null;
        };
        Returns: string;
      };
      create_goal_invite: {
        Args: { p_goal_id: string; p_token_hash: string };
        Returns: { invite_id: string; kedaluwarsa_at: string }[];
      };
      accept_goal_invite: {
        Args: { p_token_hash: string };
        Returns: string;
      };
      request_goal_withdrawal: {
        Args: { p_goal_id: string; p_nominal: number; p_alasan: string };
        Returns: string;
      };
      vote_goal_withdrawal: {
        Args: { p_withdrawal_id: string; p_suara: string };
        Returns: string;
      };
      request_goal_deletion: {
        Args: { p_goal_id: string };
        Returns: string;
      };
      vote_goal_deletion: {
        Args: { p_request_id: string; p_suara: string };
        Returns: string;
      };
      update_goal_target: {
        Args: { p_goal_id: string; p_nominal_target: number };
        Returns: undefined;
      };
      leave_or_remove_goal_member: {
        Args: { p_goal_id: string; p_user_id: string };
        Returns: undefined;
      };
      share_private_goal: {
        Args: { p_goal_id: string; p_recipient_id: string };
        Returns: undefined;
      };
      revoke_private_goal_share: {
        Args: { p_goal_id: string };
        Returns: undefined;
      };
      get_shared_private_goal_summaries: {
        Args: Record<PropertyKey, never>;
        Returns: {
          goal_id: string;
          nama: string;
          progres_persen: number;
        }[];
      };
      create_current_routine_cycles: {
        Args: Record<PropertyKey, never>;
        Returns: number;
      };
      get_routine_reminders: {
        Args: Record<PropertyKey, never>;
        Returns: Json;
      };
      create_circle: {
        Args: { p_nama: string };
        Returns: string;
      };
      create_circle_invite: {
        Args: { p_circle_id: string; p_token_hash: string };
        Returns: string;
      };
      accept_invite: {
        Args: { p_token_hash: string };
        Returns: {
          invite_type: string;
          target_id: string;
        }[];
      };
      create_split: {
        Args: {
          p_circle_id: string;
          p_transaction_id: string;
          p_judul: string;
          p_shares: Json;
        };
        Returns: string;
      };
      set_split_settlement: {
        Args: { p_split_id: string; p_lunas: boolean };
        Returns: undefined;
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<
  keyof Database,
  "public"
>];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {},
  },
} as const;
