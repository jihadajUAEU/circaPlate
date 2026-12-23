export interface EvaluatedTray {
  id: string;
  name: string;
  category: string;
  weight_kg: number;
  temp_c: number;
  hours_held: number;
  packaging: string;
  is_halal: boolean;
  is_vegetarian: boolean;
  allergens: string[];
  label_text?: string | null;
  expired: boolean;
  confidence: number;
  haccp_status: "SAFE" | "UNSAFE" | "BORDERLINE";
  haccp_reason: string;
  haccp_rule_cited: string;
  assigned_tier: 1 | 2 | 3;
}

export interface AllocationLeg {
  id: string;
  tier: 1 | 2 | 3;
  recipient_id: string;
  recipient_name: string;
  recipient_lang: string;
  recipient_lat: number;
  recipient_lng: number;
  distance_km: number;
  allocated_kg: number;
  items: string[];
  courier_provider: string;
  courier_vehicle: string;
  courier_eta_mins: number;
  route_points?: [number, number][];
  route_source?: string;
  external_booking_id?: string;
  status: "DISPATCHED" | "REROUTED" | "PICKED_UP" | "DELIVERED" | "SUPERSEDED";
  pickup_qr_token: string;
  dropoff_qr_token: string;
  pickup_verified: boolean;
  dropoff_verified: boolean;
  estimated_recovery_usd: number;
  orchestration_fee_usd: number;
}

export interface WhatsAppMessage {
  id: string;
  direction: "inbound" | "outbound";
  sender_role: string;
  recipient_name: string;
  phone: string;
  language: string;
  body: string;
  translated_en?: string | null;
  media_url?: string | null;
  timestamp: string;
}

export interface TelemetryEvent {
  id: string;
  agent: string;
  action: string;
  detail: string;
  status: "running" | "done" | "warning" | "healed" | "blocked";
  duration_ms: number;
  tokens_used: number;
  cost_usd: number;
  timestamp: string;
}

export interface ESGCertificateSummary {
  certificate_id: string;
  batch_id: string;
  issued_at: string;
  meals_saved: number;
  safe_food_kg: number;
  compost_diverted_kg: number;
  total_diverted_kg: number;
  landfill_diverted_pct: number;
  co2e_avoided_kg: number;
  value_recovered_usd: number;
  sha256_signature: string;
  pdf_url: string;
  json_url: string;
}

export interface RescueBatchState {
  batch_id: string;
  source_channel: "web" | "whatsapp" | "pos";
  donor_site_name: string;
  donor_lat: number;
  donor_lng: number;
  status: "INTAKE" | "AWAITING_HITL" | "DISPATCHED" | "HEALING" | "COMPLETED";
  created_at: string;
  detected_language: string;
  original_transcript: string;
  english_summary: string;
  photo_preview_url?: string | null;
  total_kg: number;
  safe_kg: number;
  unsafe_kg: number;
  total_latency_ms: number;
  total_ai_cost_usd: number;
  meals_saved: number;
  co2e_avoided_kg: number;
  value_recovered_usd: number;
  landfill_diverted_pct: number;
  self_healed_count: number;
  trays: EvaluatedTray[];
  allocations: AllocationLeg[];
  whatsapp_messages: WhatsAppMessage[];
  telemetry: TelemetryEvent[];
  esg_certificate?: ESGCertificateSummary | null;
  hitl_reason?: string | null;
}

export interface RecipientNode {
  id: string;
  name: string;
  short_label: string;
  tier: 1 | 2 | 3;
  area: string;
  lat: number;
  lng: number;
  preferred_lang: string;
  max_fridge_kg: number;
  available_fridge_kg: number;
  reliability_score: number;
}
