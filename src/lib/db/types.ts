export type Json =
  string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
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
      account_deletion_requests: {
        Row: {
          created_at: string;
          id: string;
          reason: string | null;
          requested_at: string;
          reviewed_at: string | null;
          reviewed_by: string | null;
          status: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          reason?: string | null;
          requested_at?: string;
          reviewed_at?: string | null;
          reviewed_by?: string | null;
          status?: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          reason?: string | null;
          requested_at?: string;
          reviewed_at?: string | null;
          reviewed_by?: string | null;
          status?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      ad_slots: {
        Row: {
          ad_format: string;
          adsense_slot_id: string | null;
          created_at: string;
          id: string;
          is_enabled: boolean;
          min_height_px: number;
          name: string;
          placement_surface: string;
          slot_key: string;
          updated_at: string;
          updated_by: string | null;
        };
        ComputedFields: never;
        Insert: {
          ad_format?: string;
          adsense_slot_id?: string | null;
          created_at?: string;
          id?: string;
          is_enabled?: boolean;
          min_height_px?: number;
          name: string;
          placement_surface: string;
          slot_key: string;
          updated_at?: string;
          updated_by?: string | null;
        };
        Update: {
          ad_format?: string;
          adsense_slot_id?: string | null;
          created_at?: string;
          id?: string;
          is_enabled?: boolean;
          min_height_px?: number;
          name?: string;
          placement_surface?: string;
          slot_key?: string;
          updated_at?: string;
          updated_by?: string | null;
        };
        Relationships: [];
      };
      admin_audit_logs: {
        Row: {
          action: string;
          actor_user_id: string | null;
          created_at: string;
          entity_id: string | null;
          entity_type: string;
          id: string;
          payload: NonNullable<Json>;
          status: string;
        };
        ComputedFields: never;
        Insert: {
          action: string;
          actor_user_id?: string | null;
          created_at?: string;
          entity_id?: string | null;
          entity_type: string;
          id?: string;
          payload?: NonNullable<Json>;
          status?: string;
        };
        Update: {
          action?: string;
          actor_user_id?: string | null;
          created_at?: string;
          entity_id?: string | null;
          entity_type?: string;
          id?: string;
          payload?: NonNullable<Json>;
          status?: string;
        };
        Relationships: [];
      };
      affiliate_conversions: {
        Row: {
          commission_minor: number | null;
          conversion_status: string;
          created_at: string;
          created_by: string | null;
          currency: string;
          external_order_ref: string;
          external_product_id: string | null;
          id: string;
          marketplace_id: string;
          offer_id: string | null;
          order_amount_minor: number | null;
          outbound_click_id: string | null;
          product_id: string | null;
          reconciled_at: string | null;
          reconciliation_notes: string | null;
          reported_at: string;
          updated_at: string;
          utm_campaign: string | null;
        };
        ComputedFields: never;
        Insert: {
          commission_minor?: number | null;
          conversion_status?: string;
          created_at?: string;
          created_by?: string | null;
          currency?: string;
          external_order_ref: string;
          external_product_id?: string | null;
          id?: string;
          marketplace_id: string;
          offer_id?: string | null;
          order_amount_minor?: number | null;
          outbound_click_id?: string | null;
          product_id?: string | null;
          reconciled_at?: string | null;
          reconciliation_notes?: string | null;
          reported_at?: string;
          updated_at?: string;
          utm_campaign?: string | null;
        };
        Update: {
          commission_minor?: number | null;
          conversion_status?: string;
          created_at?: string;
          created_by?: string | null;
          currency?: string;
          external_order_ref?: string;
          external_product_id?: string | null;
          id?: string;
          marketplace_id?: string;
          offer_id?: string | null;
          order_amount_minor?: number | null;
          outbound_click_id?: string | null;
          product_id?: string | null;
          reconciled_at?: string | null;
          reconciliation_notes?: string | null;
          reported_at?: string;
          updated_at?: string;
          utm_campaign?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "affiliate_conversions_marketplace_id_fkey";
            columns: ["marketplace_id"];
            isOneToOne: false;
            referencedRelation: "marketplaces";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "affiliate_conversions_offer_id_fkey";
            columns: ["offer_id"];
            isOneToOne: false;
            referencedRelation: "product_offers";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "affiliate_conversions_outbound_click_id_fkey";
            columns: ["outbound_click_id"];
            isOneToOne: false;
            referencedRelation: "outbound_clicks";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "affiliate_conversions_product_id_fkey";
            columns: ["product_id"];
            isOneToOne: false;
            referencedRelation: "products";
            referencedColumns: ["id"];
          },
        ];
      };
      analytics_visit_events: {
        Row: {
          acquisition_channel: string;
          consent_granted: boolean;
          id: string;
          is_returning: boolean;
          page_path: string;
          user_id: string | null;
          utm_campaign: string | null;
          utm_medium: string | null;
          utm_source: string | null;
          visited_at: string;
          visitor_token_hash: string;
        };
        ComputedFields: never;
        Insert: {
          acquisition_channel?: string;
          consent_granted?: boolean;
          id?: string;
          is_returning?: boolean;
          page_path: string;
          user_id?: string | null;
          utm_campaign?: string | null;
          utm_medium?: string | null;
          utm_source?: string | null;
          visited_at?: string;
          visitor_token_hash: string;
        };
        Update: {
          acquisition_channel?: string;
          consent_granted?: boolean;
          id?: string;
          is_returning?: boolean;
          page_path?: string;
          user_id?: string | null;
          utm_campaign?: string | null;
          utm_medium?: string | null;
          utm_source?: string | null;
          visited_at?: string;
          visitor_token_hash?: string;
        };
        Relationships: [];
      };
      article_categories: {
        Row: {
          created_at: string;
          description: string | null;
          id: string;
          name: string;
          slug: string;
          sort_order: number;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          description?: string | null;
          id?: string;
          name: string;
          slug: string;
          sort_order?: number;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          description?: string | null;
          id?: string;
          name?: string;
          slug?: string;
          sort_order?: number;
          updated_at?: string;
        };
        Relationships: [];
      };
      article_related_products: {
        Row: {
          article_id: string;
          created_at: string;
          editor_note: string | null;
          product_id: string;
          sort_order: number;
        };
        ComputedFields: never;
        Insert: {
          article_id: string;
          created_at?: string;
          editor_note?: string | null;
          product_id: string;
          sort_order?: number;
        };
        Update: {
          article_id?: string;
          created_at?: string;
          editor_note?: string | null;
          product_id?: string;
          sort_order?: number;
        };
        Relationships: [
          {
            foreignKeyName: "article_related_products_article_id_fkey";
            columns: ["article_id"];
            isOneToOne: false;
            referencedRelation: "articles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "article_related_products_product_id_fkey";
            columns: ["product_id"];
            isOneToOne: false;
            referencedRelation: "products";
            referencedColumns: ["id"];
          },
        ];
      };
      articles: {
        Row: {
          article_category_id: string | null;
          author_bio: string | null;
          author_id: string | null;
          author_name: string;
          author_role: string | null;
          body_markdown: string;
          canonical_url: string | null;
          cover_image_alt: string | null;
          cover_storage_bucket: string | null;
          cover_storage_path: string | null;
          created_at: string;
          excerpt: string | null;
          external_cover_url: string | null;
          id: string;
          is_featured: boolean;
          is_sponsored: boolean;
          published_at: string | null;
          publishing_status: Database["public"]["Enums"]["publishing_status"];
          reading_time_minutes: number;
          related_department: string | null;
          scheduled_for: string | null;
          seo_description: string | null;
          seo_title: string | null;
          slug: string;
          sponsor_name: string | null;
          sponsorship_disclosure: string | null;
          title: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          article_category_id?: string | null;
          author_bio?: string | null;
          author_id?: string | null;
          author_name?: string;
          author_role?: string | null;
          body_markdown: string;
          canonical_url?: string | null;
          cover_image_alt?: string | null;
          cover_storage_bucket?: string | null;
          cover_storage_path?: string | null;
          created_at?: string;
          excerpt?: string | null;
          external_cover_url?: string | null;
          id?: string;
          is_featured?: boolean;
          is_sponsored?: boolean;
          published_at?: string | null;
          publishing_status?: Database["public"]["Enums"]["publishing_status"];
          reading_time_minutes?: number;
          related_department?: string | null;
          scheduled_for?: string | null;
          seo_description?: string | null;
          seo_title?: string | null;
          slug: string;
          sponsor_name?: string | null;
          sponsorship_disclosure?: string | null;
          title: string;
          updated_at?: string;
        };
        Update: {
          article_category_id?: string | null;
          author_bio?: string | null;
          author_id?: string | null;
          author_name?: string;
          author_role?: string | null;
          body_markdown?: string;
          canonical_url?: string | null;
          cover_image_alt?: string | null;
          cover_storage_bucket?: string | null;
          cover_storage_path?: string | null;
          created_at?: string;
          excerpt?: string | null;
          external_cover_url?: string | null;
          id?: string;
          is_featured?: boolean;
          is_sponsored?: boolean;
          published_at?: string | null;
          publishing_status?: Database["public"]["Enums"]["publishing_status"];
          reading_time_minutes?: number;
          related_department?: string | null;
          scheduled_for?: string | null;
          seo_description?: string | null;
          seo_title?: string | null;
          slug?: string;
          sponsor_name?: string | null;
          sponsorship_disclosure?: string | null;
          title?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "articles_article_category_id_fkey";
            columns: ["article_category_id"];
            isOneToOne: false;
            referencedRelation: "article_categories";
            referencedColumns: ["id"];
          },
        ];
      };
      automation_job_runs: {
        Row: {
          actor_user_id: string | null;
          attempt_count: number;
          created_at: string;
          duration_ms: number | null;
          error_message: string | null;
          finished_at: string | null;
          id: string;
          idempotency_key: string | null;
          job_name: string;
          max_attempts: number;
          next_retry_at: string | null;
          started_at: string;
          status: string;
          summary: NonNullable<Json>;
          trigger_source: string;
        };
        ComputedFields: never;
        Insert: {
          actor_user_id?: string | null;
          attempt_count?: number;
          created_at?: string;
          duration_ms?: number | null;
          error_message?: string | null;
          finished_at?: string | null;
          id?: string;
          idempotency_key?: string | null;
          job_name: string;
          max_attempts?: number;
          next_retry_at?: string | null;
          started_at?: string;
          status?: string;
          summary?: NonNullable<Json>;
          trigger_source?: string;
        };
        Update: {
          actor_user_id?: string | null;
          attempt_count?: number;
          created_at?: string;
          duration_ms?: number | null;
          error_message?: string | null;
          finished_at?: string | null;
          id?: string;
          idempotency_key?: string | null;
          job_name?: string;
          max_attempts?: number;
          next_retry_at?: string | null;
          started_at?: string;
          status?: string;
          summary?: NonNullable<Json>;
          trigger_source?: string;
        };
        Relationships: [];
      };
      banners: {
        Row: {
          campaign_code: string | null;
          created_at: string;
          created_by: string | null;
          cta_href: string | null;
          cta_label: string | null;
          ends_at: string | null;
          id: string;
          is_sponsored: boolean;
          placement: string;
          publishing_status: Database["public"]["Enums"]["publishing_status"];
          slug: string;
          sort_order: number;
          sponsor_name: string | null;
          sponsorship_disclosure: string | null;
          starts_at: string | null;
          storage_bucket: string | null;
          storage_path: string | null;
          subtitle: string | null;
          title: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          campaign_code?: string | null;
          created_at?: string;
          created_by?: string | null;
          cta_href?: string | null;
          cta_label?: string | null;
          ends_at?: string | null;
          id?: string;
          is_sponsored?: boolean;
          placement?: string;
          publishing_status?: Database["public"]["Enums"]["publishing_status"];
          slug: string;
          sort_order?: number;
          sponsor_name?: string | null;
          sponsorship_disclosure?: string | null;
          starts_at?: string | null;
          storage_bucket?: string | null;
          storage_path?: string | null;
          subtitle?: string | null;
          title: string;
          updated_at?: string;
        };
        Update: {
          campaign_code?: string | null;
          created_at?: string;
          created_by?: string | null;
          cta_href?: string | null;
          cta_label?: string | null;
          ends_at?: string | null;
          id?: string;
          is_sponsored?: boolean;
          placement?: string;
          publishing_status?: Database["public"]["Enums"]["publishing_status"];
          slug?: string;
          sort_order?: number;
          sponsor_name?: string | null;
          sponsorship_disclosure?: string | null;
          starts_at?: string | null;
          storage_bucket?: string | null;
          storage_path?: string | null;
          subtitle?: string | null;
          title?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      brands: {
        Row: {
          created_at: string;
          description: string | null;
          id: string;
          is_active: boolean;
          is_featured: boolean;
          logo_storage_path: string | null;
          name: string;
          seo_description: string | null;
          slug: string;
          updated_at: string;
          website_url: string | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          description?: string | null;
          id?: string;
          is_active?: boolean;
          is_featured?: boolean;
          logo_storage_path?: string | null;
          name: string;
          seo_description?: string | null;
          slug: string;
          updated_at?: string;
          website_url?: string | null;
        };
        Update: {
          created_at?: string;
          description?: string | null;
          id?: string;
          is_active?: boolean;
          is_featured?: boolean;
          logo_storage_path?: string | null;
          name?: string;
          seo_description?: string | null;
          slug?: string;
          updated_at?: string;
          website_url?: string | null;
        };
        Relationships: [];
      };
      categories: {
        Row: {
          artwork_storage_bucket: string | null;
          artwork_storage_path: string | null;
          created_at: string;
          department: string;
          description: string | null;
          icon_name: string | null;
          id: string;
          is_active: boolean;
          name: string;
          parent_id: string | null;
          seo_description: string | null;
          slug: string;
          sort_order: number;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          artwork_storage_bucket?: string | null;
          artwork_storage_path?: string | null;
          created_at?: string;
          department: string;
          description?: string | null;
          icon_name?: string | null;
          id?: string;
          is_active?: boolean;
          name: string;
          parent_id?: string | null;
          seo_description?: string | null;
          slug: string;
          sort_order?: number;
          updated_at?: string;
        };
        Update: {
          artwork_storage_bucket?: string | null;
          artwork_storage_path?: string | null;
          created_at?: string;
          department?: string;
          description?: string | null;
          icon_name?: string | null;
          id?: string;
          is_active?: boolean;
          name?: string;
          parent_id?: string | null;
          seo_description?: string | null;
          slug?: string;
          sort_order?: number;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "categories_parent_id_fkey";
            columns: ["parent_id"];
            isOneToOne: false;
            referencedRelation: "categories";
            referencedColumns: ["id"];
          },
        ];
      };
      dapper_drop_product_feedback: {
        Row: {
          comment: string;
          created_at: string;
          fit_feedback: string;
          id: string;
          product_id: string;
          status: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          comment: string;
          created_at?: string;
          fit_feedback?: string;
          id?: string;
          product_id: string;
          status?: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          comment?: string;
          created_at?: string;
          fit_feedback?: string;
          id?: string;
          product_id?: string;
          status?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "dapper_drop_product_feedback_product_id_fkey";
            columns: ["product_id"];
            isOneToOne: false;
            referencedRelation: "products";
            referencedColumns: ["id"];
          },
        ];
      };
      deal_events: {
        Row: {
          created_at: string;
          detected_at: string;
          discount_percent: number;
          event_type: string;
          id: string;
          marketplace_id: string;
          new_price: number;
          offer_id: string;
          previous_price: number | null;
          product_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          detected_at?: string;
          discount_percent: number;
          event_type: string;
          id?: string;
          marketplace_id: string;
          new_price: number;
          offer_id: string;
          previous_price?: number | null;
          product_id: string;
        };
        Update: {
          created_at?: string;
          detected_at?: string;
          discount_percent?: number;
          event_type?: string;
          id?: string;
          marketplace_id?: string;
          new_price?: number;
          offer_id?: string;
          previous_price?: number | null;
          product_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "deal_events_marketplace_id_fkey";
            columns: ["marketplace_id"];
            isOneToOne: false;
            referencedRelation: "marketplaces";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "deal_events_offer_id_fkey";
            columns: ["offer_id"];
            isOneToOne: false;
            referencedRelation: "product_offers";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "deal_events_product_id_fkey";
            columns: ["product_id"];
            isOneToOne: false;
            referencedRelation: "products";
            referencedColumns: ["id"];
          },
        ];
      };
      editorial_collections: {
        Row: {
          cover_storage_bucket: string | null;
          cover_storage_path: string | null;
          created_at: string;
          cta_href: string | null;
          cta_label: string | null;
          description: string | null;
          eyebrow: string | null;
          id: string;
          is_sponsored: boolean;
          publishing_status: Database["public"]["Enums"]["publishing_status"];
          slug: string;
          sort_order: number;
          sponsor_name: string | null;
          sponsorship_disclosure: string | null;
          title: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          cover_storage_bucket?: string | null;
          cover_storage_path?: string | null;
          created_at?: string;
          cta_href?: string | null;
          cta_label?: string | null;
          description?: string | null;
          eyebrow?: string | null;
          id?: string;
          is_sponsored?: boolean;
          publishing_status?: Database["public"]["Enums"]["publishing_status"];
          slug: string;
          sort_order?: number;
          sponsor_name?: string | null;
          sponsorship_disclosure?: string | null;
          title: string;
          updated_at?: string;
        };
        Update: {
          cover_storage_bucket?: string | null;
          cover_storage_path?: string | null;
          created_at?: string;
          cta_href?: string | null;
          cta_label?: string | null;
          description?: string | null;
          eyebrow?: string | null;
          id?: string;
          is_sponsored?: boolean;
          publishing_status?: Database["public"]["Enums"]["publishing_status"];
          slug?: string;
          sort_order?: number;
          sponsor_name?: string | null;
          sponsorship_disclosure?: string | null;
          title?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      external_product_identifiers: {
        Row: {
          canonical_url: string | null;
          created_at: string;
          external_product_id: string;
          external_sku: string | null;
          id: string;
          marketplace_id: string;
          product_id: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          canonical_url?: string | null;
          created_at?: string;
          external_product_id: string;
          external_sku?: string | null;
          id?: string;
          marketplace_id: string;
          product_id: string;
          updated_at?: string;
        };
        Update: {
          canonical_url?: string | null;
          created_at?: string;
          external_product_id?: string;
          external_sku?: string | null;
          id?: string;
          marketplace_id?: string;
          product_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "external_product_identifiers_marketplace_id_fkey";
            columns: ["marketplace_id"];
            isOneToOne: false;
            referencedRelation: "marketplaces";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "external_product_identifiers_product_id_fkey";
            columns: ["product_id"];
            isOneToOne: false;
            referencedRelation: "products";
            referencedColumns: ["id"];
          },
        ];
      };
      external_product_reviews: {
        Row: {
          author_label: string | null;
          created_at: string;
          id: string;
          marketplace_id: string | null;
          product_id: string;
          published_at: string | null;
          rating: number | null;
          source_name: string;
          source_url: string | null;
          summary: string;
          verified_purchase: boolean;
        };
        ComputedFields: never;
        Insert: {
          author_label?: string | null;
          created_at?: string;
          id?: string;
          marketplace_id?: string | null;
          product_id: string;
          published_at?: string | null;
          rating?: number | null;
          source_name: string;
          source_url?: string | null;
          summary: string;
          verified_purchase?: boolean;
        };
        Update: {
          author_label?: string | null;
          created_at?: string;
          id?: string;
          marketplace_id?: string | null;
          product_id?: string;
          published_at?: string | null;
          rating?: number | null;
          source_name?: string;
          source_url?: string | null;
          summary?: string;
          verified_purchase?: boolean;
        };
        Relationships: [
          {
            foreignKeyName: "external_product_reviews_marketplace_id_fkey";
            columns: ["marketplace_id"];
            isOneToOne: false;
            referencedRelation: "marketplaces";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "external_product_reviews_product_id_fkey";
            columns: ["product_id"];
            isOneToOne: false;
            referencedRelation: "products";
            referencedColumns: ["id"];
          },
        ];
      };
      failed_sync_jobs: {
        Row: {
          attempt_count: number;
          created_at: string;
          id: string;
          idempotency_key: string | null;
          job_run_id: string | null;
          job_type: string;
          last_error: string;
          marketplace_id: string | null;
          max_attempts: number;
          next_retry_at: string | null;
          payload: NonNullable<Json>;
          resolution_notes: string | null;
          resolved_at: string | null;
          resolved_by: string | null;
          status: string;
          sync_log_id: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          attempt_count?: number;
          created_at?: string;
          id?: string;
          idempotency_key?: string | null;
          job_run_id?: string | null;
          job_type: string;
          last_error: string;
          marketplace_id?: string | null;
          max_attempts?: number;
          next_retry_at?: string | null;
          payload?: NonNullable<Json>;
          resolution_notes?: string | null;
          resolved_at?: string | null;
          resolved_by?: string | null;
          status?: string;
          sync_log_id?: string | null;
          updated_at?: string;
        };
        Update: {
          attempt_count?: number;
          created_at?: string;
          id?: string;
          idempotency_key?: string | null;
          job_run_id?: string | null;
          job_type?: string;
          last_error?: string;
          marketplace_id?: string | null;
          max_attempts?: number;
          next_retry_at?: string | null;
          payload?: NonNullable<Json>;
          resolution_notes?: string | null;
          resolved_at?: string | null;
          resolved_by?: string | null;
          status?: string;
          sync_log_id?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "failed_sync_jobs_job_run_id_fkey";
            columns: ["job_run_id"];
            isOneToOne: false;
            referencedRelation: "automation_job_runs";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "failed_sync_jobs_marketplace_id_fkey";
            columns: ["marketplace_id"];
            isOneToOne: false;
            referencedRelation: "marketplaces";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "failed_sync_jobs_sync_log_id_fkey";
            columns: ["sync_log_id"];
            isOneToOne: false;
            referencedRelation: "sync_logs";
            referencedColumns: ["id"];
          },
        ];
      };
      homepage_sections: {
        Row: {
          config: NonNullable<Json>;
          created_at: string;
          cta_href: string | null;
          cta_label: string | null;
          display_order: number;
          ends_at: string | null;
          eyebrow: string | null;
          id: string;
          is_enabled: boolean;
          max_items: number;
          section_key: string;
          starts_at: string | null;
          subtitle: string | null;
          title: string;
          updated_at: string;
          updated_by: string | null;
        };
        ComputedFields: never;
        Insert: {
          config?: NonNullable<Json>;
          created_at?: string;
          cta_href?: string | null;
          cta_label?: string | null;
          display_order: number;
          ends_at?: string | null;
          eyebrow?: string | null;
          id?: string;
          is_enabled?: boolean;
          max_items?: number;
          section_key: string;
          starts_at?: string | null;
          subtitle?: string | null;
          title: string;
          updated_at?: string;
          updated_by?: string | null;
        };
        Update: {
          config?: NonNullable<Json>;
          created_at?: string;
          cta_href?: string | null;
          cta_label?: string | null;
          display_order?: number;
          ends_at?: string | null;
          eyebrow?: string | null;
          id?: string;
          is_enabled?: boolean;
          max_items?: number;
          section_key?: string;
          starts_at?: string | null;
          subtitle?: string | null;
          title?: string;
          updated_at?: string;
          updated_by?: string | null;
        };
        Relationships: [];
      };
      marketplace_categories: {
        Row: {
          category_id: string | null;
          created_at: string;
          external_category_id: string;
          external_category_name: string;
          feed_endpoint: string | null;
          id: string;
          is_active: boolean;
          marketplace_id: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          category_id?: string | null;
          created_at?: string;
          external_category_id: string;
          external_category_name: string;
          feed_endpoint?: string | null;
          id?: string;
          is_active?: boolean;
          marketplace_id: string;
          updated_at?: string;
        };
        Update: {
          category_id?: string | null;
          created_at?: string;
          external_category_id?: string;
          external_category_name?: string;
          feed_endpoint?: string | null;
          id?: string;
          is_active?: boolean;
          marketplace_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "marketplace_categories_category_id_fkey";
            columns: ["category_id"];
            isOneToOne: false;
            referencedRelation: "categories";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "marketplace_categories_marketplace_id_fkey";
            columns: ["marketplace_id"];
            isOneToOne: false;
            referencedRelation: "marketplaces";
            referencedColumns: ["id"];
          },
        ];
      };
      marketplaces: {
        Row: {
          affiliate_program_name: string | null;
          allowed_redirect_hosts: string[];
          base_url: string;
          code: string;
          created_at: string;
          id: string;
          is_active: boolean;
          name: string;
          sync_enabled: boolean;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          affiliate_program_name?: string | null;
          allowed_redirect_hosts?: string[];
          base_url: string;
          code: string;
          created_at?: string;
          id?: string;
          is_active?: boolean;
          name: string;
          sync_enabled?: boolean;
          updated_at?: string;
        };
        Update: {
          affiliate_program_name?: string | null;
          allowed_redirect_hosts?: string[];
          base_url?: string;
          code?: string;
          created_at?: string;
          id?: string;
          is_active?: boolean;
          name?: string;
          sync_enabled?: boolean;
          updated_at?: string;
        };
        Relationships: [];
      };
      monetization_settings: {
        Row: {
          ads_txt_publisher_line: string | null;
          adsense_enabled: boolean;
          adsense_publisher_id: string | null;
          default_affiliate_disclosure: string;
          id: string;
          sponsored_placements_enabled: boolean;
          updated_at: string;
          updated_by: string | null;
        };
        ComputedFields: never;
        Insert: {
          ads_txt_publisher_line?: string | null;
          adsense_enabled?: boolean;
          adsense_publisher_id?: string | null;
          default_affiliate_disclosure?: string;
          id?: string;
          sponsored_placements_enabled?: boolean;
          updated_at?: string;
          updated_by?: string | null;
        };
        Update: {
          ads_txt_publisher_line?: string | null;
          adsense_enabled?: boolean;
          adsense_publisher_id?: string | null;
          default_affiliate_disclosure?: string;
          id?: string;
          sponsored_placements_enabled?: boolean;
          updated_at?: string;
          updated_by?: string | null;
        };
        Relationships: [];
      };
      notifications: {
        Row: {
          attempt_count: number;
          body: string;
          channel: string;
          created_at: string;
          failure_reason: string | null;
          id: string;
          idempotency_key: string | null;
          max_attempts: number;
          metadata: NonNullable<Json>;
          next_retry_at: string | null;
          notification_type: string;
          offer_id: string | null;
          product_id: string | null;
          read_at: string | null;
          recipient_address: string | null;
          sent_at: string | null;
          status: string;
          title: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          attempt_count?: number;
          body: string;
          channel: string;
          created_at?: string;
          failure_reason?: string | null;
          id?: string;
          idempotency_key?: string | null;
          max_attempts?: number;
          metadata?: NonNullable<Json>;
          next_retry_at?: string | null;
          notification_type?: string;
          offer_id?: string | null;
          product_id?: string | null;
          read_at?: string | null;
          recipient_address?: string | null;
          sent_at?: string | null;
          status?: string;
          title: string;
          user_id: string;
        };
        Update: {
          attempt_count?: number;
          body?: string;
          channel?: string;
          created_at?: string;
          failure_reason?: string | null;
          id?: string;
          idempotency_key?: string | null;
          max_attempts?: number;
          metadata?: NonNullable<Json>;
          next_retry_at?: string | null;
          notification_type?: string;
          offer_id?: string | null;
          product_id?: string | null;
          read_at?: string | null;
          recipient_address?: string | null;
          sent_at?: string | null;
          status?: string;
          title?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "notifications_offer_id_fkey";
            columns: ["offer_id"];
            isOneToOne: false;
            referencedRelation: "product_offers";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "notifications_product_id_fkey";
            columns: ["product_id"];
            isOneToOne: false;
            referencedRelation: "products";
            referencedColumns: ["id"];
          },
        ];
      };
      operational_alerts: {
        Row: {
          acknowledged_at: string | null;
          acknowledged_by: string | null;
          alert_key: string;
          created_at: string;
          failure_count: number;
          id: string;
          message: string;
          metadata: NonNullable<Json>;
          severity: string;
          status: string;
          title: string;
        };
        ComputedFields: never;
        Insert: {
          acknowledged_at?: string | null;
          acknowledged_by?: string | null;
          alert_key: string;
          created_at?: string;
          failure_count?: number;
          id?: string;
          message: string;
          metadata?: NonNullable<Json>;
          severity?: string;
          status?: string;
          title: string;
        };
        Update: {
          acknowledged_at?: string | null;
          acknowledged_by?: string | null;
          alert_key?: string;
          created_at?: string;
          failure_count?: number;
          id?: string;
          message?: string;
          metadata?: NonNullable<Json>;
          severity?: string;
          status?: string;
          title?: string;
        };
        Relationships: [];
      };
      outbound_clicks: {
        Row: {
          acquisition_channel: string;
          attribution_id: string | null;
          category_id: string | null;
          clicked_at: string;
          consent_granted: boolean;
          id: string;
          marketplace_id: string;
          offer_id: string;
          product_id: string;
          referrer_path: string | null;
          session_hash: string | null;
          source_page: string | null;
          user_id: string | null;
          utm_campaign: string | null;
          utm_content: string | null;
          utm_medium: string | null;
          utm_source: string | null;
        };
        ComputedFields: never;
        Insert: {
          acquisition_channel?: string;
          attribution_id?: string | null;
          category_id?: string | null;
          clicked_at?: string;
          consent_granted?: boolean;
          id?: string;
          marketplace_id: string;
          offer_id: string;
          product_id: string;
          referrer_path?: string | null;
          session_hash?: string | null;
          source_page?: string | null;
          user_id?: string | null;
          utm_campaign?: string | null;
          utm_content?: string | null;
          utm_medium?: string | null;
          utm_source?: string | null;
        };
        Update: {
          acquisition_channel?: string;
          attribution_id?: string | null;
          category_id?: string | null;
          clicked_at?: string;
          consent_granted?: boolean;
          id?: string;
          marketplace_id?: string;
          offer_id?: string;
          product_id?: string;
          referrer_path?: string | null;
          session_hash?: string | null;
          source_page?: string | null;
          user_id?: string | null;
          utm_campaign?: string | null;
          utm_content?: string | null;
          utm_medium?: string | null;
          utm_source?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "outbound_clicks_category_id_fkey";
            columns: ["category_id"];
            isOneToOne: false;
            referencedRelation: "categories";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "outbound_clicks_marketplace_id_fkey";
            columns: ["marketplace_id"];
            isOneToOne: false;
            referencedRelation: "marketplaces";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "outbound_clicks_offer_id_fkey";
            columns: ["offer_id"];
            isOneToOne: false;
            referencedRelation: "product_offers";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "outbound_clicks_product_id_fkey";
            columns: ["product_id"];
            isOneToOne: false;
            referencedRelation: "products";
            referencedColumns: ["id"];
          },
        ];
      };
      platform_feedback: {
        Row: {
          category: string;
          created_at: string;
          id: string;
          message: string;
          page_path: string | null;
          status: string;
          subject: string;
          user_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          category: string;
          created_at?: string;
          id?: string;
          message: string;
          page_path?: string | null;
          status?: string;
          subject: string;
          user_id?: string | null;
        };
        Update: {
          category?: string;
          created_at?: string;
          id?: string;
          message?: string;
          page_path?: string | null;
          status?: string;
          subject?: string;
          user_id?: string | null;
        };
        Relationships: [];
      };
      price_history: {
        Row: {
          change_type: string;
          created_at: string;
          currency: string;
          id: string;
          marketplace_id: string;
          new_mrp: number | null;
          new_price: number;
          observed_at: string;
          offer_id: string;
          previous_mrp: number | null;
          previous_price: number | null;
          product_id: string;
          source_reference: string;
        };
        ComputedFields: never;
        Insert: {
          change_type?: string;
          created_at?: string;
          currency?: string;
          id?: string;
          marketplace_id: string;
          new_mrp?: number | null;
          new_price: number;
          observed_at?: string;
          offer_id: string;
          previous_mrp?: number | null;
          previous_price?: number | null;
          product_id: string;
          source_reference: string;
        };
        Update: {
          change_type?: string;
          created_at?: string;
          currency?: string;
          id?: string;
          marketplace_id?: string;
          new_mrp?: number | null;
          new_price?: number;
          observed_at?: string;
          offer_id?: string;
          previous_mrp?: number | null;
          previous_price?: number | null;
          product_id?: string;
          source_reference?: string;
        };
        Relationships: [
          {
            foreignKeyName: "price_history_marketplace_id_fkey";
            columns: ["marketplace_id"];
            isOneToOne: false;
            referencedRelation: "marketplaces";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "price_history_offer_id_fkey";
            columns: ["offer_id"];
            isOneToOne: false;
            referencedRelation: "product_offers";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "price_history_product_id_fkey";
            columns: ["product_id"];
            isOneToOne: false;
            referencedRelation: "products";
            referencedColumns: ["id"];
          },
        ];
      };
      product_categories: {
        Row: {
          category_id: string;
          created_at: string;
          is_primary: boolean;
          product_id: string;
        };
        ComputedFields: never;
        Insert: {
          category_id: string;
          created_at?: string;
          is_primary?: boolean;
          product_id: string;
        };
        Update: {
          category_id?: string;
          created_at?: string;
          is_primary?: boolean;
          product_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "product_categories_category_id_fkey";
            columns: ["category_id"];
            isOneToOne: false;
            referencedRelation: "categories";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "product_categories_product_id_fkey";
            columns: ["product_id"];
            isOneToOne: false;
            referencedRelation: "products";
            referencedColumns: ["id"];
          },
        ];
      };
      product_images: {
        Row: {
          alt_text: string;
          created_at: string;
          external_url: string | null;
          id: string;
          image_source: string;
          is_primary: boolean;
          media_kind: string;
          product_id: string;
          sort_order: number;
          storage_bucket: string | null;
          storage_path: string | null;
          variant_id: string | null;
          view_angle: number | null;
        };
        ComputedFields: never;
        Insert: {
          alt_text: string;
          created_at?: string;
          external_url?: string | null;
          id?: string;
          image_source?: string;
          is_primary?: boolean;
          media_kind?: string;
          product_id: string;
          sort_order?: number;
          storage_bucket?: string | null;
          storage_path?: string | null;
          variant_id?: string | null;
          view_angle?: number | null;
        };
        Update: {
          alt_text?: string;
          created_at?: string;
          external_url?: string | null;
          id?: string;
          image_source?: string;
          is_primary?: boolean;
          media_kind?: string;
          product_id?: string;
          sort_order?: number;
          storage_bucket?: string | null;
          storage_path?: string | null;
          variant_id?: string | null;
          view_angle?: number | null;
        };
        Relationships: [
          {
            foreignKeyName: "product_images_product_id_fkey";
            columns: ["product_id"];
            isOneToOne: false;
            referencedRelation: "products";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "product_images_variant_id_fkey";
            columns: ["variant_id"];
            isOneToOne: false;
            referencedRelation: "product_variants";
            referencedColumns: ["id"];
          },
        ];
      };
      product_offers: {
        Row: {
          affiliate_url: string;
          created_at: string;
          currency: string;
          data_source: Database["public"]["Enums"]["offer_data_source"];
          deal_status: Database["public"]["Enums"]["deal_lifecycle_status"];
          discount_percent: number | null;
          external_product_id: string;
          failure_streak: number;
          id: string;
          is_active: boolean;
          is_demo: boolean;
          last_checked_at: string | null;
          marketplace_id: string;
          mrp: number | null;
          offer_expiry: string | null;
          product_id: string;
          seller_name: string | null;
          seller_rating: number | null;
          seller_rating_count: number | null;
          selling_price: number;
          source_last_updated_at: string | null;
          source_product_url: string;
          stale_after_hours: number;
          stock_status: Database["public"]["Enums"]["stock_status"];
          sync_status: Database["public"]["Enums"]["offer_sync_status"];
          updated_at: string;
          verified_until: string | null;
        };
        ComputedFields: never;
        Insert: {
          affiliate_url: string;
          created_at?: string;
          currency?: string;
          data_source?: Database["public"]["Enums"]["offer_data_source"];
          deal_status?: Database["public"]["Enums"]["deal_lifecycle_status"];
          discount_percent?: never;
          external_product_id: string;
          failure_streak?: number;
          id?: string;
          is_active?: boolean;
          is_demo?: boolean;
          last_checked_at?: string | null;
          marketplace_id: string;
          mrp?: number | null;
          offer_expiry?: string | null;
          product_id: string;
          seller_name?: string | null;
          seller_rating?: number | null;
          seller_rating_count?: number | null;
          selling_price: number;
          source_last_updated_at?: string | null;
          source_product_url: string;
          stale_after_hours?: number;
          stock_status?: Database["public"]["Enums"]["stock_status"];
          sync_status?: Database["public"]["Enums"]["offer_sync_status"];
          updated_at?: string;
          verified_until?: string | null;
        };
        Update: {
          affiliate_url?: string;
          created_at?: string;
          currency?: string;
          data_source?: Database["public"]["Enums"]["offer_data_source"];
          deal_status?: Database["public"]["Enums"]["deal_lifecycle_status"];
          discount_percent?: never;
          external_product_id?: string;
          failure_streak?: number;
          id?: string;
          is_active?: boolean;
          is_demo?: boolean;
          last_checked_at?: string | null;
          marketplace_id?: string;
          mrp?: number | null;
          offer_expiry?: string | null;
          product_id?: string;
          seller_name?: string | null;
          seller_rating?: number | null;
          seller_rating_count?: number | null;
          selling_price?: number;
          source_last_updated_at?: string | null;
          source_product_url?: string;
          stale_after_hours?: number;
          stock_status?: Database["public"]["Enums"]["stock_status"];
          sync_status?: Database["public"]["Enums"]["offer_sync_status"];
          updated_at?: string;
          verified_until?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "product_offers_marketplace_id_fkey";
            columns: ["marketplace_id"];
            isOneToOne: false;
            referencedRelation: "marketplaces";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "product_offers_product_id_fkey";
            columns: ["product_id"];
            isOneToOne: false;
            referencedRelation: "products";
            referencedColumns: ["id"];
          },
        ];
      };
      product_tags: {
        Row: {
          created_at: string;
          id: string;
          product_id: string;
          tag: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          product_id: string;
          tag: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          product_id?: string;
          tag?: string;
        };
        Relationships: [
          {
            foreignKeyName: "product_tags_product_id_fkey";
            columns: ["product_id"];
            isOneToOne: false;
            referencedRelation: "products";
            referencedColumns: ["id"];
          },
        ];
      };
      product_variants: {
        Row: {
          attributes: NonNullable<Json>;
          color_hex: string | null;
          color_name: string | null;
          created_at: string;
          id: string;
          inventory_quantity: number | null;
          is_active: boolean;
          product_id: string;
          size_code: string | null;
          sku: string;
          updated_at: string;
          variant_label: string;
        };
        ComputedFields: never;
        Insert: {
          attributes?: NonNullable<Json>;
          color_hex?: string | null;
          color_name?: string | null;
          created_at?: string;
          id?: string;
          inventory_quantity?: number | null;
          is_active?: boolean;
          product_id: string;
          size_code?: string | null;
          sku: string;
          updated_at?: string;
          variant_label: string;
        };
        Update: {
          attributes?: NonNullable<Json>;
          color_hex?: string | null;
          color_name?: string | null;
          created_at?: string;
          id?: string;
          inventory_quantity?: number | null;
          is_active?: boolean;
          product_id?: string;
          size_code?: string | null;
          sku?: string;
          updated_at?: string;
          variant_label?: string;
        };
        Relationships: [
          {
            foreignKeyName: "product_variants_product_id_fkey";
            columns: ["product_id"];
            isOneToOne: false;
            referencedRelation: "products";
            referencedColumns: ["id"];
          },
        ];
      };
      product_view_events: {
        Row: {
          id: string;
          product_id: string;
          referrer_path: string | null;
          user_id: string | null;
          viewed_at: string;
        };
        ComputedFields: never;
        Insert: {
          id?: string;
          product_id: string;
          referrer_path?: string | null;
          user_id?: string | null;
          viewed_at?: string;
        };
        Update: {
          id?: string;
          product_id?: string;
          referrer_path?: string | null;
          user_id?: string | null;
          viewed_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "product_view_events_product_id_fkey";
            columns: ["product_id"];
            isOneToOne: false;
            referencedRelation: "products";
            referencedColumns: ["id"];
          },
        ];
      };
      products: {
        Row: {
          archived_at: string | null;
          brand_id: string;
          category_id: string;
          created_at: string;
          description: string | null;
          editorial_labels: string[];
          featured_status: Database["public"]["Enums"]["featured_status"];
          id: string;
          internal_sku: string | null;
          is_demo: boolean;
          model_3d_format: string | null;
          model_3d_url: string | null;
          owned_inventory_quantity: number | null;
          ownership_owner: string | null;
          product_rating: number | null;
          product_rating_count: number | null;
          product_type: Database["public"]["Enums"]["product_type"];
          published_at: string | null;
          publishing_status: Database["public"]["Enums"]["publishing_status"];
          rating_source: string | null;
          search_vector: unknown;
          slug: string;
          specifications: NonNullable<Json>;
          title: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          archived_at?: string | null;
          brand_id: string;
          category_id: string;
          created_at?: string;
          description?: string | null;
          editorial_labels?: string[];
          featured_status?: Database["public"]["Enums"]["featured_status"];
          id?: string;
          internal_sku?: string | null;
          is_demo?: boolean;
          model_3d_format?: string | null;
          model_3d_url?: string | null;
          owned_inventory_quantity?: number | null;
          ownership_owner?: string | null;
          product_rating?: number | null;
          product_rating_count?: number | null;
          product_type?: Database["public"]["Enums"]["product_type"];
          published_at?: string | null;
          publishing_status?: Database["public"]["Enums"]["publishing_status"];
          rating_source?: string | null;
          search_vector?: never;
          slug: string;
          specifications?: NonNullable<Json>;
          title: string;
          updated_at?: string;
        };
        Update: {
          archived_at?: string | null;
          brand_id?: string;
          category_id?: string;
          created_at?: string;
          description?: string | null;
          editorial_labels?: string[];
          featured_status?: Database["public"]["Enums"]["featured_status"];
          id?: string;
          internal_sku?: string | null;
          is_demo?: boolean;
          model_3d_format?: string | null;
          model_3d_url?: string | null;
          owned_inventory_quantity?: number | null;
          ownership_owner?: string | null;
          product_rating?: number | null;
          product_rating_count?: number | null;
          product_type?: Database["public"]["Enums"]["product_type"];
          published_at?: string | null;
          publishing_status?: Database["public"]["Enums"]["publishing_status"];
          rating_source?: string | null;
          search_vector?: never;
          slug?: string;
          specifications?: NonNullable<Json>;
          title?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "products_brand_id_fkey";
            columns: ["brand_id"];
            isOneToOne: false;
            referencedRelation: "brands";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "products_category_id_fkey";
            columns: ["category_id"];
            isOneToOne: false;
            referencedRelation: "categories";
            referencedColumns: ["id"];
          },
        ];
      };
      profiles: {
        Row: {
          avatar_url: string | null;
          created_at: string;
          deletion_reason: string | null;
          deletion_requested_at: string | null;
          email: string | null;
          email_verified_at: string | null;
          full_name: string | null;
          id: string;
          last_sign_in_at: string | null;
          phone_e164: string | null;
          phone_verified_at: string | null;
          status: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          avatar_url?: string | null;
          created_at?: string;
          deletion_reason?: string | null;
          deletion_requested_at?: string | null;
          email?: string | null;
          email_verified_at?: string | null;
          full_name?: string | null;
          id: string;
          last_sign_in_at?: string | null;
          phone_e164?: string | null;
          phone_verified_at?: string | null;
          status?: string;
          updated_at?: string;
        };
        Update: {
          avatar_url?: string | null;
          created_at?: string;
          deletion_reason?: string | null;
          deletion_requested_at?: string | null;
          email?: string | null;
          email_verified_at?: string | null;
          full_name?: string | null;
          id?: string;
          last_sign_in_at?: string | null;
          phone_e164?: string | null;
          phone_verified_at?: string | null;
          status?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      recently_viewed: {
        Row: {
          id: string;
          product_id: string;
          user_id: string;
          viewed_at: string;
        };
        ComputedFields: never;
        Insert: {
          id?: string;
          product_id: string;
          user_id: string;
          viewed_at?: string;
        };
        Update: {
          id?: string;
          product_id?: string;
          user_id?: string;
          viewed_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "recently_viewed_product_id_fkey";
            columns: ["product_id"];
            isOneToOne: false;
            referencedRelation: "products";
            referencedColumns: ["id"];
          },
        ];
      };
      saved_products: {
        Row: {
          created_at: string;
          id: string;
          notes: string | null;
          offer_id: string | null;
          product_id: string;
          target_price: number | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          notes?: string | null;
          offer_id?: string | null;
          product_id: string;
          target_price?: number | null;
          user_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          notes?: string | null;
          offer_id?: string | null;
          product_id?: string;
          target_price?: number | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "saved_products_offer_id_fkey";
            columns: ["offer_id"];
            isOneToOne: false;
            referencedRelation: "product_offers";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "saved_products_product_id_fkey";
            columns: ["product_id"];
            isOneToOne: false;
            referencedRelation: "products";
            referencedColumns: ["id"];
          },
        ];
      };
      search_history: {
        Row: {
          department_filter: string | null;
          id: string;
          query_text: string;
          result_count: number;
          searched_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          department_filter?: string | null;
          id?: string;
          query_text: string;
          result_count?: number;
          searched_at?: string;
          user_id: string;
        };
        Update: {
          department_filter?: string | null;
          id?: string;
          query_text?: string;
          result_count?: number;
          searched_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      stock_history: {
        Row: {
          api_check_succeeded: boolean;
          created_at: string;
          id: string;
          marketplace_id: string;
          new_status: Database["public"]["Enums"]["stock_status"];
          observed_at: string;
          offer_id: string;
          previous_status: Database["public"]["Enums"]["stock_status"] | null;
          product_id: string;
          source_reference: string;
        };
        ComputedFields: never;
        Insert: {
          api_check_succeeded?: boolean;
          created_at?: string;
          id?: string;
          marketplace_id: string;
          new_status: Database["public"]["Enums"]["stock_status"];
          observed_at?: string;
          offer_id: string;
          previous_status?: Database["public"]["Enums"]["stock_status"] | null;
          product_id: string;
          source_reference: string;
        };
        Update: {
          api_check_succeeded?: boolean;
          created_at?: string;
          id?: string;
          marketplace_id?: string;
          new_status?: Database["public"]["Enums"]["stock_status"];
          observed_at?: string;
          offer_id?: string;
          previous_status?: Database["public"]["Enums"]["stock_status"] | null;
          product_id?: string;
          source_reference?: string;
        };
        Relationships: [
          {
            foreignKeyName: "stock_history_marketplace_id_fkey";
            columns: ["marketplace_id"];
            isOneToOne: false;
            referencedRelation: "marketplaces";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "stock_history_offer_id_fkey";
            columns: ["offer_id"];
            isOneToOne: false;
            referencedRelation: "product_offers";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "stock_history_product_id_fkey";
            columns: ["product_id"];
            isOneToOne: false;
            referencedRelation: "products";
            referencedColumns: ["id"];
          },
        ];
      };
      sync_logs: {
        Row: {
          error_summary: string | null;
          finished_at: string | null;
          id: string;
          job_name: string;
          marketplace_id: string | null;
          metadata: NonNullable<Json>;
          records_created: number;
          records_processed: number;
          records_rejected: number;
          records_updated: number;
          started_at: string;
          status: string;
          sync_type: string;
        };
        ComputedFields: never;
        Insert: {
          error_summary?: string | null;
          finished_at?: string | null;
          id?: string;
          job_name: string;
          marketplace_id?: string | null;
          metadata?: NonNullable<Json>;
          records_created?: number;
          records_processed?: number;
          records_rejected?: number;
          records_updated?: number;
          started_at?: string;
          status: string;
          sync_type?: string;
        };
        Update: {
          error_summary?: string | null;
          finished_at?: string | null;
          id?: string;
          job_name?: string;
          marketplace_id?: string | null;
          metadata?: NonNullable<Json>;
          records_created?: number;
          records_processed?: number;
          records_rejected?: number;
          records_updated?: number;
          started_at?: string;
          status?: string;
          sync_type?: string;
        };
        Relationships: [
          {
            foreignKeyName: "sync_logs_marketplace_id_fkey";
            columns: ["marketplace_id"];
            isOneToOne: false;
            referencedRelation: "marketplaces";
            referencedColumns: ["id"];
          },
        ];
      };
      user_notification_preferences: {
        Row: {
          back_in_stock_alerts: boolean;
          created_at: string;
          deal_expiry_reminders: boolean;
          email_alerts_enabled: boolean;
          min_discount_percent: number;
          new_deal_alerts: boolean;
          price_drop_alerts: boolean;
          push_alerts_enabled: boolean;
          quiet_hours_end: number | null;
          quiet_hours_start: number | null;
          saved_product_updates: boolean;
          sms_alerts_enabled: boolean;
          unsubscribed_all: boolean;
          updated_at: string;
          user_id: string;
          weekly_digest_enabled: boolean;
        };
        ComputedFields: never;
        Insert: {
          back_in_stock_alerts?: boolean;
          created_at?: string;
          deal_expiry_reminders?: boolean;
          email_alerts_enabled?: boolean;
          min_discount_percent?: number;
          new_deal_alerts?: boolean;
          price_drop_alerts?: boolean;
          push_alerts_enabled?: boolean;
          quiet_hours_end?: number | null;
          quiet_hours_start?: number | null;
          saved_product_updates?: boolean;
          sms_alerts_enabled?: boolean;
          unsubscribed_all?: boolean;
          updated_at?: string;
          user_id: string;
          weekly_digest_enabled?: boolean;
        };
        Update: {
          back_in_stock_alerts?: boolean;
          created_at?: string;
          deal_expiry_reminders?: boolean;
          email_alerts_enabled?: boolean;
          min_discount_percent?: number;
          new_deal_alerts?: boolean;
          price_drop_alerts?: boolean;
          push_alerts_enabled?: boolean;
          quiet_hours_end?: number | null;
          quiet_hours_start?: number | null;
          saved_product_updates?: boolean;
          sms_alerts_enabled?: boolean;
          unsubscribed_all?: boolean;
          updated_at?: string;
          user_id?: string;
          weekly_digest_enabled?: boolean;
        };
        Relationships: [];
      };
      user_preferences: {
        Row: {
          created_at: string;
          max_budget_minor: number | null;
          preferred_currency: string;
          preferred_departments: string[];
          preferred_sizes: NonNullable<Json>;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          max_budget_minor?: number | null;
          preferred_currency?: string;
          preferred_departments?: string[];
          preferred_sizes?: NonNullable<Json>;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          max_budget_minor?: number | null;
          preferred_currency?: string;
          preferred_departments?: string[];
          preferred_sizes?: NonNullable<Json>;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      user_push_subscriptions: {
        Row: {
          auth_key: string;
          created_at: string;
          device_label: string | null;
          endpoint: string;
          id: string;
          is_active: boolean;
          p256dh_key: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          auth_key: string;
          created_at?: string;
          device_label?: string | null;
          endpoint: string;
          id?: string;
          is_active?: boolean;
          p256dh_key: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          auth_key?: string;
          created_at?: string;
          device_label?: string | null;
          endpoint?: string;
          id?: string;
          is_active?: boolean;
          p256dh_key?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      user_roles: {
        Row: {
          created_at: string;
          granted_by: string | null;
          id: string;
          role: Database["public"]["Enums"]["app_role"];
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          granted_by?: string | null;
          id?: string;
          role?: Database["public"]["Enums"]["app_role"];
          user_id: string;
        };
        Update: {
          created_at?: string;
          granted_by?: string | null;
          id?: string;
          role?: Database["public"]["Enums"]["app_role"];
          user_id?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      get_admin_automation_summary: { Args: Record<PropertyKey, never>; Returns: Json };
      get_admin_dashboard_metrics: { Args: Record<PropertyKey, never>; Returns: Json };
      get_admin_phase10_analytics_report: {
        Args: { days_back?: number };
        Returns: Json;
      };
      get_popular_search_terms: {
        Args: { max_count?: number };
        Returns: {
          query_text: string;
          search_count: number;
        }[];
      };
      get_product_popularity_score: {
        Args: { target_product_id: string };
        Returns: number;
      };
      get_product_trending_score: {
        Args: { target_product_id: string };
        Returns: number;
      };
      has_role: {
        Args: {
          check_user_id?: string;
          required_role: Database["public"]["Enums"]["app_role"];
        };
        Returns: boolean;
      };
      is_admin: { Args: { check_user_id?: string }; Returns: boolean };
      normalize_phone_e164: { Args: { raw_phone: string }; Returns: string };
      search_discovery_products: {
        Args: {
          availability_filter?: string;
          brand_slug?: string;
          category_slug?: string;
          color_filter?: string;
          department_slug?: string;
          marketplace_code?: string;
          max_discount?: number;
          max_price?: number;
          min_discount?: number;
          min_price?: number;
          min_rating?: number;
          result_limit?: number;
          result_offset?: number;
          search_query?: string;
          size_filter?: string;
          sort_by?: string;
        };
        Returns: {
          available_colors: string[];
          available_sizes: string[];
          brand_id: string;
          brand_name: string;
          brand_slug: string;
          category_id: string;
          category_name: string;
          category_slug: string;
          corresponding_mrp: number | null;
          created_at: string;
          department: string;
          description: string | null;
          editorial_labels: string[];
          featured_status: Database["public"]["Enums"]["featured_status"];
          has_recent_price_drop: boolean;
          highest_discount_percent: number | null;
          lowest_selling_price: number | null;
          popularity_score: number;
          primary_deal_status:
            Database["public"]["Enums"]["deal_lifecycle_status"] | null;
          primary_image_alt: string | null;
          primary_image_bucket: string | null;
          primary_image_path: string | null;
          primary_image_url: string | null;
          primary_last_checked_at: string | null;
          primary_marketplace_code: string | null;
          primary_marketplace_name: string | null;
          primary_offer_expiry: string | null;
          primary_offer_id: string | null;
          primary_seller_name: string | null;
          primary_seller_rating: number | null;
          primary_stock_status: Database["public"]["Enums"]["stock_status"] | null;
          primary_verified_until: string | null;
          product_id: string;
          product_rating: number | null;
          product_rating_count: number | null;
          product_type: Database["public"]["Enums"]["product_type"];
          published_at: string | null;
          slug: string;
          title: string;
          total_count: number;
          trending_score: number;
        }[];
      };
      search_published_products: {
        Args: {
          category_slug?: string;
          department_slug?: string;
          max_price?: number;
          min_discount?: number;
          result_limit?: number;
          result_offset?: number;
          search_query: string;
        };
        Returns: {
          brand_name: string;
          category_name: string;
          department: string;
          description: string;
          highest_discount_percent: number;
          lowest_selling_price: number;
          product_id: string;
          rank: number;
          slug: string;
          title: string;
        }[];
      };
    };
    Enums: {
      app_role: "USER" | "EDITOR" | "ADMIN" | "SUPER_ADMIN";
      deal_lifecycle_status:
        "ACTIVE" | "EXPIRED" | "PAUSED" | "UNAVAILABLE" | "NEEDS_VERIFICATION";
      featured_status: "NONE" | "FEATURED" | "TRENDING" | "HERO";
      offer_data_source: "API_FEED" | "ADMIN_MANUAL" | "PARTNER_EXPORT";
      offer_sync_status: "ACTIVE" | "STALE" | "PAUSED" | "ERROR";
      product_type: "AFFILIATE" | "MANUAL" | "OWNED";
      publishing_status: "DRAFT" | "PUBLISHED" | "ARCHIVED";
      stock_status: "IN_STOCK" | "OUT_OF_STOCK" | "UNKNOWN";
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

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
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema["CompositeTypes"] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      app_role: ["USER", "EDITOR", "ADMIN", "SUPER_ADMIN"],
      deal_lifecycle_status: [
        "ACTIVE",
        "EXPIRED",
        "PAUSED",
        "UNAVAILABLE",
        "NEEDS_VERIFICATION",
      ],
      featured_status: ["NONE", "FEATURED", "TRENDING", "HERO"],
      offer_data_source: ["API_FEED", "ADMIN_MANUAL", "PARTNER_EXPORT"],
      offer_sync_status: ["ACTIVE", "STALE", "PAUSED", "ERROR"],
      product_type: ["AFFILIATE", "MANUAL", "OWNED"],
      publishing_status: ["DRAFT", "PUBLISHED", "ARCHIVED"],
      stock_status: ["IN_STOCK", "OUT_OF_STOCK", "UNKNOWN"],
    },
  },
} as const;
