
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            "claude_tasks": {
                  Row: {
                    "created_at": string,"id": string,"key_sealed": string,"last_started_at": string | null,"problem": string,"task_id": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"key_sealed": string,"last_started_at"?: string | null,"problem"?: string,"task_id": string,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"key_sealed"?: string,"last_started_at"?: string | null,"problem"?: string,"task_id"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"guides": {
                  Row: {
                    "area_id": string,"content": NonNullable<Json>,"created_at": string,"id": string,"is_previous": boolean,"saved_at": string,"sources": NonNullable<Json>,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "area_id"?: string,"content": NonNullable<Json>,"created_at"?: string,"id"?: string,"is_previous"?: boolean,"saved_at"?: string,"sources"?: NonNullable<Json>,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "area_id"?: string,"content"?: NonNullable<Json>,"created_at"?: string,"id"?: string,"is_previous"?: boolean,"saved_at"?: string,"sources"?: NonNullable<Json>,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "guides_user_id_area_id_fkey"
      columns: ["user_id","area_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["user_id","id"]
    }
                  ]
                },"jobs": {
                  Row: {
                    "area_id": string,"completed_at": string | null,"created_at": string,"error": string,"id": string,"kind": string,"question": string,"requested_at": string,"started_at": string | null,"status": string,"target_id": string | null,"target_type": string | null,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "area_id"?: string,"completed_at"?: string | null,"created_at"?: string,"error"?: string,"id"?: string,"kind": string,"question"?: string,"requested_at"?: string,"started_at"?: string | null,"status"?: string,"target_id"?: string | null,"target_type"?: string | null,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "area_id"?: string,"completed_at"?: string | null,"created_at"?: string,"error"?: string,"id"?: string,"kind"?: string,"question"?: string,"requested_at"?: string,"started_at"?: string | null,"status"?: string,"target_id"?: string | null,"target_type"?: string | null,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "jobs_user_id_area_id_fkey"
      columns: ["user_id","area_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["user_id","id"]
    }
                  ]
                },"notes": {
                  Row: {
                    "area_id": string,"author": string,"created_at": string,"id": string,"target_id": string | null,"target_type": string,"text": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "area_id"?: string,"author"?: string,"created_at"?: string,"id"?: string,"target_id"?: string | null,"target_type": string,"text": string,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "area_id"?: string,"author"?: string,"created_at"?: string,"id"?: string,"target_id"?: string | null,"target_type"?: string,"text"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "notes_user_id_area_id_fkey"
      columns: ["user_id","area_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["user_id","id"]
    }
                  ]
                },"paper_areas": {
                  Row: {
                    "area_id": string,"created_at": string,"id": string,"paper_id": string,"relevance": Json | null,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "area_id": string,"created_at"?: string,"id"?: string,"paper_id": string,"relevance"?: Json | null,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "area_id"?: string,"created_at"?: string,"id"?: string,"paper_id"?: string,"relevance"?: Json | null,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "paper_areas_user_id_area_id_fkey"
      columns: ["user_id","area_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["user_id","id"]
    },{
      foreignKeyName: "paper_areas_user_id_paper_id_fkey"
      columns: ["user_id","paper_id"]
isOneToOne: false
      referencedRelation: "papers"
      referencedColumns: ["user_id","id"]
    }
                  ]
                },"paper_texts": {
                  Row: {
                    "created_at": string,"expires_at": string,"fetched_at": string | null,"id": string,"page_count": number,"paper_id": string,"part": number,"part_count": number,"source": string,"text": string,"truncated": boolean,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"expires_at"?: string,"fetched_at"?: string | null,"id"?: string,"page_count"?: number,"paper_id": string,"part": number,"part_count": number,"source": string,"text": string,"truncated"?: boolean,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "created_at"?: string,"expires_at"?: string,"fetched_at"?: string | null,"id"?: string,"page_count"?: number,"paper_id"?: string,"part"?: number,"part_count"?: number,"source"?: string,"text"?: string,"truncated"?: boolean,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "paper_texts_user_id_paper_id_fkey"
      columns: ["user_id","paper_id"]
isOneToOne: false
      referencedRelation: "papers"
      referencedColumns: ["user_id","id"]
    }
                  ]
                },"papers": {
                  Row: {
                    "access": string | null,"access_note": string,"authors": NonNullable<Json>,"created_at": string,"doi": string,"full_text_source": string,"full_text_url": string,"id": string,"input": string,"my_status": string,"origin": string,"read_at": string | null,"similar_papers": NonNullable<Json>,"sources": NonNullable<Json>,"status": string,"summary": Json | null,"title": string,"updated_at": string,"url": string,"user_id": string,"venue": string,"why": string,"year": string
                  }
                  ComputedFields: never
                  Insert: {
                    "access"?: string | null,"access_note"?: string,"authors"?: NonNullable<Json>,"created_at"?: string,"doi"?: string,"full_text_source"?: string,"full_text_url"?: string,"id"?: string,"input"?: string,"my_status"?: string,"origin"?: string,"read_at"?: string | null,"similar_papers"?: NonNullable<Json>,"sources"?: NonNullable<Json>,"status"?: string,"summary"?: Json | null,"title": string,"updated_at"?: string,"url"?: string,"user_id"?: string,"venue"?: string,"why"?: string,"year"?: string
                  }
                  Update: {
                    "access"?: string | null,"access_note"?: string,"authors"?: NonNullable<Json>,"created_at"?: string,"doi"?: string,"full_text_source"?: string,"full_text_url"?: string,"id"?: string,"input"?: string,"my_status"?: string,"origin"?: string,"read_at"?: string | null,"similar_papers"?: NonNullable<Json>,"sources"?: NonNullable<Json>,"status"?: string,"summary"?: Json | null,"title"?: string,"updated_at"?: string,"url"?: string,"user_id"?: string,"venue"?: string,"why"?: string,"year"?: string
                  }
                  Relationships: [
                    
                  ]
                },"profiles": {
                  Row: {
                    "archived_at": string | null,"areas": NonNullable<Json>,"created_at": string,"exclude": string,"id": string,"keywords": NonNullable<Json>,"last_scan": string | null,"name": string,"path_done": NonNullable<Json>,"questions": NonNullable<Json>,"scan_days": number,"summary": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"areas"?: NonNullable<Json>,"created_at"?: string,"exclude"?: string,"id"?: string,"keywords"?: NonNullable<Json>,"last_scan"?: string | null,"name"?: string,"path_done"?: NonNullable<Json>,"questions"?: NonNullable<Json>,"scan_days"?: number,"summary"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "archived_at"?: string | null,"areas"?: NonNullable<Json>,"created_at"?: string,"exclude"?: string,"id"?: string,"keywords"?: NonNullable<Json>,"last_scan"?: string | null,"name"?: string,"path_done"?: NonNullable<Json>,"questions"?: NonNullable<Json>,"scan_days"?: number,"summary"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"radar_items": {
                  Row: {
                    "area_id": string,"authors": string,"created_at": string,"date": string,"found_at": string,"id": string,"state": string,"title": string,"updated_at": string,"url": string,"user_id": string,"venue": string,"why": string,"year": string
                  }
                  ComputedFields: never
                  Insert: {
                    "area_id"?: string,"authors"?: string,"created_at"?: string,"date"?: string,"found_at"?: string,"id"?: string,"state"?: string,"title": string,"updated_at"?: string,"url"?: string,"user_id"?: string,"venue"?: string,"why"?: string,"year"?: string
                  }
                  Update: {
                    "area_id"?: string,"authors"?: string,"created_at"?: string,"date"?: string,"found_at"?: string,"id"?: string,"state"?: string,"title"?: string,"updated_at"?: string,"url"?: string,"user_id"?: string,"venue"?: string,"why"?: string,"year"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "radar_items_user_id_area_id_fkey"
      columns: ["user_id","area_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["user_id","id"]
    }
                  ]
                },"request_counts": {
                  Row: {
                    "created_at": string,"requests": number,"updated_at": string,"user_id": string,"window_start": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"requests"?: number,"updated_at"?: string,"user_id": string,"window_start"?: string
                  }
                  Update: {
                    "created_at"?: string,"requests"?: number,"updated_at"?: string,"user_id"?: string,"window_start"?: string
                  }
                  Relationships: [
                    
                  ]
                },"researcher_areas": {
                  Row: {
                    "area_id": string,"created_at": string,"id": string,"relevance": Json | null,"researcher_id": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "area_id": string,"created_at"?: string,"id"?: string,"relevance"?: Json | null,"researcher_id": string,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "area_id"?: string,"created_at"?: string,"id"?: string,"relevance"?: Json | null,"researcher_id"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "researcher_areas_user_id_area_id_fkey"
      columns: ["user_id","area_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["user_id","id"]
    },{
      foreignKeyName: "researcher_areas_user_id_researcher_id_fkey"
      columns: ["user_id","researcher_id"]
isOneToOne: false
      referencedRelation: "researchers"
      referencedColumns: ["user_id","id"]
    }
                  ]
                },"researchers": {
                  Row: {
                    "affiliation": string,"created_at": string,"id": string,"name": string,"note": string,"profile": Json | null,"read_at": string | null,"sources": NonNullable<Json>,"status": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "affiliation"?: string,"created_at"?: string,"id"?: string,"name": string,"note"?: string,"profile"?: Json | null,"read_at"?: string | null,"sources"?: NonNullable<Json>,"status"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "affiliation"?: string,"created_at"?: string,"id"?: string,"name"?: string,"note"?: string,"profile"?: Json | null,"read_at"?: string | null,"sources"?: NonNullable<Json>,"status"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"theories": {
                  Row: {
                    "area_id": string,"content": Json | null,"created_at": string,"id": string,"name": string,"note": string,"role": string,"slug": string,"sort_order": number,"sources": NonNullable<Json>,"status": string,"understanding": string,"updated_at": string,"user_id": string,"written_at": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "area_id"?: string,"content"?: Json | null,"created_at"?: string,"id"?: string,"name": string,"note"?: string,"role"?: string,"slug": string,"sort_order"?: number,"sources"?: NonNullable<Json>,"status"?: string,"understanding"?: string,"updated_at"?: string,"user_id"?: string,"written_at"?: string | null
                  }
                  Update: {
                    "area_id"?: string,"content"?: Json | null,"created_at"?: string,"id"?: string,"name"?: string,"note"?: string,"role"?: string,"slug"?: string,"sort_order"?: number,"sources"?: NonNullable<Json>,"status"?: string,"understanding"?: string,"updated_at"?: string,"user_id"?: string,"written_at"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "theories_user_id_area_id_fkey"
      columns: ["user_id","area_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["user_id","id"]
    }
                  ]
                },"theory_versions": {
                  Row: {
                    "content": NonNullable<Json>,"created_at": string,"id": string,"theory_id": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "content": NonNullable<Json>,"created_at"?: string,"id"?: string,"theory_id": string,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "content"?: NonNullable<Json>,"created_at"?: string,"id"?: string,"theory_id"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "theory_versions_user_id_theory_id_fkey"
      columns: ["user_id","theory_id"]
isOneToOne: false
      referencedRelation: "theories"
      referencedColumns: ["user_id","id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "delete_account":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"delete_area":
{ Args: { "area": string }; Returns: undefined
                           },
"json_fits":
{ Args: { "max_chars": number,"value": Json }; Returns: boolean
                           },
"only_area":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"register_request":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"save_guide":
{ Args: { "area": string,"new_content": Json,"new_sources"?: Json }; Returns: string
                           },
"save_theory":
{ Args: { "new_content": Json,"new_name": string,"new_role": string,"new_sources": Json,"theory": string }; Returns: undefined
                           },
"undo_guide":
{ Args: { "area": string }; Returns: undefined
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
  "public": {
          Enums: {
            
          }
        }
} as const
