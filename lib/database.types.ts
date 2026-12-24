
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "events": {
                  Row: {
                    "created_at": string,"id": number,"product_id": string | null,"source": string,"store_id": string,"type": Database["public"]['Enums']["event_type"],"visitor_id": string
                  }
                  Insert: {
                    "created_at"?: string,"id"?: never,"product_id"?: string | null,"source"?: string,"store_id": string,"type": Database["public"]['Enums']["event_type"],"visitor_id": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: never,"product_id"?: string | null,"source"?: string,"store_id"?: string,"type"?: Database["public"]['Enums']["event_type"],"visitor_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "events_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "events_store_id_fkey"
      columns: ["store_id"]
isOneToOne: false
      referencedRelation: "stores"
      referencedColumns: ["id"]
    }
                  ]
                },"api_keys": {
                  Row: { "created_at": string,"id": string,"key_hash": string,"last_used_at": string | null,"name": string,"prefix": string,"scopes": (string)[],"store_id": string,"window_count": number,"window_start": string }
                  Insert: { "created_at"?: string,"id"?: string,"key_hash": string,"last_used_at"?: string | null,"name": string,"prefix": string,"scopes": (string)[],"store_id": string,"window_count"?: number,"window_start"?: string }
                  Update: { "created_at"?: string,"id"?: string,"key_hash"?: string,"last_used_at"?: string | null,"name"?: string,"prefix"?: string,"scopes"?: (string)[],"store_id"?: string,"window_count"?: number,"window_start"?: string }
                  Relationships: [{ foreignKeyName: "api_keys_store_id_fkey"; columns: ["store_id"]; isOneToOne: false; referencedRelation: "stores"; referencedColumns: ["id"] }]
                },"order_items": {
                  Row: { "id": string,"order_id": string,"position": number,"product_id": string | null,"product_name": string,"quantity": number,"stock_taken": boolean,"unit_price": number,"variant_id": string | null }
                  Insert: { "id"?: string,"order_id": string,"position"?: number,"product_id"?: string | null,"product_name": string,"quantity": number,"stock_taken"?: boolean,"unit_price": number,"variant_id"?: string | null }
                  Update: { "id"?: string,"order_id"?: string,"position"?: number,"product_id"?: string | null,"product_name"?: string,"quantity"?: number,"stock_taken"?: boolean,"unit_price"?: number,"variant_id"?: string | null }
                  Relationships: [{ foreignKeyName: "order_items_order_id_fkey"; columns: ["order_id"]; isOneToOne: false; referencedRelation: "orders"; referencedColumns: ["id"] },{ foreignKeyName: "order_items_product_id_fkey"; columns: ["product_id"]; isOneToOne: false; referencedRelation: "products"; referencedColumns: ["id"] }]
                },"orders": {
                  Row: { "coupon_code": string | null,"discount": number,"delivery_fee": number,"delivery_zone": string | null,"created_at": string,"delivery": string | null,"id": string,"reference": string,"source": string,"status": Database["public"]['Enums']["order_status"],"store_id": string,"total": number,"updated_at": string,"visitor_id": string }
                  Insert: { "coupon_code"?: string | null,"discount"?: number,"delivery_fee"?: number,"delivery_zone"?: string | null,"created_at"?: string,"delivery"?: string | null,"id"?: string,"reference": string,"source"?: string,"status"?: Database["public"]['Enums']["order_status"],"store_id": string,"total": number,"updated_at"?: string,"visitor_id": string }
                  Update: { "coupon_code"?: string | null,"discount"?: number,"delivery_fee"?: number,"delivery_zone"?: string | null,"created_at"?: string,"delivery"?: string | null,"id"?: string,"reference"?: string,"source"?: string,"status"?: Database["public"]['Enums']["order_status"],"store_id"?: string,"total"?: number,"updated_at"?: string,"visitor_id"?: string }
                  Relationships: [{ foreignKeyName: "orders_store_id_fkey"; columns: ["store_id"]; isOneToOne: false; referencedRelation: "stores"; referencedColumns: ["id"] }]
                },"webhook_deliveries": {
                  Row: { "attempts": number,"claimed_at": string | null,"created_at": string,"delivered_at": string | null,"endpoint_id": string,"event_type": string,"id": string,"last_error": string | null,"next_attempt_at": string,"payload": Json,"response_status": number | null,"status": Database["public"]['Enums']["webhook_delivery_status"],"store_id": string }
                  Insert: { "attempts"?: number,"claimed_at"?: string | null,"created_at"?: string,"delivered_at"?: string | null,"endpoint_id": string,"event_type": string,"id"?: string,"last_error"?: string | null,"next_attempt_at"?: string,"payload": Json,"response_status"?: number | null,"status"?: Database["public"]['Enums']["webhook_delivery_status"],"store_id": string }
                  Update: { "attempts"?: number,"claimed_at"?: string | null,"created_at"?: string,"delivered_at"?: string | null,"endpoint_id"?: string,"event_type"?: string,"id"?: string,"last_error"?: string | null,"next_attempt_at"?: string,"payload"?: Json,"response_status"?: number | null,"status"?: Database["public"]['Enums']["webhook_delivery_status"],"store_id"?: string }
                  Relationships: [{ foreignKeyName: "webhook_deliveries_endpoint_id_fkey"; columns: ["endpoint_id"]; isOneToOne: false; referencedRelation: "webhook_endpoints"; referencedColumns: ["id"] },{ foreignKeyName: "webhook_deliveries_store_id_fkey"; columns: ["store_id"]; isOneToOne: false; referencedRelation: "stores"; referencedColumns: ["id"] }]
                },"webhook_endpoints": {
                  Row: { "active": boolean,"created_at": string,"events": (string)[],"failures": number,"id": string,"paused_at": string | null,"store_id": string,"url": string }
                  Insert: { "active"?: boolean,"created_at"?: string,"events": (string)[],"id"?: string,"store_id": string,"url": string }
                  Update: { "active"?: boolean,"created_at"?: string,"events"?: (string)[],"id"?: string,"store_id"?: string,"url"?: string }
                  Relationships: [{ foreignKeyName: "webhook_endpoints_store_id_fkey"; columns: ["store_id"]; isOneToOne: false; referencedRelation: "stores"; referencedColumns: ["id"] }]
                },"coupons": {
                  Row: { "active": boolean,"code": string,"created_at": string,"expires_on": string | null,"id": string,"min_total": number,"percent": number,"store_id": string }
                  Insert: { "active"?: boolean,"code": string,"created_at"?: string,"expires_on"?: string | null,"id"?: string,"min_total"?: number,"percent": number,"store_id": string }
                  Update: { "active"?: boolean,"code"?: string,"created_at"?: string,"expires_on"?: string | null,"id"?: string,"min_total"?: number,"percent"?: number,"store_id"?: string }
                  Relationships: [{ foreignKeyName: "coupons_store_id_fkey"; columns: ["store_id"]; isOneToOne: false; referencedRelation: "stores"; referencedColumns: ["id"] }]
                },"payments": {
                  Row: { "amount": number,"created_at": string,"expires_at": string,"id": string,"link_id": string,"live": boolean,"order_id": string,"paid_at": string | null,"review": string | null,"status": string,"store_id": string,"transaction_id": string | null }
                  Insert: { "amount": number,"created_at"?: string,"expires_at": string,"id"?: string,"link_id": string,"live": boolean,"order_id": string,"paid_at"?: string | null,"review"?: string | null,"status"?: string,"store_id": string,"transaction_id"?: string | null }
                  Update: { "amount"?: number,"created_at"?: string,"expires_at"?: string,"id"?: string,"link_id"?: string,"live"?: boolean,"order_id"?: string,"paid_at"?: string | null,"review"?: string | null,"status"?: string,"store_id"?: string,"transaction_id"?: string | null }
                  Relationships: [{ foreignKeyName: "payments_order_id_fkey"; columns: ["order_id"]; isOneToOne: false; referencedRelation: "orders"; referencedColumns: ["id"] },{ foreignKeyName: "payments_store_id_fkey"; columns: ["store_id"]; isOneToOne: false; referencedRelation: "stores"; referencedColumns: ["id"] }]
                },"product_categories": {
                  Row: {
                    "id": string,"name": string,"sort_order": number,"store_id": string
                  }
                  Insert: {
                    "id"?: string,"name": string,"sort_order"?: number,"store_id": string
                  }
                  Update: {
                    "id"?: string,"name"?: string,"sort_order"?: number,"store_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "product_categories_store_id_fkey"
      columns: ["store_id"]
isOneToOne: false
      referencedRelation: "stores"
      referencedColumns: ["id"]
    }
                  ]
                },"product_images": {
                  Row: {
                    "id": string,"position": number,"product_id": string,"url": string
                  }
                  Insert: {
                    "id"?: string,"position"?: number,"product_id": string,"url": string
                  }
                  Update: {
                    "id"?: string,"position"?: number,"product_id"?: string,"url"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "product_images_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id"]
    }
                  ]
                },"product_variants": {
                  Row: { "color": string,"id": string,"position": number,"price": number | null,"product_id": string,"size": string,"stock": number | null }
                  Insert: { "color"?: string,"id"?: string,"position"?: number,"price"?: number | null,"product_id": string,"size"?: string,"stock"?: number | null }
                  Update: { "color"?: string,"id"?: string,"position"?: number,"price"?: number | null,"product_id"?: string,"size"?: string,"stock"?: number | null }
                  Relationships: [{ foreignKeyName: "product_variants_product_id_fkey"; columns: ["product_id"]; isOneToOne: false; referencedRelation: "products"; referencedColumns: ["id"] }]
                },"products": {
                  Row: {
                    "category_id": string | null,"created_at": string,"description": string | null,"external_id": string | null,"id": string,"is_unique": boolean,"name": string,"price": number,"sale_price": number | null,"sort_order": number,"status": Database["public"]['Enums']["product_status"],"stock": number | null,"store_id": string,"updated_at": string
                  }
                  Insert: {
                    "category_id"?: string | null,"created_at"?: string,"description"?: string | null,"external_id"?: string | null,"id"?: string,"is_unique"?: boolean,"name": string,"price": number,"sale_price"?: number | null,"sort_order"?: number,"status"?: Database["public"]['Enums']["product_status"],"stock"?: number | null,"store_id": string,"updated_at"?: string
                  }
                  Update: {
                    "category_id"?: string | null,"created_at"?: string,"description"?: string | null,"external_id"?: string | null,"id"?: string,"is_unique"?: boolean,"name"?: string,"price"?: number,"sale_price"?: number | null,"sort_order"?: number,"status"?: Database["public"]['Enums']["product_status"],"stock"?: number | null,"store_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "products_category_store_fkey"
      columns: ["category_id", "store_id"]
isOneToOne: false
      referencedRelation: "product_categories"
      referencedColumns: ["id", "store_id"]
    },{
      foreignKeyName: "products_store_id_fkey"
      columns: ["store_id"]
isOneToOne: false
      referencedRelation: "stores"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "created_at": string,"full_name": string | null,"id": string,"role": Database["public"]['Enums']["user_role"]
                  }
                  Insert: {
                    "created_at"?: string,"full_name"?: string | null,"id": string,"role"?: Database["public"]['Enums']["user_role"]
                  }
                  Update: {
                    "created_at"?: string,"full_name"?: string | null,"id"?: string,"role"?: Database["public"]['Enums']["user_role"]
                  }
                  Relationships: [
                    
                  ]
                },"reports": {
                  Row: {
                    "created_at": string,"details": string | null,"id": string,"product_id": string | null,"reason": string,"resolved": boolean,"store_id": string
                  }
                  Insert: {
                    "created_at"?: string,"details"?: string | null,"id"?: string,"product_id"?: string | null,"reason": string,"resolved"?: boolean,"store_id": string
                  }
                  Update: {
                    "created_at"?: string,"details"?: string | null,"id"?: string,"product_id"?: string | null,"reason"?: string,"resolved"?: boolean,"store_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "reports_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reports_store_id_fkey"
      columns: ["store_id"]
isOneToOne: false
      referencedRelation: "stores"
      referencedColumns: ["id"]
    }
                  ]
                },"sales": {
                  Row: {
                    "created_at": string,"id": string,"order_id": string | null,"product_id": string | null,"product_name": string,"quantity": number,"store_id": string,"unit_price": number
                  }
                  Insert: {
                    "created_at"?: string,"id"?: string,"order_id"?: string | null,"product_id"?: string | null,"product_name": string,"quantity": number,"store_id": string,"unit_price": number
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"order_id"?: string | null,"product_id"?: string | null,"product_name"?: string,"quantity"?: number,"store_id"?: string,"unit_price"?: number
                  }
                  Relationships: [{ foreignKeyName: "sales_order_id_fkey"; columns: ["order_id"]; isOneToOne: false; referencedRelation: "orders"; referencedColumns: ["id"] },
                    {
      foreignKeyName: "sales_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "sales_store_id_fkey"
      columns: ["store_id"]
isOneToOne: false
      referencedRelation: "stores"
      referencedColumns: ["id"]
    }
                  ]
                },"store_categories": {
                  Row: {
                    "id": string,"name": string,"slug": string
                  }
                  Insert: {
                    "id"?: string,"name": string,"slug": string
                  }
                  Update: {
                    "id"?: string,"name"?: string,"slug"?: string
                  }
                  Relationships: [
                    
                  ]
                },"stores": {
                  Row: {
                    "has_coupons": boolean | null,"delivery_zones": Json,"notify_orders": boolean,"address": string | null,"banner_url": string | null,"category_id": string | null,"city": string | null,"created_at": string,"description": string | null,"featured": boolean,"font": string,"id": string,"logo_url": string | null,"name": string,"offers_delivery": boolean,"offers_pickup": boolean,"owner_id": string,"payment_methods": (string)[],"schedule": Json | null,"slug": string,"status": Database["public"]['Enums']["store_status"],"updated_at": string,"whatsapp": string
                  }
                  Insert: {
                    "delivery_zones"?: Json,"notify_orders"?: boolean,"address"?: string | null,"banner_url"?: string | null,"category_id"?: string | null,"city"?: string | null,"created_at"?: string,"description"?: string | null,"featured"?: boolean,"font"?: string,"id"?: string,"logo_url"?: string | null,"name": string,"offers_delivery"?: boolean,"offers_pickup"?: boolean,"owner_id": string,"payment_methods"?: (string)[],"schedule"?: Json | null,"slug": string,"status"?: Database["public"]['Enums']["store_status"],"updated_at"?: string,"whatsapp": string
                  }
                  Update: {
                    "delivery_zones"?: Json,"notify_orders"?: boolean,"address"?: string | null,"banner_url"?: string | null,"category_id"?: string | null,"city"?: string | null,"created_at"?: string,"description"?: string | null,"featured"?: boolean,"font"?: string,"id"?: string,"logo_url"?: string | null,"name"?: string,"offers_delivery"?: boolean,"offers_pickup"?: boolean,"owner_id"?: string,"payment_methods"?: (string)[],"schedule"?: Json | null,"slug"?: string,"status"?: Database["public"]['Enums']["store_status"],"updated_at"?: string,"whatsapp"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "stores_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "store_categories"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "stores_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "admin_overview":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"admin_stores":
{ Args: Record<PropertyKey, never>; Returns: {
              "city": string,"created_at": string,"featured": boolean,"id": string,"name": string,"products": number,"slug": string,"status": Database["public"]['Enums']["store_status"],"visits_30d": number
            }[]
                           },
"admin_store_usage":
{ Args: Record<PropertyKey, never>; Returns: {
              "name": string,"owner_email": string | null,"product_photos": number,"slug": string,"storage_bytes": number,"storage_files": number,"store_id": string
            }[]
                           },
"api_list_orders": { Args: { "p_before"?: string,"p_key": string,"p_limit"?: number,"p_status"?: Database["public"]['Enums']["order_status"] }; Returns: Json },
"api_list_products": { Args: { "p_key": string }; Returns: Json },
"api_set_order_status": { Args: { "p_key": string,"p_reference": string,"p_status": Database["public"]['Enums']["order_status"] }; Returns: Json },
"api_update_product": { Args: { "p_key": string,"p_patch": Json,"p_product_id": string }; Returns: Json },
"claim_webhook_deliveries": { Args: { "p_limit"?: number,"p_secret": string }; Returns: { "event_type": string,"id": string,"payload": Json,"secret": string,"url": string }[] },
"create_api_key": { Args: { "p_name": string,"p_scopes": (string)[] }; Returns: string },
"create_order": { Args: { "p_coupon"?: string,"p_delivery"?: string,"p_items": Json,"p_reference": string,"p_source"?: string,"p_store_id": string,"p_visitor_id": string,"p_zone"?: string }; Returns: boolean },
"check_coupon": { Args: { "p_code": string,"p_store_id": string }; Returns: Json },
"set_product_categories": { Args: { "p_items": Json }; Returns: undefined },
"stats_by_source": { Args: { "p_days"?: number,"p_store_id": string }; Returns: { "orders": number,"source": string,"visitors": number }[] },
"my_payment_account": { Args: never; Returns: Json },
"save_payment_account": { Args: { "p_events_secret_enc": string,"p_private_key_enc": string,"p_public_key": string }; Returns: undefined },
"delete_payment_account": { Args: never; Returns: undefined },
"payment_account": { Args: { "p_secret": string,"p_store_id": string }; Returns: { "events_secret_enc": string,"private_key_enc": string,"public_key": string }[] },
"register_payment_link": { Args: { "p_amount": number,"p_expires_at": string,"p_link_id": string,"p_live": boolean,"p_order_id": string }; Returns: undefined },
"confirm_payment": { Args: { "p_amount_cents": number,"p_currency": string,"p_link_id": string,"p_live": boolean,"p_secret": string,"p_status": string,"p_store_id": string,"p_transaction_id": string }; Returns: string },
"start_ai_suggestion": { Args: { "p_budget": number,"p_model": string,"p_reserve": number,"p_secret": string }; Returns: string },
"finish_ai_suggestion": { Args: { "p_cost": number,"p_id": string,"p_input": number,"p_output": number,"p_secret": string,"p_status": string,"p_suggestion": Json }; Returns: undefined },
"report_store": { Args: { "p_store_id": string,"p_product_id": string | null,"p_reason": string,"p_details": string | null }; Returns: undefined },
"delete_my_account": { Args: Record<PropertyKey, never>; Returns: undefined },
"rate_ai_suggestion": { Args: { "p_id": string,"p_product_id": string }; Returns: undefined },
"admin_ai_usage": { Args: never; Returns: Json },
"claim_order_emails": { Args: { "p_limit"?: number,"p_secret": string }; Returns: { "email": string,"id": string,"order_data": Json,"store_name": string }[] },
"finish_order_email": { Args: { "p_error"?: string,"p_id": string,"p_secret": string }; Returns: undefined },
"register_alert": { Args: { "p_key": string,"p_secret": string }; Returns: boolean },
"create_webhook": { Args: { "p_events": (string)[],"p_url": string }; Returns: Json },
"finish_webhook_delivery": { Args: { "p_error"?: string,"p_id": string,"p_ok": boolean,"p_response_status"?: number,"p_secret": string }; Returns: undefined },
"retry_webhook_delivery": { Args: { "p_delivery_id": string }; Returns: undefined },
"set_order_status": { Args: { "p_order_id": string,"p_status": Database["public"]['Enums']["order_status"] }; Returns: undefined },
"test_webhook": { Args: { "p_endpoint_id": string }; Returns: undefined },
"mark_product_sold":
{ Args: { "p_product_id": string,"p_quantity"?: number,"p_variant_id"?: string }; Returns: undefined
                           },
"save_product_variants": { Args: { "p_product_id": string,"p_variants": Json }; Returns: undefined },
"import_products": { Args: { "p_items": Json }; Returns: Json },
"cleanup_old_data": { Args: { "p_secret": string }; Returns: Json },
"stats_by_day":
{ Args: { "p_days"?: number,"p_store_id": string }; Returns: {
              "day": string,"order_clicks": number,"visitors": number
            }[]
                           },
"stats_sales_by_month":
{ Args: { "p_months"?: number,"p_store_id": string }; Returns: {
              "month": string,"revenue": number,"units": number
            }[]
                           },
"stats_top_products":
{ Args: { "p_days"?: number,"p_store_id": string }; Returns: {
              "in_orders": number,"name": string,"product_id": string,"views": number
            }[]
                           },
"store_summary":
{ Args: { "p_store_id": string }; Returns: Json
                           },
"track_event":
{ Args: { "p_product_id"?: string,"p_source"?: string,"p_store_id": string,"p_type": Database["public"]['Enums']["event_type"],"p_visitor_id": string }; Returns: undefined
                           }
          }
          Enums: {
            "event_type": "visita_tienda"|"visita_producto"|"clic_pedir"|"producto_en_pedido","order_status": "nuevo"|"confirmado"|"pagado"|"enviado"|"entregado"|"cancelado","webhook_delivery_status": "pendiente"|"enviando"|"entregado"|"fallido","product_status": "disponible"|"agotado"|"vendido","store_status": "pendiente"|"activa"|"suspendida","user_role": "vendedor"|"admin"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            "event_type": ["visita_tienda", "visita_producto", "clic_pedir", "producto_en_pedido"],"order_status": ["nuevo", "confirmado", "pagado", "enviado", "entregado", "cancelado"],"webhook_delivery_status": ["pendiente", "enviando", "entregado", "fallido"],"product_status": ["disponible", "agotado", "vendido"],"store_status": ["pendiente", "activa", "suspendida"],"user_role": ["vendedor", "admin"]
          }
        }
} as const
