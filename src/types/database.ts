export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type DisplayInvoiceStatus =
  | "draft"
  | "sent"
  | "partially_paid"
  | "paid"
  | "overdue";

export type Database = {
  __InternalSupabase: {
    PostgrestVersion: "12";
  };
  public: {
    Tables: {
      business_profile: {
        Row: {
          user_id: string;
          business_name: string;
          owner_name: string | null;
          logo_url: string | null;
          phone: string | null;
          email: string | null;
          address: string | null;
          upi_id: string | null;
          bank_details: string | null;
          invoice_prefix: string;
          next_invoice_number: number;
          default_due_days: number;
          remind_overdue_items: boolean;
          remind_due_today: boolean;
          remind_stale_approvals: boolean;
          remind_overdue_payments: boolean;
          stale_approval_days: number;
          payment_nudge_days: number;
          ai_memory: string | null;
          ai_love_notes: string | null;
          created_at: string;
        };
        Insert: {
          user_id?: string;
          business_name: string;
          owner_name?: string | null;
          logo_url?: string | null;
          phone?: string | null;
          email?: string | null;
          address?: string | null;
          upi_id?: string | null;
          bank_details?: string | null;
          invoice_prefix?: string;
          next_invoice_number?: number;
          default_due_days?: number;
          remind_overdue_items?: boolean;
          remind_due_today?: boolean;
          remind_stale_approvals?: boolean;
          remind_overdue_payments?: boolean;
          stale_approval_days?: number;
          payment_nudge_days?: number;
          ai_memory?: string | null;
          ai_love_notes?: string | null;
          created_at?: string;
        };
        Update: {
          user_id?: string;
          business_name?: string;
          owner_name?: string | null;
          logo_url?: string | null;
          phone?: string | null;
          email?: string | null;
          address?: string | null;
          upi_id?: string | null;
          bank_details?: string | null;
          invoice_prefix?: string;
          next_invoice_number?: number;
          default_due_days?: number;
          remind_overdue_items?: boolean;
          remind_due_today?: boolean;
          remind_stale_approvals?: boolean;
          remind_overdue_payments?: boolean;
          stale_approval_days?: number;
          payment_nudge_days?: number;
          ai_memory?: string | null;
          ai_love_notes?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      clients: {
        Row: {
          id: string;
          user_id: string;
          name: string;
          color: string;
          instagram_handle: string | null;
          phone: string | null;
          drive_link: string | null;
          canva_link: string | null;
          notes: string | null;
          retainer_amount: number | null;
          billing_day: number | null;
          deliverables: string | null;
          archived: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string;
          name: string;
          color?: string;
          instagram_handle?: string | null;
          phone?: string | null;
          drive_link?: string | null;
          canva_link?: string | null;
          notes?: string | null;
          retainer_amount?: number | null;
          billing_day?: number | null;
          deliverables?: string | null;
          archived?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          name?: string;
          color?: string;
          instagram_handle?: string | null;
          phone?: string | null;
          drive_link?: string | null;
          canva_link?: string | null;
          notes?: string | null;
          retainer_amount?: number | null;
          billing_day?: number | null;
          deliverables?: string | null;
          archived?: boolean;
          created_at?: string;
        };
        Relationships: [];
      };
      content_items: {
        Row: {
          id: string;
          user_id: string;
          client_id: string;
          title: string;
          type: Database["public"]["Enums"]["content_type"];
          status: Database["public"]["Enums"]["content_status"];
          due_date: string | null;
          post_date: string | null;
          caption: string | null;
          asset_link: string | null;
          approval_sent_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string;
          client_id: string;
          title: string;
          type?: Database["public"]["Enums"]["content_type"];
          status?: Database["public"]["Enums"]["content_status"];
          due_date?: string | null;
          post_date?: string | null;
          caption?: string | null;
          asset_link?: string | null;
          approval_sent_at?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          client_id?: string;
          title?: string;
          type?: Database["public"]["Enums"]["content_type"];
          status?: Database["public"]["Enums"]["content_status"];
          due_date?: string | null;
          post_date?: string | null;
          caption?: string | null;
          asset_link?: string | null;
          approval_sent_at?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "content_items_client_id_fkey";
            columns: ["client_id"];
            isOneToOne: false;
            referencedRelation: "clients";
            referencedColumns: ["id"];
          },
        ];
      };
      tasks: {
        Row: {
          id: string;
          user_id: string;
          client_id: string | null;
          title: string;
          due_date: string | null;
          done: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string;
          client_id?: string | null;
          title: string;
          due_date?: string | null;
          done?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          client_id?: string | null;
          title?: string;
          due_date?: string | null;
          done?: boolean;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "tasks_client_id_fkey";
            columns: ["client_id"];
            isOneToOne: false;
            referencedRelation: "clients";
            referencedColumns: ["id"];
          },
        ];
      };
      invoices: {
        Row: {
          id: string;
          user_id: string;
          client_id: string;
          number: string;
          issue_date: string;
          due_date: string;
          period_label: string | null;
          status: Database["public"]["Enums"]["invoice_status"];
          discount: number;
          notes: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string;
          client_id: string;
          number: string;
          issue_date?: string;
          due_date: string;
          period_label?: string | null;
          status?: Database["public"]["Enums"]["invoice_status"];
          discount?: number;
          notes?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          client_id?: string;
          number?: string;
          issue_date?: string;
          due_date?: string;
          period_label?: string | null;
          status?: Database["public"]["Enums"]["invoice_status"];
          discount?: number;
          notes?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "invoices_client_id_fkey";
            columns: ["client_id"];
            isOneToOne: false;
            referencedRelation: "clients";
            referencedColumns: ["id"];
          },
        ];
      };
      invoice_items: {
        Row: {
          id: string;
          user_id: string;
          invoice_id: string;
          description: string;
          quantity: number;
          rate: number;
        };
        Insert: {
          id?: string;
          user_id?: string;
          invoice_id: string;
          description: string;
          quantity?: number;
          rate: number;
        };
        Update: {
          id?: string;
          user_id?: string;
          invoice_id?: string;
          description?: string;
          quantity?: number;
          rate?: number;
        };
        Relationships: [
          {
            foreignKeyName: "invoice_items_invoice_id_fkey";
            columns: ["invoice_id"];
            isOneToOne: false;
            referencedRelation: "invoices";
            referencedColumns: ["id"];
          },
        ];
      };
      payments: {
        Row: {
          id: string;
          user_id: string;
          invoice_id: string;
          amount: number;
          paid_on: string;
          method: Database["public"]["Enums"]["payment_method"];
          note: string | null;
        };
        Insert: {
          id?: string;
          user_id?: string;
          invoice_id: string;
          amount: number;
          paid_on?: string;
          method?: Database["public"]["Enums"]["payment_method"];
          note?: string | null;
        };
        Update: {
          id?: string;
          user_id?: string;
          invoice_id?: string;
          amount?: number;
          paid_on?: string;
          method?: Database["public"]["Enums"]["payment_method"];
          note?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "payments_invoice_id_fkey";
            columns: ["invoice_id"];
            isOneToOne: false;
            referencedRelation: "invoices";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      invoice_summary: {
        Row: {
          id: string | null;
          user_id: string | null;
          client_id: string | null;
          number: string | null;
          issue_date: string | null;
          due_date: string | null;
          period_label: string | null;
          stored_status: Database["public"]["Enums"]["invoice_status"] | null;
          subtotal: number | null;
          discount: number | null;
          total: number | null;
          paid: number | null;
          balance: number | null;
          display_status: DisplayInvoiceStatus | null;
          days_overdue: number | null;
        };
        Relationships: [
          {
            foreignKeyName: "invoices_client_id_fkey";
            columns: ["client_id"];
            isOneToOne: false;
            referencedRelation: "clients";
            referencedColumns: ["id"];
          },
        ];
      };
      money_overview: {
        Row: {
          user_id: string | null;
          received_this_month: number | null;
          pending: number | null;
          overdue: number | null;
          expected_monthly_retainers: number | null;
        };
        Relationships: [];
      };
    };
    Functions: {
      next_invoice_number: {
        Args: Record<PropertyKey, never>;
        Returns: string;
      };
    };
    Enums: {
      content_type: "story" | "post" | "reel" | "carousel";
      content_status:
        | "idea"
        | "in_progress"
        | "ready"
        | "sent_for_approval"
        | "approved"
        | "scheduled"
        | "posted";
      invoice_status: "draft" | "sent" | "partially_paid" | "paid";
      payment_method: "upi" | "bank" | "cash" | "other";
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type PublicSchema = Database["public"];

export type Tables<T extends keyof PublicSchema["Tables"]> =
  PublicSchema["Tables"][T]["Row"];

export type TablesInsert<T extends keyof PublicSchema["Tables"]> =
  PublicSchema["Tables"][T]["Insert"];

export type TablesUpdate<T extends keyof PublicSchema["Tables"]> =
  PublicSchema["Tables"][T]["Update"];

export type Views<T extends keyof PublicSchema["Views"]> =
  PublicSchema["Views"][T]["Row"];

export type Enums<T extends keyof PublicSchema["Enums"]> =
  PublicSchema["Enums"][T];

export type BusinessProfile = Tables<"business_profile">;
export type Client = Tables<"clients">;
export type ContentItem = Tables<"content_items">;
export type Task = Tables<"tasks">;
export type Invoice = Tables<"invoices">;
export type InvoiceItem = Tables<"invoice_items">;
export type Payment = Tables<"payments">;
export type InvoiceSummary = Views<"invoice_summary">;
export type MoneyOverview = Views<"money_overview">;
