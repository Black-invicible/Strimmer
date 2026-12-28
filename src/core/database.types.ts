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
      companies: {
        Row: {
          category: string | null
          created_at: string
          description: string | null
          id: number
          name: string
          website: string | null
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          created_at?: string
          description?: string | null
          id?: number
          name: string
          website?: string | null
        }
        Update: {
          category?: string | null
          created_at?: string
          description?: string | null
          id?: number
          name?: string
          website?: string | null
        }
        Relationships: []
      }
      contacts: {
        Row: {
          created_at: string
          email: string
          id: string
          message: string
          name: string
          phone: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email?: string
          id?: string
          message: string
          name?: string
          phone?: string | null
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          message?: string
          name?: string
          phone?: string | null
        }
        Relationships: []
      }
      creations: {
        Row: {
          category: string
          chapter_sale_enabled: boolean
          cover_image_name: string | null
          cover_image_path: string | null
          created_at: string
          creator_id: string
          description: string
          file_name: string | null
          file_path: string | null
          file_size: number | null
          id: string
          mime_type: string | null
          price: number
          review_status: string
          status: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category: string
          chapter_sale_enabled?: boolean
          cover_image_name?: string | null
          cover_image_path?: string | null
          created_at?: string
          creator_id: string
          description?: string
          file_name?: string | null
          file_path?: string | null
          file_size?: number | null
          id?: string
          mime_type?: string | null
          price?: number
          review_status?: string
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          category?: string
          chapter_sale_enabled?: boolean
          cover_image_name?: string | null
          cover_image_path?: string | null
          created_at?: string
          creator_id?: string
          description?: string
          file_name?: string | null
          file_path?: string | null
          file_size?: number | null
          id?: string
          mime_type?: string | null
          price?: number
          review_status?: string
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "creations_creator_id_fkey"
            columns: ["creator_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      creator_follows: {
        Row: {
          created_at: string
          creator_id: string
          follower_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          creator_id: string
          follower_id: string
        }
        Update: {
          created_at?: string
          creator_id?: string
          follower_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "creator_follows_creator_id_fkey"
            columns: ["creator_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "creator_follows_follower_id_fkey"
            columns: ["follower_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      creator_ledger: {
        Row: {
          amount: number
          created_at: string
          creator_id: string
          currency: string
          entry_type: string
          gift_id: string | null
          id: string
          note: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          creator_id: string
          currency: string
          entry_type: string
          gift_id?: string | null
          id?: string
          note?: string
        }
        Update: {
          amount?: number
          created_at?: string
          creator_id?: string
          currency?: string
          entry_type?: string
          gift_id?: string | null
          id?: string
          note?: string
        }
        Relationships: [
          {
            foreignKeyName: "creator_ledger_creator_id_fkey"
            columns: ["creator_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "creator_ledger_gift_id_fkey"
            columns: ["gift_id"]
            isOneToOne: true
            referencedRelation: "stream_gifts"
            referencedColumns: ["id"]
          },
        ]
      }
      creator_payout_requests: {
        Row: {
          admin_note: string
          amount: number
          creator_id: string
          currency: string
          id: string
          payout_details: NonNullable<Json>
          processed_at: string | null
          requested_at: string
          status: string
        }
        ComputedFields: never
        Insert: {
          admin_note?: string
          amount: number
          creator_id: string
          currency?: string
          id?: string
          payout_details?: NonNullable<Json>
          processed_at?: string | null
          requested_at?: string
          status?: string
        }
        Update: {
          admin_note?: string
          amount?: number
          creator_id?: string
          currency?: string
          id?: string
          payout_details?: NonNullable<Json>
          processed_at?: string | null
          requested_at?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "creator_payout_requests_creator_id_fkey"
            columns: ["creator_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      design_requests: {
        Row: {
          budget: string
          created_at: string
          email: string
          id: string
          message: string
          name: string
          type: string
        }
        ComputedFields: never
        Insert: {
          budget?: string
          created_at?: string
          email?: string
          id?: string
          message: string
          name?: string
          type?: string
        }
        Update: {
          budget?: string
          created_at?: string
          email?: string
          id?: string
          message?: string
          name?: string
          type?: string
        }
        Relationships: []
      }
      designs: {
        Row: {
          caption: string
          category: string
          created_at: string
          id: string
          image: string
          title: string
        }
        ComputedFields: never
        Insert: {
          caption?: string
          category?: string
          created_at?: string
          id?: string
          image: string
          title?: string
        }
        Update: {
          caption?: string
          category?: string
          created_at?: string
          id?: string
          image?: string
          title?: string
        }
        Relationships: []
      }
      direct_conversations: {
        Row: {
          created_at: string
          id: string
          last_message_at: string
          user_a: string
          user_b: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          last_message_at?: string
          user_a: string
          user_b: string
        }
        Update: {
          created_at?: string
          id?: string
          last_message_at?: string
          user_a?: string
          user_b?: string
        }
        Relationships: [
          {
            foreignKeyName: "direct_conversations_user_a_fkey"
            columns: ["user_a"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "direct_conversations_user_b_fkey"
            columns: ["user_b"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      direct_message_reactions: {
        Row: {
          created_at: string
          id: string
          message_id: string
          reaction: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          message_id: string
          reaction: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          message_id?: string
          reaction?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "direct_message_reactions_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "direct_messages"
            referencedColumns: ["id"]
          },
        ]
      }
      direct_message_stars: {
        Row: {
          conversation_id: string
          created_at: string
          message_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          conversation_id: string
          created_at?: string
          message_id: string
          user_id: string
        }
        Update: {
          conversation_id?: string
          created_at?: string
          message_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "direct_message_stars_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "direct_conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "direct_message_stars_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "direct_messages"
            referencedColumns: ["id"]
          },
        ]
      }
      direct_messages: {
        Row: {
          attachment_duration_seconds: number | null
          attachment_name: string | null
          attachment_path: string | null
          attachment_type: string | null
          body: string
          client_message_id: string | null
          conversation_id: string
          created_at: string
          deleted_at: string | null
          delivered_at: string | null
          edited_at: string | null
          id: string
          message_type: string
          pinned_at: string | null
          read_at: string | null
          reply_to_message_id: string | null
          sender_id: string
        }
        ComputedFields: never
        Insert: {
          attachment_duration_seconds?: number | null
          attachment_name?: string | null
          attachment_path?: string | null
          attachment_type?: string | null
          body: string
          client_message_id?: string | null
          conversation_id: string
          created_at?: string
          deleted_at?: string | null
          delivered_at?: string | null
          edited_at?: string | null
          id?: string
          message_type?: string
          pinned_at?: string | null
          read_at?: string | null
          reply_to_message_id?: string | null
          sender_id: string
        }
        Update: {
          attachment_duration_seconds?: number | null
          attachment_name?: string | null
          attachment_path?: string | null
          attachment_type?: string | null
          body?: string
          client_message_id?: string | null
          conversation_id?: string
          created_at?: string
          deleted_at?: string | null
          delivered_at?: string | null
          edited_at?: string | null
          id?: string
          message_type?: string
          pinned_at?: string | null
          read_at?: string | null
          reply_to_message_id?: string | null
          sender_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "direct_messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "direct_conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "direct_messages_reply_to_message_id_fkey"
            columns: ["reply_to_message_id"]
            isOneToOne: false
            referencedRelation: "direct_messages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "direct_messages_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      donations: {
        Row: {
          amount: number
          created_at: string
          email: string | null
          id: number
          name: string | null
          purpose: string | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          email?: string | null
          id?: number
          name?: string | null
          purpose?: string | null
        }
        Update: {
          amount?: number
          created_at?: string
          email?: string | null
          id?: number
          name?: string | null
          purpose?: string | null
        }
        Relationships: []
      }
      feed_posts: {
        Row: {
          album: string
          artist: string
          audio: string
          cover: string | null
          created_at: string
          genre: string
          id: string
          title: string
        }
        ComputedFields: never
        Insert: {
          album?: string
          artist: string
          audio: string
          cover?: string | null
          created_at?: string
          genre?: string
          id?: string
          title: string
        }
        Update: {
          album?: string
          artist?: string
          audio?: string
          cover?: string | null
          created_at?: string
          genre?: string
          id?: string
          title?: string
        }
        Relationships: []
      }
      page_views: {
        Row: {
          created_at: string
          day: string
          id: number
          page: string
          source: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          day?: string
          id?: never
          page?: string
          source?: string
        }
        Update: {
          created_at?: string
          day?: string
          id?: never
          page?: string
          source?: string
        }
        Relationships: []
      }
      post_comments: {
        Row: {
          author_id: string
          parent_comment_id: string | null
          body: string
          created_at: string
          id: string
          post_id: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          parent_comment_id?: string | null
          body: string
          created_at?: string
          id?: string
          post_id: string
        }
        Update: {
          author_id?: string
          parent_comment_id?: string | null
          body?: string
          created_at?: string
          id?: string
          post_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "post_comments_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "post_comments_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "social_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      post_reactions: {
        Row: {
          created_at: string
          post_id: string
          reaction: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          post_id: string
          reaction: string
          user_id: string
        }
        Update: {
          created_at?: string
          post_id?: string
          reaction?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "post_reactions_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "social_posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "post_reactions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          bio: string
          business_category: string | null
          business_description: string | null
          business_name: string | null
          business_phone: string | null
          business_website: string | null
          created_at: string
          display_name: string
          id: string
          is_business: boolean
          updated_at: string
          username: string | null
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          bio?: string
          business_category?: string | null
          business_description?: string | null
          business_name?: string | null
          business_phone?: string | null
          business_website?: string | null
          created_at?: string
          display_name?: string
          id: string
          is_business?: boolean
          updated_at?: string
          username?: string | null
        }
        Update: {
          avatar_url?: string | null
          bio?: string
          business_category?: string | null
          business_description?: string | null
          business_name?: string | null
          business_phone?: string | null
          business_website?: string | null
          created_at?: string
          display_name?: string
          id?: string
          is_business?: boolean
          updated_at?: string
          username?: string | null
        }
        Relationships: []
      }
      registrations: {
        Row: {
          about: string | null
          address: string | null
          city: string | null
          client_type: string | null
          company: string | null
          consent: boolean
          country: string | null
          created_at: string
          email: string | null
          first_name: string | null
          id: number
          last_name: string | null
          phone: string | null
        }
        ComputedFields: never
        Insert: {
          about?: string | null
          address?: string | null
          city?: string | null
          client_type?: string | null
          company?: string | null
          consent?: boolean
          country?: string | null
          created_at?: string
          email?: string | null
          first_name?: string | null
          id?: number
          last_name?: string | null
          phone?: string | null
        }
        Update: {
          about?: string | null
          address?: string | null
          city?: string | null
          client_type?: string | null
          company?: string | null
          consent?: boolean
          country?: string | null
          created_at?: string
          email?: string | null
          first_name?: string | null
          id?: number
          last_name?: string | null
          phone?: string | null
        }
        Relationships: []
      }
      short_comments: {
        Row: {
          author_id: string
          body: string
          created_at: string
          id: string
          short_id: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          body: string
          created_at?: string
          id?: string
          short_id: string
        }
        Update: {
          author_id?: string
          body?: string
          created_at?: string
          id?: string
          short_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "short_comments_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "short_comments_short_id_fkey"
            columns: ["short_id"]
            isOneToOne: false
            referencedRelation: "shorts"
            referencedColumns: ["id"]
          },
        ]
      }
      short_reactions: {
        Row: {
          created_at: string
          id: string
          reaction: string
          short_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          reaction?: string
          short_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          reaction?: string
          short_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "short_reactions_short_id_fkey"
            columns: ["short_id"]
            isOneToOne: false
            referencedRelation: "shorts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "short_reactions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      short_saves: {
        Row: {
          created_at: string
          id: string
          short_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          short_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          short_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "short_saves_short_id_fkey"
            columns: ["short_id"]
            isOneToOne: false
            referencedRelation: "shorts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "short_saves_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      shorts: {
        Row: {
          caption: string
          created_at: string
          creator_id: string
          duration_seconds: number
          id: string
          mime_type: string
          tags: string[]
          updated_at: string
          video_path: string
          visibility: string
        }
        ComputedFields: never
        Insert: {
          caption?: string
          created_at?: string
          creator_id: string
          duration_seconds: number
          id?: string
          mime_type: string
          tags?: string[]
          updated_at?: string
          video_path: string
          visibility?: string
        }
        Update: {
          caption?: string
          created_at?: string
          creator_id?: string
          duration_seconds?: number
          id?: string
          mime_type?: string
          tags?: string[]
          updated_at?: string
          video_path?: string
          visibility?: string
        }
        Relationships: [
          {
            foreignKeyName: "shorts_creator_id_fkey"
            columns: ["creator_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      snippets: {
        Row: {
          created_at: string
          entry: string
          files: NonNullable<Json>
          id: string
          lang: string
          title: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          entry?: string
          files: NonNullable<Json>
          id: string
          lang?: string
          title?: string
        }
        Update: {
          created_at?: string
          entry?: string
          files?: NonNullable<Json>
          id?: string
          lang?: string
          title?: string
        }
        Relationships: []
      }
      social_posts: {
        Row: {
          author_id: string
          body: string
          created_at: string
          creation_id: string | null
          id: string
          media_path: string | null
          media_type: string | null
          updated_at: string
          visibility: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          body?: string
          created_at?: string
          creation_id?: string | null
          id?: string
          media_path?: string | null
          media_type?: string | null
          updated_at?: string
          visibility?: string
        }
        Update: {
          author_id?: string
          body?: string
          created_at?: string
          creation_id?: string | null
          id?: string
          media_path?: string | null
          media_type?: string | null
          updated_at?: string
          visibility?: string
        }
        Relationships: [
          {
            foreignKeyName: "social_posts_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "social_posts_creation_id_fkey"
            columns: ["creation_id"]
            isOneToOne: true
            referencedRelation: "creations"
            referencedColumns: ["id"]
          },
        ]
      }
      stream_gifts: {
        Row: {
          amount: number
          created_at: string
          creator_id: string
          creator_net: number
          currency: string
          gateway_fee: number
          giver_id: string
          id: string
          live_session_id: string | null
          paid_at: string | null
          payment_status: string
          paystack_reference: string | null
          platform_fee: number
          post_id: string | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          creator_id: string
          creator_net?: number
          currency?: string
          gateway_fee?: number
          giver_id: string
          id?: string
          live_session_id?: string | null
          paid_at?: string | null
          payment_status?: string
          paystack_reference?: string | null
          platform_fee?: number
          post_id?: string | null
        }
        Update: {
          amount?: number
          created_at?: string
          creator_id?: string
          creator_net?: number
          currency?: string
          gateway_fee?: number
          giver_id?: string
          id?: string
          live_session_id?: string | null
          paid_at?: string | null
          payment_status?: string
          paystack_reference?: string | null
          platform_fee?: number
          post_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "stream_gifts_creator_id_fkey"
            columns: ["creator_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stream_gifts_giver_id_fkey"
            columns: ["giver_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stream_gifts_live_session_id_fkey"
            columns: ["live_session_id"]
            isOneToOne: false
            referencedRelation: "strimmer_live_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stream_gifts_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "social_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      strimmer_account_categories: {
        Row: {
          category: string
          created_at: string
          details: NonNullable<Json>
          display_label: string
          id: string
          is_primary: boolean
          reviewed_at: string | null
          status: string
          submitted_at: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          category: string
          created_at?: string
          details?: NonNullable<Json>
          display_label: string
          id?: string
          is_primary?: boolean
          reviewed_at?: string | null
          status?: string
          submitted_at?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          category?: string
          created_at?: string
          details?: NonNullable<Json>
          display_label?: string
          id?: string
          is_primary?: boolean
          reviewed_at?: string | null
          status?: string
          submitted_at?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      strimmer_admin_users: {
        Row: {
          created_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          user_id?: string
        }
        Relationships: []
      }
      strimmer_analytics_events: {
        Row: {
          created_at: string
          event_name: string
          id: number
          metadata: NonNullable<Json>
          page_path: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_name: string
          id?: never
          metadata?: NonNullable<Json>
          page_path?: string | null
          user_id?: string | null
        }
        Update: {
          created_at?: string
          event_name?: string
          id?: never
          metadata?: NonNullable<Json>
          page_path?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      strimmer_card_orders: {
        Row: {
          admin_note: string | null
          card_type: string
          created_at: string
          delivery_address: string
          delivery_city: string
          delivery_name: string
          delivery_phone: string
          delivery_state: string
          estimated_delivery: string | null
          id: string
          issuer_reference: string | null
          status: string
          tracking_number: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          admin_note?: string | null
          card_type: string
          created_at?: string
          delivery_address: string
          delivery_city: string
          delivery_name: string
          delivery_phone: string
          delivery_state: string
          estimated_delivery?: string | null
          id?: string
          issuer_reference?: string | null
          status?: string
          tracking_number?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          admin_note?: string | null
          card_type?: string
          created_at?: string
          delivery_address?: string
          delivery_city?: string
          delivery_name?: string
          delivery_phone?: string
          delivery_state?: string
          estimated_delivery?: string | null
          id?: string
          issuer_reference?: string | null
          status?: string
          tracking_number?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      strimmer_art_agreements: {
        Row: {
          agreement_text: string
          agreement_version: string
          artwork_snapshot: NonNullable<Json>
          artwork_title: string
          auction_id: string
          buyer_id: string
          buyer_signature_path: string | null
          buyer_signed_at: string | null
          copyright_transfer: boolean
          created_at: string
          executed_at: string | null
          id: string
          payment_id: string
          seller_id: string
          seller_signature_path: string | null
          seller_signed_at: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          agreement_text: string
          agreement_version?: string
          artwork_snapshot?: NonNullable<Json>
          artwork_title: string
          auction_id: string
          buyer_id: string
          buyer_signature_path?: string | null
          buyer_signed_at?: string | null
          copyright_transfer?: boolean
          created_at?: string
          executed_at?: string | null
          id?: string
          payment_id: string
          seller_id: string
          seller_signature_path?: string | null
          seller_signed_at?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          agreement_text?: string
          agreement_version?: string
          artwork_snapshot?: NonNullable<Json>
          artwork_title?: string
          auction_id?: string
          buyer_id?: string
          buyer_signature_path?: string | null
          buyer_signed_at?: string | null
          copyright_transfer?: boolean
          created_at?: string
          executed_at?: string | null
          id?: string
          payment_id?: string
          seller_id?: string
          seller_signature_path?: string | null
          seller_signed_at?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "strimmer_art_agreements_auction_id_fkey"
            columns: ["auction_id"]
            isOneToOne: true
            referencedRelation: "strimmer_art_auctions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "strimmer_art_agreements_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: true
            referencedRelation: "strimmer_art_payments"
            referencedColumns: ["id"]
          },
        ]
      }
      strimmer_art_auctions: {
        Row: {
          created_at: string
          creation_id: string
          currency: string
          ends_at: string
          highest_bid_amount: number | null
          highest_bid_id: string | null
          id: string
          payment_deadline: string | null
          payment_reminder_sent_at: string | null
          seller_id: string
          starting_price: number
          starts_at: string
          status: string
          updated_at: string
          winner_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          creation_id: string
          currency?: string
          ends_at?: string
          highest_bid_amount?: number | null
          highest_bid_id?: string | null
          id?: string
          payment_deadline?: string | null
          payment_reminder_sent_at?: string | null
          seller_id: string
          starting_price: number
          starts_at?: string
          status?: string
          updated_at?: string
          winner_id?: string | null
        }
        Update: {
          created_at?: string
          creation_id?: string
          currency?: string
          ends_at?: string
          highest_bid_amount?: number | null
          highest_bid_id?: string | null
          id?: string
          payment_deadline?: string | null
          payment_reminder_sent_at?: string | null
          seller_id?: string
          starting_price?: number
          starts_at?: string
          status?: string
          updated_at?: string
          winner_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "strimmer_art_auctions_creation_id_fkey"
            columns: ["creation_id"]
            isOneToOne: true
            referencedRelation: "creations"
            referencedColumns: ["id"]
          },
        ]
      }
      strimmer_art_bids: {
        Row: {
          amount: number
          auction_id: string
          bidder_id: string
          created_at: string
          id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          auction_id: string
          bidder_id: string
          created_at?: string
          id?: string
        }
        Update: {
          amount?: number
          auction_id?: string
          bidder_id?: string
          created_at?: string
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "strimmer_art_bids_auction_id_fkey"
            columns: ["auction_id"]
            isOneToOne: false
            referencedRelation: "strimmer_art_auctions"
            referencedColumns: ["id"]
          },
        ]
      }
      strimmer_art_disputes: {
        Row: {
          auction_id: string
          buyer_id: string
          created_at: string
          details: string
          id: string
          opened_by: string
          payment_id: string
          reason: string
          resolution_note: string | null
          resolved_at: string | null
          seller_id: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          auction_id: string
          buyer_id: string
          created_at?: string
          details: string
          id?: string
          opened_by: string
          payment_id: string
          reason: string
          resolution_note?: string | null
          resolved_at?: string | null
          seller_id: string
          status?: string
          updated_at?: string
        }
        Update: {
          auction_id?: string
          buyer_id?: string
          created_at?: string
          details?: string
          id?: string
          opened_by?: string
          payment_id?: string
          reason?: string
          resolution_note?: string | null
          resolved_at?: string | null
          seller_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "strimmer_art_disputes_auction_id_fkey"
            columns: ["auction_id"]
            isOneToOne: false
            referencedRelation: "strimmer_art_auctions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "strimmer_art_disputes_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: false
            referencedRelation: "strimmer_art_payments"
            referencedColumns: ["id"]
          },
        ]
      }
      strimmer_art_payments: {
        Row: {
          amount: number
          auction_id: string
          buyer_id: string
          checkout_url: string | null
          created_at: string
          currency: string
          id: string
          paid_at: string | null
          platform_fee: number
          provider: string | null
          provider_reference: string | null
          seller_id: string
          seller_net: number
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          auction_id: string
          buyer_id: string
          checkout_url?: string | null
          created_at?: string
          currency?: string
          id?: string
          paid_at?: string | null
          platform_fee: number
          provider?: string | null
          provider_reference?: string | null
          seller_id: string
          seller_net: number
          status?: string
          updated_at?: string
        }
        Update: {
          amount?: number
          auction_id?: string
          buyer_id?: string
          checkout_url?: string | null
          created_at?: string
          currency?: string
          id?: string
          paid_at?: string | null
          platform_fee?: number
          provider?: string | null
          provider_reference?: string | null
          seller_id?: string
          seller_net?: number
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "strimmer_art_payments_auction_id_fkey"
            columns: ["auction_id"]
            isOneToOne: true
            referencedRelation: "strimmer_art_auctions"
            referencedColumns: ["id"]
          },
        ]
      }
      strimmer_art_payout_profiles: {
        Row: {
          account_last4: string
          account_name: string
          bank_code: string
          bank_name: string
          created_at: string
          currency: string
          provider: string
          recipient_code: string
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          account_last4: string
          account_name: string
          bank_code: string
          bank_name: string
          created_at?: string
          currency?: string
          provider?: string
          recipient_code: string
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          account_last4?: string
          account_name?: string
          bank_code?: string
          bank_name?: string
          created_at?: string
          currency?: string
          provider?: string
          recipient_code?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      strimmer_art_payout_requests: {
        Row: {
          admin_note: string | null
          amount: number
          currency: string
          id: string
          processed_at: string | null
          provider_transfer_code: string | null
          requested_at: string
          seller_id: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          admin_note?: string | null
          amount: number
          currency?: string
          id?: string
          processed_at?: string | null
          provider_transfer_code?: string | null
          requested_at?: string
          seller_id: string
          status?: string
          updated_at?: string
        }
        Update: {
          admin_note?: string | null
          amount?: number
          currency?: string
          id?: string
          processed_at?: string | null
          provider_transfer_code?: string | null
          requested_at?: string
          seller_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      strimmer_auth_alert_limits: {
        Row: {
          created_at: string
          event_type: string
          last_sent_at: string
          throttle_key: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_type: string
          last_sent_at?: string
          throttle_key: string
        }
        Update: {
          created_at?: string
          event_type?: string
          last_sent_at?: string
          throttle_key?: string
        }
        Relationships: []
      }
      strimmer_call_signals: {
        Row: {
          call_id: string
          created_at: string
          id: string
          payload: NonNullable<Json>
          recipient_id: string
          sender_id: string
          signal_type: string
        }
        ComputedFields: never
        Insert: {
          call_id: string
          created_at?: string
          id?: string
          payload?: NonNullable<Json>
          recipient_id: string
          sender_id: string
          signal_type: string
        }
        Update: {
          call_id?: string
          created_at?: string
          id?: string
          payload?: NonNullable<Json>
          recipient_id?: string
          sender_id?: string
          signal_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "strimmer_call_signals_call_id_fkey"
            columns: ["call_id"]
            isOneToOne: false
            referencedRelation: "strimmer_calls"
            referencedColumns: ["id"]
          },
        ]
      }
      strimmer_calls: {
        Row: {
          answered_at: string | null
          call_type: string
          callee_id: string
          caller_id: string
          conversation_id: string
          created_at: string
          duration_seconds: number | null
          ended_at: string | null
          ended_by: string | null
          id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          answered_at?: string | null
          call_type: string
          callee_id: string
          caller_id: string
          conversation_id: string
          created_at?: string
          duration_seconds?: number | null
          ended_at?: string | null
          ended_by?: string | null
          id?: string
          status?: string
        }
        Update: {
          answered_at?: string | null
          call_type?: string
          callee_id?: string
          caller_id?: string
          conversation_id?: string
          created_at?: string
          duration_seconds?: number | null
          ended_at?: string | null
          ended_by?: string | null
          id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "strimmer_calls_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "direct_conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      strimmer_chapter_orders: {
        Row: {
          amount: number
          buyer_id: string
          chapter_id: string
          checkout_url: string | null
          created_at: string
          creation_id: string
          creator_net: number | null
          creator_percent: number | null
          currency: string
          id: string
          paid_at: string | null
          platform_fee: number | null
          platform_percent: number | null
          provider: string
          provider_reference: string | null
          seller_id: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount?: number
          buyer_id: string
          chapter_id: string
          checkout_url?: string | null
          created_at?: string
          creation_id: string
          creator_net?: number | null
          creator_percent?: number | null
          currency?: string
          id?: string
          paid_at?: string | null
          platform_fee?: number | null
          platform_percent?: number | null
          provider?: string
          provider_reference?: string | null
          seller_id: string
          status?: string
          updated_at?: string
        }
        Update: {
          amount?: number
          buyer_id?: string
          chapter_id?: string
          checkout_url?: string | null
          created_at?: string
          creation_id?: string
          creator_net?: number | null
          creator_percent?: number | null
          currency?: string
          id?: string
          paid_at?: string | null
          platform_fee?: number | null
          platform_percent?: number | null
          provider?: string
          provider_reference?: string | null
          seller_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "strimmer_chapter_orders_chapter_id_fkey"
            columns: ["chapter_id"]
            isOneToOne: false
            referencedRelation: "strimmer_creation_chapters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "strimmer_chapter_orders_creation_id_fkey"
            columns: ["creation_id"]
            isOneToOne: false
            referencedRelation: "creations"
            referencedColumns: ["id"]
          },
        ]
      }
      strimmer_community_assets: {
        Row: {
          asset_type: string
          created_at: string
          created_by: string
          description: string
          id: string
          is_published: boolean
          mime_type: string
          storage_path: string
          title: string
        }
        ComputedFields: never
        Insert: {
          asset_type: string
          created_at?: string
          created_by: string
          description?: string
          id?: string
          is_published?: boolean
          mime_type: string
          storage_path: string
          title: string
        }
        Update: {
          asset_type?: string
          created_at?: string
          created_by?: string
          description?: string
          id?: string
          is_published?: boolean
          mime_type?: string
          storage_path?: string
          title?: string
        }
        Relationships: []
      }
      strimmer_creation_chapters: {
        Row: {
          chapter_number: number
          created_at: string
          creation_id: string
          creator_id: string
          file_name: string
          file_path: string
          file_size: number
          id: string
          mime_type: string
          preview_text: string
          price: number
          title: string
        }
        ComputedFields: never
        Insert: {
          chapter_number: number
          created_at?: string
          creation_id: string
          creator_id: string
          file_name: string
          file_path: string
          file_size: number
          id?: string
          mime_type: string
          preview_text?: string
          price?: number
          title: string
        }
        Update: {
          chapter_number?: number
          created_at?: string
          creation_id?: string
          creator_id?: string
          file_name?: string
          file_path?: string
          file_size?: number
          id?: string
          mime_type?: string
          preview_text?: string
          price?: number
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "strimmer_creation_chapters_creation_id_fkey"
            columns: ["creation_id"]
            isOneToOne: false
            referencedRelation: "creations"
            referencedColumns: ["id"]
          },
        ]
      }
      strimmer_creation_events: {
        Row: {
          actor_id: string | null
          created_at: string
          creation_id: string
          event_type: string
          id: number
          session_id: string
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          created_at?: string
          creation_id: string
          event_type: string
          id?: never
          session_id: string
        }
        Update: {
          actor_id?: string | null
          created_at?: string
          creation_id?: string
          event_type?: string
          id?: never
          session_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "strimmer_creation_events_creation_id_fkey"
            columns: ["creation_id"]
            isOneToOne: false
            referencedRelation: "creations"
            referencedColumns: ["id"]
          },
        ]
      }
      strimmer_feedback: {
        Row: {
          category: string
          created_at: string
          id: string
          message: string
          page_path: string | null
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          category: string
          created_at?: string
          id?: string
          message: string
          page_path?: string | null
          status?: string
          user_id: string
        }
        Update: {
          category?: string
          created_at?: string
          id?: string
          message?: string
          page_path?: string | null
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      strimmer_group_members: {
        Row: {
          group_id: string
          joined_at: string
          role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          group_id: string
          joined_at?: string
          role?: string
          user_id: string
        }
        Update: {
          group_id?: string
          joined_at?: string
          role?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "strimmer_group_members_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "strimmer_groups"
            referencedColumns: ["id"]
          },
        ]
      }
      strimmer_group_message_reactions: {
        Row: {
          created_at: string
          id: string
          message_id: string
          reaction: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          message_id: string
          reaction: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          message_id?: string
          reaction?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "strimmer_group_message_reactions_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "strimmer_group_messages"
            referencedColumns: ["id"]
          },
        ]
      }
      strimmer_group_message_reads: {
        Row: {
          delivered_at: string
          group_id: string
          message_id: string
          read_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          delivered_at?: string
          group_id: string
          message_id: string
          read_at?: string | null
          user_id: string
        }
        Update: {
          delivered_at?: string
          group_id?: string
          message_id?: string
          read_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "strimmer_group_message_reads_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "strimmer_groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "strimmer_group_message_reads_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "strimmer_group_messages"
            referencedColumns: ["id"]
          },
        ]
      }
      strimmer_group_message_stars: {
        Row: {
          created_at: string
          group_id: string
          message_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          group_id: string
          message_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          group_id?: string
          message_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "strimmer_group_message_stars_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "strimmer_groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "strimmer_group_message_stars_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "strimmer_group_messages"
            referencedColumns: ["id"]
          },
        ]
      }
      strimmer_group_messages: {
        Row: {
          attachment_duration_seconds: number | null
          attachment_name: string | null
          attachment_path: string | null
          attachment_type: string | null
          body: string
          client_message_id: string | null
          created_at: string
          deleted_at: string | null
          edited_at: string | null
          group_id: string
          id: string
          message_type: string
          pinned_at: string | null
          reply_to_message_id: string | null
          sender_id: string
        }
        ComputedFields: never
        Insert: {
          attachment_duration_seconds?: number | null
          attachment_name?: string | null
          attachment_path?: string | null
          attachment_type?: string | null
          body: string
          client_message_id?: string | null
          created_at?: string
          deleted_at?: string | null
          edited_at?: string | null
          group_id: string
          id?: string
          message_type?: string
          pinned_at?: string | null
          reply_to_message_id?: string | null
          sender_id: string
        }
        Update: {
          attachment_duration_seconds?: number | null
          attachment_name?: string | null
          attachment_path?: string | null
          attachment_type?: string | null
          body?: string
          client_message_id?: string | null
          created_at?: string
          deleted_at?: string | null
          edited_at?: string | null
          group_id?: string
          id?: string
          message_type?: string
          pinned_at?: string | null
          reply_to_message_id?: string | null
          sender_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "strimmer_group_messages_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "strimmer_groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "strimmer_group_messages_reply_to_message_id_fkey"
            columns: ["reply_to_message_id"]
            isOneToOne: false
            referencedRelation: "strimmer_group_messages"
            referencedColumns: ["id"]
          },
        ]
      }
      strimmer_groups: {
        Row: {
          created_at: string
          created_by: string
          description: string
          group_type: string
          id: string
          is_public: boolean
          name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          description?: string
          group_type?: string
          id?: string
          is_public?: boolean
          name: string
        }
        Update: {
          created_at?: string
          created_by?: string
          description?: string
          group_type?: string
          id?: string
          is_public?: boolean
          name?: string
        }
        Relationships: []
      }
      strimmer_live_comments: {
        Row: {
          body: string
          created_at: string
          id: string
          session_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          id?: string
          session_id: string
          user_id: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          session_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "strimmer_live_comments_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "strimmer_live_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      strimmer_live_event_reminders: {
        Row: {
          created_at: string
          id: string
          session_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          session_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          session_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "strimmer_live_event_reminders_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "strimmer_live_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      strimmer_live_sessions: {
        Row: {
          allow_comments: boolean
          allow_gifts: boolean
          audience: string
          category: string
          cover_url: string | null
          ended_at: string | null
          host_id: string
          id: string
          replay_duration_seconds: number | null
          replay_mime_type: string | null
          replay_path: string | null
          replay_post_id: string | null
          replay_size_bytes: number | null
          replay_status: string
          room_name: string
          scheduled_at: string | null
          scheduled_timezone: string
          event_description: string
          save_replay: boolean
          started_at: string
          status: string
          title: string
        }
        ComputedFields: never
        Insert: {
          allow_comments?: boolean
          allow_gifts?: boolean
          audience?: string
          category?: string
          cover_url?: string | null
          ended_at?: string | null
          host_id: string
          id?: string
          replay_duration_seconds?: number | null
          replay_mime_type?: string | null
          replay_path?: string | null
          replay_post_id?: string | null
          replay_size_bytes?: number | null
          replay_status?: string
          room_name: string
          scheduled_at?: string | null
          scheduled_timezone?: string
          event_description?: string
          save_replay?: boolean
          started_at?: string
          status?: string
          title?: string
        }
        Update: {
          allow_comments?: boolean
          allow_gifts?: boolean
          audience?: string
          category?: string
          cover_url?: string | null
          ended_at?: string | null
          host_id?: string
          id?: string
          replay_duration_seconds?: number | null
          replay_mime_type?: string | null
          replay_path?: string | null
          replay_post_id?: string | null
          replay_size_bytes?: number | null
          replay_status?: string
          room_name?: string
          scheduled_at?: string | null
          scheduled_timezone?: string
          event_description?: string
          save_replay?: boolean
          started_at?: string
          status?: string
          title?: string
        }
        Relationships: []
      }
      strimmer_manual_payment_submissions: {
        Row: {
          admin_note: string | null
          amount: number
          buyer_id: string
          created_at: string
          currency: string
          id: string
          receipt_path: string
          reviewed_at: string | null
          reviewed_by: string | null
          sender_name: string
          status: string
          target_id: string
          target_type: string
          transfer_reference: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          admin_note?: string | null
          amount: number
          buyer_id: string
          created_at?: string
          currency?: string
          id?: string
          receipt_path: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          sender_name: string
          status?: string
          target_id: string
          target_type: string
          transfer_reference: string
          updated_at?: string
        }
        Update: {
          admin_note?: string | null
          amount?: number
          buyer_id?: string
          created_at?: string
          currency?: string
          id?: string
          receipt_path?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          sender_name?: string
          status?: string
          target_id?: string
          target_type?: string
          transfer_reference?: string
          updated_at?: string
        }
        Relationships: []
      }
      strimmer_marketplace_orders: {
        Row: {
          amount: number
          buyer_id: string
          checkout_url: string | null
          created_at: string
          creation_id: string
          creator_net: number | null
          creator_percent: number | null
          currency: string
          id: string
          paid_at: string | null
          platform_fee: number | null
          platform_percent: number | null
          provider: string
          provider_reference: string | null
          seller_id: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          buyer_id: string
          checkout_url?: string | null
          created_at?: string
          creation_id: string
          creator_net?: number | null
          creator_percent?: number | null
          currency?: string
          id?: string
          paid_at?: string | null
          platform_fee?: number | null
          platform_percent?: number | null
          provider?: string
          provider_reference?: string | null
          seller_id: string
          status?: string
          updated_at?: string
        }
        Update: {
          amount?: number
          buyer_id?: string
          checkout_url?: string | null
          created_at?: string
          creation_id?: string
          creator_net?: number | null
          creator_percent?: number | null
          currency?: string
          id?: string
          paid_at?: string | null
          platform_fee?: number | null
          platform_percent?: number | null
          provider?: string
          provider_reference?: string | null
          seller_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "strimmer_marketplace_orders_creation_id_fkey"
            columns: ["creation_id"]
            isOneToOne: false
            referencedRelation: "creations"
            referencedColumns: ["id"]
          },
        ]
      }
      strimmer_marketplace_payout_requests: {
        Row: {
          admin_note: string | null
          amount: number
          currency: string
          id: string
          processed_at: string | null
          provider_transfer_code: string | null
          requested_at: string
          seller_id: string
          status: string
          transfer_code: string | null
          transfer_completed_at: string | null
          transfer_initiated_at: string | null
          transfer_reference: string | null
          transfer_status: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          admin_note?: string | null
          amount: number
          currency?: string
          id?: string
          processed_at?: string | null
          provider_transfer_code?: string | null
          requested_at?: string
          seller_id: string
          status?: string
          transfer_code?: string | null
          transfer_completed_at?: string | null
          transfer_initiated_at?: string | null
          transfer_reference?: string | null
          transfer_status?: string | null
          updated_at?: string
        }
        Update: {
          admin_note?: string | null
          amount?: number
          currency?: string
          id?: string
          processed_at?: string | null
          provider_transfer_code?: string | null
          requested_at?: string
          seller_id?: string
          status?: string
          transfer_code?: string | null
          transfer_completed_at?: string | null
          transfer_initiated_at?: string | null
          transfer_reference?: string | null
          transfer_status?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      strimmer_music_playlist_follows: {
        Row: {
          created_at: string
          follower_id: string
          playlist_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          follower_id: string
          playlist_id: string
        }
        Update: {
          created_at?: string
          follower_id?: string
          playlist_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "strimmer_music_playlist_follows_playlist_id_fkey"
            columns: ["playlist_id"]
            isOneToOne: false
            referencedRelation: "strimmer_music_playlists"
            referencedColumns: ["id"]
          },
        ]
      }
      strimmer_music_playlist_tracks: {
        Row: {
          added_at: string
          creation_id: string
          id: string
          playlist_id: string
          position: number
        }
        ComputedFields: never
        Insert: {
          added_at?: string
          creation_id: string
          id?: string
          playlist_id: string
          position?: number
        }
        Update: {
          added_at?: string
          creation_id?: string
          id?: string
          playlist_id?: string
          position?: number
        }
        Relationships: [
          {
            foreignKeyName: "strimmer_music_playlist_tracks_creation_id_fkey"
            columns: ["creation_id"]
            isOneToOne: false
            referencedRelation: "creations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "strimmer_music_playlist_tracks_playlist_id_fkey"
            columns: ["playlist_id"]
            isOneToOne: false
            referencedRelation: "strimmer_music_playlists"
            referencedColumns: ["id"]
          },
        ]
      }
      strimmer_music_playlists: {
        Row: {
          created_at: string
          description: string
          id: string
          is_public: boolean
          name: string
          owner_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string
          id?: string
          is_public?: boolean
          name: string
          owner_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string
          id?: string
          is_public?: boolean
          name?: string
          owner_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      strimmer_native_push_tokens: {
        Row: {
          created_at: string
          id: string
          last_used_at: string | null
          platform: string
          token: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          last_used_at?: string | null
          platform: string
          token: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          last_used_at?: string | null
          platform?: string
          token?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      strimmer_notification_preferences: {
        Row: {
          account_alerts: boolean
          group_messages: boolean
          private_messages: boolean
          social_activity: boolean
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          account_alerts?: boolean
          group_messages?: boolean
          private_messages?: boolean
          social_activity?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          account_alerts?: boolean
          group_messages?: boolean
          private_messages?: boolean
          social_activity?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      strimmer_notifications: {
        Row: {
          actor_id: string | null
          body: string
          created_at: string
          id: string
          is_read: boolean
          kind: string
          recipient_id: string
          target_id: string | null
          target_type: string | null
          title: string
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          body?: string
          created_at?: string
          id?: string
          is_read?: boolean
          kind: string
          recipient_id: string
          target_id?: string | null
          target_type?: string | null
          title: string
        }
        Update: {
          actor_id?: string | null
          body?: string
          created_at?: string
          id?: string
          is_read?: boolean
          kind?: string
          recipient_id?: string
          target_id?: string | null
          target_type?: string | null
          title?: string
        }
        Relationships: []
      }
      strimmer_platform_announcements: {
        Row: {
          body: string
          category: string
          created_at: string
          created_by: string
          expires_at: string | null
          id: string
          published_at: string | null
          status: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          body: string
          category?: string
          created_at?: string
          created_by: string
          expires_at?: string | null
          id?: string
          published_at?: string | null
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          body?: string
          category?: string
          created_at?: string
          created_by?: string
          expires_at?: string | null
          id?: string
          published_at?: string | null
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      strimmer_platform_settings: {
        Row: {
          setting_key: string
          setting_value: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          setting_key: string
          setting_value: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          setting_key?: string
          setting_value?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: []
      }
      strimmer_push_subscriptions: {
        Row: {
          created_at: string
          device_label: string | null
          endpoint: string
          id: string
          last_used_at: string | null
          subscription: NonNullable<Json>
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          device_label?: string | null
          endpoint: string
          id?: string
          last_used_at?: string | null
          subscription: NonNullable<Json>
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          device_label?: string | null
          endpoint?: string
          id?: string
          last_used_at?: string | null
          subscription?: NonNullable<Json>
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      strimmer_referrals: {
        Row: {
          created_at: string
          id: string
          invitee_id: string
          inviter_id: string
          referral_username: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          invitee_id: string
          inviter_id: string
          referral_username: string
        }
        Update: {
          created_at?: string
          id?: string
          invitee_id?: string
          inviter_id?: string
          referral_username?: string
        }
        Relationships: []
      }
      strimmer_status_audience: {
        Row: {
          created_at: string
          member_id: string
          status_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          member_id: string
          status_id: string
        }
        Update: {
          created_at?: string
          member_id?: string
          status_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "strimmer_status_audience_status_id_fkey"
            columns: ["status_id"]
            isOneToOne: false
            referencedRelation: "strimmer_statuses"
            referencedColumns: ["id"]
          },
        ]
      }
      strimmer_status_comments: {
        Row: {
          author_id: string
          body: string
          created_at: string
          id: string
          status_id: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          body: string
          created_at?: string
          id?: string
          status_id: string
        }
        Update: {
          author_id?: string
          body?: string
          created_at?: string
          id?: string
          status_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "strimmer_status_comments_status_id_fkey"
            columns: ["status_id"]
            isOneToOne: false
            referencedRelation: "strimmer_statuses"
            referencedColumns: ["id"]
          },
        ]
      }
      strimmer_status_reactions: {
        Row: {
          created_at: string
          reaction: string
          status_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          reaction: string
          status_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          reaction?: string
          status_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "strimmer_status_reactions_status_id_fkey"
            columns: ["status_id"]
            isOneToOne: false
            referencedRelation: "strimmer_statuses"
            referencedColumns: ["id"]
          },
        ]
      }
      strimmer_status_views: {
        Row: {
          id: string
          status_id: string
          viewed_at: string
          viewer_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          status_id: string
          viewed_at?: string
          viewer_id: string
        }
        Update: {
          id?: string
          status_id?: string
          viewed_at?: string
          viewer_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "strimmer_status_views_status_id_fkey"
            columns: ["status_id"]
            isOneToOne: false
            referencedRelation: "strimmer_statuses"
            referencedColumns: ["id"]
          },
        ]
      }
      strimmer_statuses: {
        Row: {
          audio_asset_id: string | null
          audio_creation_id: string | null
          audio_end_seconds: number | null
          audio_path: string | null
          audio_start_seconds: number | null
          caption: string
          created_at: string
          expires_at: string
          id: string
          media_asset_id: string | null
          media_path: string | null
          media_type: string
          user_id: string
          visibility: string
        }
        ComputedFields: never
        Insert: {
          audio_asset_id?: string | null
          audio_creation_id?: string | null
          audio_end_seconds?: number | null
          audio_path?: string | null
          audio_start_seconds?: number | null
          caption?: string
          created_at?: string
          expires_at?: string
          id?: string
          media_asset_id?: string | null
          media_path?: string | null
          media_type: string
          user_id: string
          visibility?: string
        }
        Update: {
          audio_asset_id?: string | null
          audio_creation_id?: string | null
          audio_end_seconds?: number | null
          audio_path?: string | null
          audio_start_seconds?: number | null
          caption?: string
          created_at?: string
          expires_at?: string
          id?: string
          media_asset_id?: string | null
          media_path?: string | null
          media_type?: string
          user_id?: string
          visibility?: string
        }
        Relationships: [
          {
            foreignKeyName: "strimmer_statuses_audio_asset_id_fkey"
            columns: ["audio_asset_id"]
            isOneToOne: false
            referencedRelation: "strimmer_community_assets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "strimmer_statuses_media_asset_id_fkey"
            columns: ["media_asset_id"]
            isOneToOne: false
            referencedRelation: "strimmer_community_assets"
            referencedColumns: ["id"]
          },
        ]
      }
      strimmer_user_blocks: {
        Row: {
          blocked_id: string
          blocker_id: string
          created_at: string
        }
        ComputedFields: never
        Insert: {
          blocked_id: string
          blocker_id: string
          created_at?: string
        }
        Update: {
          blocked_id?: string
          blocker_id?: string
          created_at?: string
        }
        Relationships: []
      }
      strimmer_user_reports: {
        Row: {
          created_at: string
          details: string
          id: string
          reason: string
          reporter_id: string
          target_user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          details?: string
          id?: string
          reason: string
          reporter_id: string
          target_user_id: string
        }
        Update: {
          created_at?: string
          details?: string
          id?: string
          reason?: string
          reporter_id?: string
          target_user_id?: string
        }
        Relationships: []
      }
      study_course_certificates: {
        Row: {
          attempt_id: string
          certificate_code: string
          course_id: string
          id: string
          issued_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          attempt_id: string
          certificate_code: string
          course_id: string
          id?: string
          issued_at?: string
          user_id: string
        }
        Update: {
          attempt_id?: string
          certificate_code?: string
          course_id?: string
          id?: string
          issued_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "study_course_certificates_attempt_id_fkey"
            columns: ["attempt_id"]
            isOneToOne: false
            referencedRelation: "study_course_quiz_attempts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "study_course_certificates_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "study_courses"
            referencedColumns: ["id"]
          },
        ]
      }
      study_course_enrollments: {
        Row: {
          course_id: string
          enrolled_at: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          course_id: string
          enrolled_at?: string
          id?: string
          user_id: string
        }
        Update: {
          course_id?: string
          enrolled_at?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "study_course_enrollments_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "study_courses"
            referencedColumns: ["id"]
          },
        ]
      }
      study_course_lesson_progress: {
        Row: {
          completed_at: string
          course_id: string
          id: string
          lesson_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string
          course_id: string
          id?: string
          lesson_id: string
          user_id: string
        }
        Update: {
          completed_at?: string
          course_id?: string
          id?: string
          lesson_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "study_course_lesson_progress_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "study_courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "study_course_lesson_progress_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "study_course_lessons"
            referencedColumns: ["id"]
          },
        ]
      }
      study_course_lessons: {
        Row: {
          content: string
          course_id: string
          created_at: string
          id: string
          is_preview: boolean
          lesson_order: number
          summary: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          content?: string
          course_id: string
          created_at?: string
          id?: string
          is_preview?: boolean
          lesson_order?: number
          summary?: string
          title: string
          updated_at?: string
        }
        Update: {
          content?: string
          course_id?: string
          created_at?: string
          id?: string
          is_preview?: boolean
          lesson_order?: number
          summary?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "study_course_lessons_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "study_courses"
            referencedColumns: ["id"]
          },
        ]
      }
      study_course_quiz_answer_keys: {
        Row: {
          correct_option_index: number
          question_id: string
        }
        ComputedFields: never
        Insert: {
          correct_option_index: number
          question_id: string
        }
        Update: {
          correct_option_index?: number
          question_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "study_course_quiz_answer_keys_question_id_fkey"
            columns: ["question_id"]
            isOneToOne: true
            referencedRelation: "study_course_quiz_questions"
            referencedColumns: ["id"]
          },
        ]
      }
      study_course_quiz_attempts: {
        Row: {
          id: string
          passed: boolean
          quiz_id: string
          score_percent: number
          submitted_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          passed: boolean
          quiz_id: string
          score_percent: number
          submitted_at?: string
          user_id: string
        }
        Update: {
          id?: string
          passed?: boolean
          quiz_id?: string
          score_percent?: number
          submitted_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "study_course_quiz_attempts_quiz_id_fkey"
            columns: ["quiz_id"]
            isOneToOne: false
            referencedRelation: "study_course_quizzes"
            referencedColumns: ["id"]
          },
        ]
      }
      study_course_quiz_questions: {
        Row: {
          created_at: string
          id: string
          options: NonNullable<Json>
          prompt: string
          question_order: number
          quiz_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          options: NonNullable<Json>
          prompt: string
          question_order?: number
          quiz_id: string
        }
        Update: {
          created_at?: string
          id?: string
          options?: NonNullable<Json>
          prompt?: string
          question_order?: number
          quiz_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "study_course_quiz_questions_quiz_id_fkey"
            columns: ["quiz_id"]
            isOneToOne: false
            referencedRelation: "study_course_quizzes"
            referencedColumns: ["id"]
          },
        ]
      }
      study_course_quizzes: {
        Row: {
          course_id: string
          created_at: string
          id: string
          is_published: boolean
          pass_percentage: number
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          course_id: string
          created_at?: string
          id?: string
          is_published?: boolean
          pass_percentage?: number
          title?: string
          updated_at?: string
        }
        Update: {
          course_id?: string
          created_at?: string
          id?: string
          is_published?: boolean
          pass_percentage?: number
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "study_course_quizzes_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: true
            referencedRelation: "study_courses"
            referencedColumns: ["id"]
          },
        ]
      }
      study_courses: {
        Row: {
          category: string
          cover_image_url: string | null
          created_at: string
          creator_id: string
          description: string
          estimated_minutes: number
          id: string
          lesson_count: number
          level: string
          published_at: string | null
          status: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category?: string
          cover_image_url?: string | null
          created_at?: string
          creator_id: string
          description?: string
          estimated_minutes?: number
          id?: string
          lesson_count?: number
          level?: string
          published_at?: string | null
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          category?: string
          cover_image_url?: string | null
          created_at?: string
          creator_id?: string
          description?: string
          estimated_minutes?: number
          id?: string
          lesson_count?: number
          level?: string
          published_at?: string | null
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      study_progress: {
        Row: {
          completed_at: string | null
          created_at: string
          creation_id: string
          id: string
          last_opened_at: string | null
          progress_percent: number
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          created_at?: string
          creation_id: string
          id?: string
          last_opened_at?: string | null
          progress_percent?: number
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          creation_id?: string
          id?: string
          last_opened_at?: string | null
          progress_percent?: number
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "study_progress_creation_id_fkey"
            columns: ["creation_id"]
            isOneToOne: false
            referencedRelation: "creations"
            referencedColumns: ["id"]
          },
        ]
      }
      study_topic_comments: {
        Row: {
          author_id: string
          body: string
          created_at: string
          id: string
          topic_id: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          body: string
          created_at?: string
          id?: string
          topic_id: string
        }
        Update: {
          author_id?: string
          body?: string
          created_at?: string
          id?: string
          topic_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "study_topic_comments_topic_id_fkey"
            columns: ["topic_id"]
            isOneToOne: false
            referencedRelation: "study_topics"
            referencedColumns: ["id"]
          },
        ]
      }
      study_topic_note_progress: {
        Row: {
          completed_at: string | null
          duration_seconds: number
          id: string
          last_position_seconds: number
          note_id: string
          progress_percent: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          duration_seconds?: number
          id?: string
          last_position_seconds?: number
          note_id: string
          progress_percent?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          completed_at?: string | null
          duration_seconds?: number
          id?: string
          last_position_seconds?: number
          note_id?: string
          progress_percent?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "study_topic_note_progress_note_id_fkey"
            columns: ["note_id"]
            isOneToOne: false
            referencedRelation: "study_topic_notes"
            referencedColumns: ["id"]
          },
        ]
      }
      study_topic_notes: {
        Row: {
          author_id: string
          content: string
          created_at: string
          id: string
          media_file_name: string | null
          media_path: string | null
          media_type: string | null
          note_order: number
          title: string
          topic_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          content: string
          created_at?: string
          id?: string
          media_file_name?: string | null
          media_path?: string | null
          media_type?: string | null
          note_order?: number
          title: string
          topic_id: string
          updated_at?: string
        }
        Update: {
          author_id?: string
          content?: string
          created_at?: string
          id?: string
          media_file_name?: string | null
          media_path?: string | null
          media_type?: string | null
          note_order?: number
          title?: string
          topic_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "study_topic_notes_topic_id_fkey"
            columns: ["topic_id"]
            isOneToOne: false
            referencedRelation: "study_topics"
            referencedColumns: ["id"]
          },
        ]
      }
      study_topic_reactions: {
        Row: {
          created_at: string
          reaction: string
          topic_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          reaction: string
          topic_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          reaction?: string
          topic_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "study_topic_reactions_topic_id_fkey"
            columns: ["topic_id"]
            isOneToOne: false
            referencedRelation: "study_topics"
            referencedColumns: ["id"]
          },
        ]
      }
      study_topics: {
        Row: {
          category: string
          cover_image_url: string | null
          created_at: string
          creator_id: string
          description: string
          id: string
          status: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category?: string
          cover_image_url?: string | null
          created_at?: string
          creator_id: string
          description?: string
          id?: string
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          category?: string
          cover_image_url?: string | null
          created_at?: string
          creator_id?: string
          description?: string
          id?: string
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      visitors: {
        Row: {
          first_day: string
          last_day: string
          visitor_id: string
        }
        ComputedFields: never
        Insert: {
          first_day?: string
          last_day?: string
          visitor_id: string
        }
        Update: {
          first_day?: string
          last_day?: string
          visitor_id?: string
        }
        Relationships: []
      }
      volunteers: {
        Row: {
          created_at: string
          email: string | null
          focus: string | null
          id: number
          interest: string | null
          name: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email?: string | null
          focus?: string | null
          id?: number
          interest?: string | null
          name?: string | null
        }
        Update: {
          created_at?: string
          email?: string | null
          focus?: string | null
          id?: number
          interest?: string | null
          name?: string | null
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      request_strimmer_card_activation: {
        Args: { p_order_id: string }
        Returns: undefined
      }
      strimmer_admin_dashboard: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      strimmer_admin_live_events: {
        Args: Record<PropertyKey, never>
        Returns: {
          audience: string
          category: string
          host_id: string
          host_name: string
          host_username: string | null
          id: string
          reminder_count: number
          scheduled_at: string | null
          started_at: string
          status: string
          title: string
        }[]
      }
      strimmer_admin_cancel_live_event: {
        Args: { p_note?: string; p_session_id: string }
        Returns: boolean
      }
      strimmer_admin_list_announcements: {
        Args: Record<PropertyKey, never>
        Returns: {
          body: string
          category: string
          created_at: string
          created_by: string
          expires_at: string | null
          id: string
          published_at: string | null
          status: string
          title: string
          updated_at: string
        }[]
        SetofOptions: {
          from: "*"
          to: "strimmer_platform_announcements"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      strimmer_admin_list_marketplace_payouts: {
        Args: Record<PropertyKey, never>
        Returns: {
          account_last4: string
          account_name: string
          admin_note: string
          amount: number
          bank_name: string
          creator_display_name: string
          creator_username: string
          currency: string
          payout_account_status: string
          processed_at: string
          request_id: string
          requested_at: string
          seller_id: string
          status: string
          transfer_reference: string
        }[]
      }
      strimmer_admin_reassign_expired_art_auction: {
        Args: { p_auction_id: string }
        Returns: {
          created_at: string
          creation_id: string
          currency: string
          ends_at: string
          highest_bid_amount: number | null
          highest_bid_id: string | null
          id: string
          payment_deadline: string | null
          payment_reminder_sent_at: string | null
          seller_id: string
          starting_price: number
          starts_at: string
          status: string
          updated_at: string
          winner_id: string | null
        }
        SetofOptions: {
          from: "*"
          to: "strimmer_art_auctions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      strimmer_admin_resolve_art_dispute: {
        Args: {
          p_dispute_id: string
          p_resolution_note: string
          p_status: string
        }
        Returns: {
          auction_id: string
          buyer_id: string
          created_at: string
          details: string
          id: string
          opened_by: string
          payment_id: string
          reason: string
          resolution_note: string | null
          resolved_at: string | null
          seller_id: string
          status: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "strimmer_art_disputes"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      strimmer_admin_review_manual_payment: {
        Args: {
          p_admin_note?: string
          p_decision: string
          p_submission_id: string
        }
        Returns: {
          admin_note: string | null
          amount: number
          buyer_id: string
          created_at: string
          currency: string
          id: string
          receipt_path: string
          reviewed_at: string | null
          reviewed_by: string | null
          sender_name: string
          status: string
          target_id: string
          target_type: string
          transfer_reference: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "strimmer_manual_payment_submissions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      strimmer_admin_update_art_payout: {
        Args: {
          p_admin_note?: string
          p_request_id: string
          p_status: string
          p_transfer_code?: string
        }
        Returns: {
          admin_note: string | null
          amount: number
          currency: string
          id: string
          processed_at: string | null
          provider_transfer_code: string | null
          requested_at: string
          seller_id: string
          status: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "strimmer_art_payout_requests"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      strimmer_admin_update_marketplace_payout: {
        Args: {
          p_admin_note?: string
          p_request_id: string
          p_status: string
          p_transfer_reference?: string
        }
        Returns: {
          admin_note: string | null
          amount: number
          currency: string
          id: string
          processed_at: string | null
          provider_transfer_code: string | null
          requested_at: string
          seller_id: string
          status: string
          transfer_code: string | null
          transfer_completed_at: string | null
          transfer_initiated_at: string | null
          transfer_reference: string | null
          transfer_status: string | null
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "strimmer_marketplace_payout_requests"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      strimmer_can_record_status_view: {
        Args: { p_status_id: string }
        Returns: boolean
      }
      strimmer_create_art_agreement: {
        Args: { p_auction_id: string; p_copyright_transfer: boolean }
        Returns: {
          agreement_text: string
          agreement_version: string
          artwork_snapshot: NonNullable<Json>
          artwork_title: string
          auction_id: string
          buyer_id: string
          buyer_signature_path: string | null
          buyer_signed_at: string | null
          copyright_transfer: boolean
          created_at: string
          executed_at: string | null
          id: string
          payment_id: string
          seller_id: string
          seller_signature_path: string | null
          seller_signed_at: string | null
          status: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "strimmer_art_agreements"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      strimmer_create_art_payment: {
        Args: { p_auction_id: string; p_provider: string }
        Returns: {
          amount: number
          auction_id: string
          buyer_id: string
          checkout_url: string | null
          created_at: string
          currency: string
          id: string
          paid_at: string | null
          platform_fee: number
          provider: string | null
          provider_reference: string | null
          seller_id: string
          seller_net: number
          status: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "strimmer_art_payments"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      strimmer_create_chapter_order: {
        Args: { p_chapter_id: string }
        Returns: {
          amount: number
          buyer_id: string
          chapter_id: string
          checkout_url: string | null
          created_at: string
          creation_id: string
          creator_net: number | null
          creator_percent: number | null
          currency: string
          id: string
          paid_at: string | null
          platform_fee: number | null
          platform_percent: number | null
          provider: string
          provider_reference: string | null
          seller_id: string
          status: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "strimmer_chapter_orders"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      strimmer_create_marketplace_order: {
        Args: { p_creation_id: string }
        Returns: {
          amount: number
          buyer_id: string
          checkout_url: string | null
          created_at: string
          creation_id: string
          creator_net: number | null
          creator_percent: number | null
          currency: string
          id: string
          paid_at: string | null
          platform_fee: number | null
          platform_percent: number | null
          provider: string
          provider_reference: string | null
          seller_id: string
          status: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "strimmer_marketplace_orders"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      strimmer_create_payout_request: {
        Args: {
          p_amount: number
          p_creator_id: string
          p_currency: string
          p_payout_details: Json
        }
        Returns: string
      }
      strimmer_creator_audience_insights: {
        Args: { p_period?: string }
        Returns: Json
      }
      strimmer_creator_creation_analytics: {
        Args: { p_period: string }
        Returns: {
          category: string
          creation_id: string
          downloads: number
          title: string
          views: number
        }[]
      }
      strimmer_get_creator_payout_balances: {
        Args: { p_creator_id: string }
        Returns: Json
      }
      strimmer_is_group_manager: {
        Args: { target_group: string }
        Returns: boolean
      }
      strimmer_is_group_owner: {
        Args: { target_group: string }
        Returns: boolean
      }
      strimmer_is_group_public: {
        Args: { target_group: string }
        Returns: boolean
      }
      strimmer_is_status_owner: {
        Args: { p_status_id: string }
        Returns: boolean
      }
      strimmer_latest_platform_announcement: {
        Args: Record<PropertyKey, never>
        Returns: {
          body: string
          category: string
          created_at: string
          created_by: string
          expires_at: string | null
          id: string
          published_at: string | null
          status: string
          title: string
          updated_at: string
        }[]
        SetofOptions: {
          from: "*"
          to: "strimmer_platform_announcements"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      strimmer_marketplace_earnings_summary: {
        Args: Record<PropertyKey, never>
        Returns: {
          available_balance: number
          creator_earnings: number
          paid_orders: number
          platform_fees: number
          reserved_payouts: number
          total_sales: number
        }[]
      }
      strimmer_open_art_dispute: {
        Args: { p_auction_id: string; p_details: string; p_reason: string }
        Returns: {
          auction_id: string
          buyer_id: string
          created_at: string
          details: string
          id: string
          opened_by: string
          payment_id: string
          reason: string
          resolution_note: string | null
          resolved_at: string | null
          seller_id: string
          status: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "strimmer_art_disputes"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      strimmer_place_art_bid: {
        Args: { p_amount: number; p_auction_id: string }
        Returns: {
          amount: number
          auction_id: string
          bidder_id: string
          created_at: string
          id: string
        }
        SetofOptions: {
          from: "*"
          to: "strimmer_art_bids"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      strimmer_record_creation_event: {
        Args: {
          p_creation_id: string
          p_event_type: string
          p_session_id: string
        }
        Returns: boolean
      }
      strimmer_refresh_art_auction_states: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      strimmer_request_art_payout: {
        Args: { p_amount: number }
        Returns: {
          admin_note: string | null
          amount: number
          currency: string
          id: string
          processed_at: string | null
          provider_transfer_code: string | null
          requested_at: string
          seller_id: string
          status: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "strimmer_art_payout_requests"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      strimmer_request_marketplace_payout: {
        Args: { p_amount: number }
        Returns: {
          admin_note: string | null
          amount: number
          currency: string
          id: string
          processed_at: string | null
          provider_transfer_code: string | null
          requested_at: string
          seller_id: string
          status: string
          transfer_code: string | null
          transfer_completed_at: string | null
          transfer_initiated_at: string | null
          transfer_reference: string | null
          transfer_status: string | null
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "strimmer_marketplace_payout_requests"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      strimmer_sign_art_agreement: {
        Args: { p_agreement_id: string; p_signature_path: string }
        Returns: {
          agreement_text: string
          agreement_version: string
          artwork_snapshot: NonNullable<Json>
          artwork_title: string
          auction_id: string
          buyer_id: string
          buyer_signature_path: string | null
          buyer_signed_at: string | null
          copyright_transfer: boolean
          created_at: string
          executed_at: string | null
          id: string
          payment_id: string
          seller_id: string
          seller_signature_path: string | null
          seller_signed_at: string | null
          status: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "strimmer_art_agreements"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      submit_study_course_quiz: {
        Args: { p_answers: Json; p_quiz_id: string }
        Returns: {
          certificate_code: string
          passed: boolean
          score_percent: number
        }[]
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
