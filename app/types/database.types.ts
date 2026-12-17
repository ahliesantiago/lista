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
    PostgrestVersion: "14.5"
  }
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      appliance_locations: {
        Row: {
          appliance_id: string
          storage_location_id: string
        }
        ComputedFields: never
        Insert: {
          appliance_id: string
          storage_location_id: string
        }
        Update: {
          appliance_id?: string
          storage_location_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "appliance_locations_appliance_id_fkey"
            columns: ["appliance_id"]
            isOneToOne: false
            referencedRelation: "appliances"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "appliance_locations_storage_location_id_fkey"
            columns: ["storage_location_id"]
            isOneToOne: false
            referencedRelation: "storage_locations"
            referencedColumns: ["id"]
          },
        ]
      }
      appliance_rooms: {
        Row: {
          appliance_id: string
          room_id: string
        }
        ComputedFields: never
        Insert: {
          appliance_id: string
          room_id: string
        }
        Update: {
          appliance_id?: string
          room_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "appliance_rooms_appliance_id_fkey"
            columns: ["appliance_id"]
            isOneToOne: false
            referencedRelation: "appliances"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "appliance_rooms_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      appliances: {
        Row: {
          brand: string | null
          created_at: string
          created_by: string | null
          deleted_at: string | null
          id: string
          is_equipment: boolean
          name: string
          needs_maintenance: boolean
          needs_replacement: boolean
          notes: string | null
          quantity: number
          space_id: string
        }
        ComputedFields: never
        Insert: {
          brand?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          id?: string
          is_equipment?: boolean
          name: string
          needs_maintenance?: boolean
          needs_replacement?: boolean
          notes?: string | null
          quantity?: number
          space_id: string
        }
        Update: {
          brand?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          id?: string
          is_equipment?: boolean
          name?: string
          needs_maintenance?: boolean
          needs_replacement?: boolean
          notes?: string | null
          quantity?: number
          space_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "appliances_space_id_fkey"
            columns: ["space_id"]
            isOneToOne: false
            referencedRelation: "spaces"
            referencedColumns: ["id"]
          },
        ]
      }
      categories: {
        Row: {
          created_at: string
          created_by: string | null
          deleted_at: string | null
          id: string
          name: string
          parent_id: string | null
          space_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          id?: string
          name: string
          parent_id?: string | null
          space_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          id?: string
          name?: string
          parent_id?: string | null
          space_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "categories_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "categories_space_id_fkey"
            columns: ["space_id"]
            isOneToOne: false
            referencedRelation: "spaces"
            referencedColumns: ["id"]
          },
        ]
      }
      furniture: {
        Row: {
          brand: string | null
          created_at: string
          created_by: string | null
          deleted_at: string | null
          id: string
          is_equipment: boolean
          name: string
          needs_maintenance: boolean
          needs_replacement: boolean
          notes: string | null
          quantity: number
          space_id: string
        }
        ComputedFields: never
        Insert: {
          brand?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          id?: string
          is_equipment?: boolean
          name: string
          needs_maintenance?: boolean
          needs_replacement?: boolean
          notes?: string | null
          quantity?: number
          space_id: string
        }
        Update: {
          brand?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          id?: string
          is_equipment?: boolean
          name?: string
          needs_maintenance?: boolean
          needs_replacement?: boolean
          notes?: string | null
          quantity?: number
          space_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "furniture_space_id_fkey"
            columns: ["space_id"]
            isOneToOne: false
            referencedRelation: "spaces"
            referencedColumns: ["id"]
          },
        ]
      }
      furniture_locations: {
        Row: {
          furniture_id: string
          storage_location_id: string
        }
        ComputedFields: never
        Insert: {
          furniture_id: string
          storage_location_id: string
        }
        Update: {
          furniture_id?: string
          storage_location_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "furniture_locations_furniture_id_fkey"
            columns: ["furniture_id"]
            isOneToOne: false
            referencedRelation: "furniture"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "furniture_locations_storage_location_id_fkey"
            columns: ["storage_location_id"]
            isOneToOne: false
            referencedRelation: "storage_locations"
            referencedColumns: ["id"]
          },
        ]
      }
      furniture_rooms: {
        Row: {
          furniture_id: string
          room_id: string
        }
        ComputedFields: never
        Insert: {
          furniture_id: string
          room_id: string
        }
        Update: {
          furniture_id?: string
          room_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "furniture_rooms_furniture_id_fkey"
            columns: ["furniture_id"]
            isOneToOne: false
            referencedRelation: "furniture"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "furniture_rooms_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      inventory_item_locations: {
        Row: {
          inventory_item_id: string
          storage_location_id: string
        }
        ComputedFields: never
        Insert: {
          inventory_item_id: string
          storage_location_id: string
        }
        Update: {
          inventory_item_id?: string
          storage_location_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "inventory_item_locations_inventory_item_id_fkey"
            columns: ["inventory_item_id"]
            isOneToOne: false
            referencedRelation: "inventory_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_item_locations_storage_location_id_fkey"
            columns: ["storage_location_id"]
            isOneToOne: false
            referencedRelation: "storage_locations"
            referencedColumns: ["id"]
          },
        ]
      }
      inventory_item_rooms: {
        Row: {
          inventory_item_id: string
          room_id: string
        }
        ComputedFields: never
        Insert: {
          inventory_item_id: string
          room_id: string
        }
        Update: {
          inventory_item_id?: string
          room_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "inventory_item_rooms_inventory_item_id_fkey"
            columns: ["inventory_item_id"]
            isOneToOne: false
            referencedRelation: "inventory_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_item_rooms_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      inventory_items: {
        Row: {
          created_at: string
          created_by: string | null
          deleted_at: string | null
          id: string
          item_id: string
          kind: string
          notes: string | null
          quantity: number | null
          space_id: string
          stock_status: string | null
          unit_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          id?: string
          item_id: string
          kind?: string
          notes?: string | null
          quantity?: number | null
          space_id: string
          stock_status?: string | null
          unit_id?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          id?: string
          item_id?: string
          kind?: string
          notes?: string | null
          quantity?: number | null
          space_id?: string
          stock_status?: string | null
          unit_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "inventory_items_space_id_fkey"
            columns: ["space_id"]
            isOneToOne: false
            referencedRelation: "spaces"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pantry_items_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pantry_items_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "units"
            referencedColumns: ["id"]
          },
        ]
      }
      item_categories: {
        Row: {
          category_id: string
          is_primary: boolean
          is_primary_subcategory: boolean
          item_id: string
        }
        ComputedFields: never
        Insert: {
          category_id: string
          is_primary?: boolean
          is_primary_subcategory?: boolean
          item_id: string
        }
        Update: {
          category_id?: string
          is_primary?: boolean
          is_primary_subcategory?: boolean
          item_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "item_categories_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "item_categories_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "items"
            referencedColumns: ["id"]
          },
        ]
      }
      item_tags: {
        Row: {
          is_primary: boolean
          item_id: string
          tag_id: string
        }
        ComputedFields: never
        Insert: {
          is_primary?: boolean
          item_id: string
          tag_id: string
        }
        Update: {
          is_primary?: boolean
          item_id?: string
          tag_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "item_tags_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "item_tags_tag_id_fkey"
            columns: ["tag_id"]
            isOneToOne: false
            referencedRelation: "tags"
            referencedColumns: ["id"]
          },
        ]
      }
      item_units: {
        Row: {
          item_id: string
          unit_id: string
        }
        ComputedFields: never
        Insert: {
          item_id: string
          unit_id: string
        }
        Update: {
          item_id?: string
          unit_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "item_units_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "item_units_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "units"
            referencedColumns: ["id"]
          },
        ]
      }
      items: {
        Row: {
          created_at: string
          created_by: string | null
          default_unit_id: string | null
          deleted_at: string | null
          id: string
          is_equipment: boolean
          name: string
          notes: string | null
          plural_name: string | null
          price: number | null
          space_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          default_unit_id?: string | null
          deleted_at?: string | null
          id?: string
          is_equipment?: boolean
          name: string
          notes?: string | null
          plural_name?: string | null
          price?: number | null
          space_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          default_unit_id?: string | null
          deleted_at?: string | null
          id?: string
          is_equipment?: boolean
          name?: string
          notes?: string | null
          plural_name?: string | null
          price?: number | null
          space_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "items_default_unit_id_fkey"
            columns: ["default_unit_id"]
            isOneToOne: false
            referencedRelation: "units"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "items_space_id_fkey"
            columns: ["space_id"]
            isOneToOne: false
            referencedRelation: "spaces"
            referencedColumns: ["id"]
          },
        ]
      }
      list_categories: {
        Row: {
          created_at: string
          created_by: string | null
          deleted_at: string | null
          id: string
          name: string
          parent_id: string | null
          space_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          id?: string
          name: string
          parent_id?: string | null
          space_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          id?: string
          name?: string
          parent_id?: string | null
          space_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "list_categories_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "list_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "list_categories_space_id_fkey"
            columns: ["space_id"]
            isOneToOne: false
            referencedRelation: "spaces"
            referencedColumns: ["id"]
          },
        ]
      }
      list_category_links: {
        Row: {
          category_id: string
          list_id: string
        }
        ComputedFields: never
        Insert: {
          category_id: string
          list_id: string
        }
        Update: {
          category_id?: string
          list_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "list_category_links_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "list_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "list_category_links_list_id_fkey"
            columns: ["list_id"]
            isOneToOne: false
            referencedRelation: "lists"
            referencedColumns: ["id"]
          },
        ]
      }
      list_item_sources: {
        Row: {
          created_at: string
          id: string
          list_item_id: string
          quantity: number | null
          recipe_id: string | null
          unit_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          list_item_id: string
          quantity?: number | null
          recipe_id?: string | null
          unit_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          list_item_id?: string
          quantity?: number | null
          recipe_id?: string | null
          unit_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "list_item_sources_list_item_id_fkey"
            columns: ["list_item_id"]
            isOneToOne: false
            referencedRelation: "list_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "list_item_sources_recipe_id_fkey"
            columns: ["recipe_id"]
            isOneToOne: false
            referencedRelation: "recipes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "list_item_sources_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "units"
            referencedColumns: ["id"]
          },
        ]
      }
      list_items: {
        Row: {
          amount: number | null
          created_at: string
          deleted_at: string | null
          id: string
          is_cancelled: boolean
          is_done: boolean
          item_id: string | null
          list_id: string
          name: string
          notes: string | null
          parent_id: string | null
          size: string | null
          sort_order: number
          unit_id: string | null
        }
        ComputedFields: never
        Insert: {
          amount?: number | null
          created_at?: string
          deleted_at?: string | null
          id?: string
          is_cancelled?: boolean
          is_done?: boolean
          item_id?: string | null
          list_id: string
          name: string
          notes?: string | null
          parent_id?: string | null
          size?: string | null
          sort_order?: number
          unit_id?: string | null
        }
        Update: {
          amount?: number | null
          created_at?: string
          deleted_at?: string | null
          id?: string
          is_cancelled?: boolean
          is_done?: boolean
          item_id?: string | null
          list_id?: string
          name?: string
          notes?: string | null
          parent_id?: string | null
          size?: string | null
          sort_order?: number
          unit_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "list_items_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "list_items_list_id_fkey"
            columns: ["list_id"]
            isOneToOne: false
            referencedRelation: "lists"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "list_items_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "list_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "list_items_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "units"
            referencedColumns: ["id"]
          },
        ]
      }
      list_tags: {
        Row: {
          list_id: string
          tag_id: string
        }
        ComputedFields: never
        Insert: {
          list_id: string
          tag_id: string
        }
        Update: {
          list_id?: string
          tag_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "list_tags_list_id_fkey"
            columns: ["list_id"]
            isOneToOne: false
            referencedRelation: "lists"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "list_tags_tag_id_fkey"
            columns: ["tag_id"]
            isOneToOne: false
            referencedRelation: "tags"
            referencedColumns: ["id"]
          },
        ]
      }
      lists: {
        Row: {
          created_at: string
          created_by: string | null
          deleted_at: string | null
          description: string | null
          group_by: string | null
          id: string
          is_pinned: boolean
          list_type: string
          move_done_to_bottom: boolean
          name: string
          notes: string | null
          scheduled_date: string | null
          sort_by: string | null
          sort_order: number
          space_id: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          description?: string | null
          group_by?: string | null
          id?: string
          is_pinned?: boolean
          list_type?: string
          move_done_to_bottom?: boolean
          name: string
          notes?: string | null
          scheduled_date?: string | null
          sort_by?: string | null
          sort_order?: number
          space_id: string
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          description?: string | null
          group_by?: string | null
          id?: string
          is_pinned?: boolean
          list_type?: string
          move_done_to_bottom?: boolean
          name?: string
          notes?: string | null
          scheduled_date?: string | null
          sort_by?: string | null
          sort_order?: number
          space_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "lists_space_id_fkey"
            columns: ["space_id"]
            isOneToOne: false
            referencedRelation: "spaces"
            referencedColumns: ["id"]
          },
        ]
      }
      meal_plans: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          is_cooked: boolean
          meal_slot: string | null
          notes: string | null
          planned_date: string
          recipe_id: string | null
          space_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          is_cooked?: boolean
          meal_slot?: string | null
          notes?: string | null
          planned_date: string
          recipe_id?: string | null
          space_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          is_cooked?: boolean
          meal_slot?: string | null
          notes?: string | null
          planned_date?: string
          recipe_id?: string | null
          space_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "meal_plans_recipe_id_fkey"
            columns: ["recipe_id"]
            isOneToOne: false
            referencedRelation: "recipes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meal_plans_space_id_fkey"
            columns: ["space_id"]
            isOneToOne: false
            referencedRelation: "spaces"
            referencedColumns: ["id"]
          },
        ]
      }
      recipe_categories: {
        Row: {
          created_at: string
          created_by: string | null
          deleted_at: string | null
          id: string
          name: string
          parent_id: string | null
          space_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          id?: string
          name: string
          parent_id?: string | null
          space_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          id?: string
          name?: string
          parent_id?: string | null
          space_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "recipe_categories_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "recipe_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recipe_categories_space_id_fkey"
            columns: ["space_id"]
            isOneToOne: false
            referencedRelation: "spaces"
            referencedColumns: ["id"]
          },
        ]
      }
      recipe_category_links: {
        Row: {
          category_id: string
          recipe_id: string
        }
        ComputedFields: never
        Insert: {
          category_id: string
          recipe_id: string
        }
        Update: {
          category_id?: string
          recipe_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "recipe_category_links_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "recipe_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recipe_category_links_recipe_id_fkey"
            columns: ["recipe_id"]
            isOneToOne: false
            referencedRelation: "recipes"
            referencedColumns: ["id"]
          },
        ]
      }
      recipe_equipment: {
        Row: {
          appliance_id: string | null
          furniture_id: string | null
          id: string
          item_id: string | null
          recipe_id: string
        }
        ComputedFields: never
        Insert: {
          appliance_id?: string | null
          furniture_id?: string | null
          id?: string
          item_id?: string | null
          recipe_id: string
        }
        Update: {
          appliance_id?: string | null
          furniture_id?: string | null
          id?: string
          item_id?: string | null
          recipe_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "recipe_equipment_appliance_id_fkey"
            columns: ["appliance_id"]
            isOneToOne: false
            referencedRelation: "appliances"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recipe_equipment_furniture_id_fkey"
            columns: ["furniture_id"]
            isOneToOne: false
            referencedRelation: "furniture"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recipe_equipment_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recipe_equipment_recipe_id_fkey"
            columns: ["recipe_id"]
            isOneToOne: false
            referencedRelation: "recipes"
            referencedColumns: ["id"]
          },
        ]
      }
      recipe_ingredient_alternatives: {
        Row: {
          item_id: string
          recipe_ingredient_id: string
        }
        ComputedFields: never
        Insert: {
          item_id: string
          recipe_ingredient_id: string
        }
        Update: {
          item_id?: string
          recipe_ingredient_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "recipe_ingredient_alternatives_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recipe_ingredient_alternatives_recipe_ingredient_id_fkey"
            columns: ["recipe_ingredient_id"]
            isOneToOne: false
            referencedRelation: "recipe_ingredients"
            referencedColumns: ["id"]
          },
        ]
      }
      recipe_ingredients: {
        Row: {
          created_at: string
          id: string
          item_id: string | null
          name: string
          note: string | null
          quantity: number | null
          recipe_id: string
          sort_order: number
          unit_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          item_id?: string | null
          name: string
          note?: string | null
          quantity?: number | null
          recipe_id: string
          sort_order?: number
          unit_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          item_id?: string | null
          name?: string
          note?: string | null
          quantity?: number | null
          recipe_id?: string
          sort_order?: number
          unit_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "recipe_ingredients_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recipe_ingredients_recipe_id_fkey"
            columns: ["recipe_id"]
            isOneToOne: false
            referencedRelation: "recipes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recipe_ingredients_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "units"
            referencedColumns: ["id"]
          },
        ]
      }
      recipe_steps: {
        Row: {
          created_at: string
          id: string
          instruction: string
          recipe_id: string
          step_number: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          instruction: string
          recipe_id: string
          step_number: number
        }
        Update: {
          created_at?: string
          id?: string
          instruction?: string
          recipe_id?: string
          step_number?: number
        }
        Relationships: [
          {
            foreignKeyName: "recipe_steps_recipe_id_fkey"
            columns: ["recipe_id"]
            isOneToOne: false
            referencedRelation: "recipes"
            referencedColumns: ["id"]
          },
        ]
      }
      recipe_tag_links: {
        Row: {
          recipe_id: string
          tag_id: string
        }
        ComputedFields: never
        Insert: {
          recipe_id: string
          tag_id: string
        }
        Update: {
          recipe_id?: string
          tag_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "recipe_tag_links_recipe_id_fkey"
            columns: ["recipe_id"]
            isOneToOne: false
            referencedRelation: "recipes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recipe_tag_links_tag_id_fkey"
            columns: ["tag_id"]
            isOneToOne: false
            referencedRelation: "recipe_tags"
            referencedColumns: ["id"]
          },
        ]
      }
      recipe_tags: {
        Row: {
          created_at: string
          created_by: string | null
          deleted_at: string | null
          id: string
          name: string
          space_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          id?: string
          name: string
          space_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          id?: string
          name?: string
          space_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "recipe_tags_space_id_fkey"
            columns: ["space_id"]
            isOneToOne: false
            referencedRelation: "spaces"
            referencedColumns: ["id"]
          },
        ]
      }
      recipes: {
        Row: {
          cook_time_minutes: number | null
          created_at: string
          created_by: string | null
          deleted_at: string | null
          description: string | null
          id: string
          image_url: string | null
          is_favorite: boolean
          is_interested: boolean
          name: string
          prep_time_minutes: number | null
          servings: string | null
          source_url: string | null
          space_id: string
          total_time_minutes: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cook_time_minutes?: number | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          description?: string | null
          id?: string
          image_url?: string | null
          is_favorite?: boolean
          is_interested?: boolean
          name: string
          prep_time_minutes?: number | null
          servings?: string | null
          source_url?: string | null
          space_id: string
          total_time_minutes?: number | null
          updated_at?: string
        }
        Update: {
          cook_time_minutes?: number | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          description?: string | null
          id?: string
          image_url?: string | null
          is_favorite?: boolean
          is_interested?: boolean
          name?: string
          prep_time_minutes?: number | null
          servings?: string | null
          source_url?: string | null
          space_id?: string
          total_time_minutes?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "recipes_space_id_fkey"
            columns: ["space_id"]
            isOneToOne: false
            referencedRelation: "spaces"
            referencedColumns: ["id"]
          },
        ]
      }
      rooms: {
        Row: {
          created_at: string
          created_by: string | null
          deleted_at: string | null
          id: string
          name: string
          notes: string | null
          space_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          id?: string
          name: string
          notes?: string | null
          space_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          id?: string
          name?: string
          notes?: string | null
          space_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "rooms_space_id_fkey"
            columns: ["space_id"]
            isOneToOne: false
            referencedRelation: "spaces"
            referencedColumns: ["id"]
          },
        ]
      }
      space_members: {
        Row: {
          created_at: string
          id: string
          role: string
          space_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role?: string
          space_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: string
          space_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "space_members_space_id_fkey"
            columns: ["space_id"]
            isOneToOne: false
            referencedRelation: "spaces"
            referencedColumns: ["id"]
          },
        ]
      }
      spaces: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          name: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          name?: string
        }
        Relationships: []
      }
      storage_locations: {
        Row: {
          created_at: string
          created_by: string | null
          deleted_at: string | null
          id: string
          name: string
          notes: string | null
          room_id: string | null
          space_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          id?: string
          name: string
          notes?: string | null
          room_id?: string | null
          space_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          id?: string
          name?: string
          notes?: string | null
          room_id?: string | null
          space_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "storage_locations_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "rooms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "storage_locations_space_id_fkey"
            columns: ["space_id"]
            isOneToOne: false
            referencedRelation: "spaces"
            referencedColumns: ["id"]
          },
        ]
      }
      tags: {
        Row: {
          created_at: string
          created_by: string | null
          deleted_at: string | null
          id: string
          name: string
          space_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          id?: string
          name: string
          space_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          id?: string
          name?: string
          space_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tags_space_id_fkey"
            columns: ["space_id"]
            isOneToOne: false
            referencedRelation: "spaces"
            referencedColumns: ["id"]
          },
        ]
      }
      unit_conversions: {
        Row: {
          created_at: string
          factor: number
          from_unit_id: string
          id: string
          space_id: string
          to_unit_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          factor: number
          from_unit_id: string
          id?: string
          space_id: string
          to_unit_id: string
        }
        Update: {
          created_at?: string
          factor?: number
          from_unit_id?: string
          id?: string
          space_id?: string
          to_unit_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "unit_conversions_from_unit_id_fkey"
            columns: ["from_unit_id"]
            isOneToOne: false
            referencedRelation: "units"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "unit_conversions_space_id_fkey"
            columns: ["space_id"]
            isOneToOne: false
            referencedRelation: "spaces"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "unit_conversions_to_unit_id_fkey"
            columns: ["to_unit_id"]
            isOneToOne: false
            referencedRelation: "units"
            referencedColumns: ["id"]
          },
        ]
      }
      units: {
        Row: {
          abbrev_plural: string | null
          abbrev_singular: string | null
          created_at: string
          created_by: string | null
          deleted_at: string | null
          id: string
          name_plural: string
          name_singular: string
          space_id: string
          unit_type: string
        }
        ComputedFields: never
        Insert: {
          abbrev_plural?: string | null
          abbrev_singular?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          id?: string
          name_plural: string
          name_singular: string
          space_id: string
          unit_type?: string
        }
        Update: {
          abbrev_plural?: string | null
          abbrev_singular?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          id?: string
          name_plural?: string
          name_singular?: string
          space_id?: string
          unit_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "units_space_id_fkey"
            columns: ["space_id"]
            isOneToOne: false
            referencedRelation: "spaces"
            referencedColumns: ["id"]
          },
        ]
      }
      users: {
        Row: {
          avatar_url: string | null
          id: string
          lists_group_by: string | null
          lists_sort_by: string | null
          preferred_name: string | null
          primary_color: string | null
          recipes_group_by: string | null
          recipes_sort_by: string | null
          updated_at: string | null
          username: string
          website: string | null
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          id: string
          lists_group_by?: string | null
          lists_sort_by?: string | null
          preferred_name?: string | null
          primary_color?: string | null
          recipes_group_by?: string | null
          recipes_sort_by?: string | null
          updated_at?: string | null
          username: string
          website?: string | null
        }
        Update: {
          avatar_url?: string | null
          id?: string
          lists_group_by?: string | null
          lists_sort_by?: string | null
          preferred_name?: string | null
          primary_color?: string | null
          recipes_group_by?: string | null
          recipes_sort_by?: string | null
          updated_at?: string | null
          username?: string
          website?: string | null
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      my_space_ids: { Args: Record<PropertyKey, never>; Returns: string[] }
      resolve_login_email: { Args: { identifier: string }; Returns: string }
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
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {},
  },
} as const
