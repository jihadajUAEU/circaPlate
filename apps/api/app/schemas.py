from __future__ import annotations

from datetime import datetime
from typing import Literal, Optional
from pydantic import BaseModel, Field


FoodCategory = Literal[
    "prepared_meals",
    "protein_meat",
    "dairy",
    "bakery",
    "produce",
    "seafood",
    "beverages",
]

HACCPStatus = Literal["SAFE", "UNSAFE", "BORDERLINE"]
TierType = Literal[1, 2, 3]


class ExtractedFoodTray(BaseModel):
    name: str = Field(..., description="Dish or food item name, e.g. 'Chicken Biryani Tray'")
    category: FoodCategory = "prepared_meals"
    weight_kg: float = Field(..., gt=0, description="Estimated edible/total weight in kg")
    temp_c: float = Field(..., description="Observed or stated holding temperature in Celsius")
    hours_held: float = Field(..., ge=0, description="Hours since cooking or removal from cold chain")
    packaging: str = Field(default="covered_gastronorm", description="sealed | covered_gastronorm | open_buffet")
    is_halal: bool = True
    is_vegetarian: bool = False
    allergens: list[str] = Field(default_factory=list, description="Subset of top-14 allergens")
    label_text: Optional[str] = Field(default=None, description="OCR text read from any visible label")
    expired: bool = False
    confidence: float = Field(default=0.97, ge=0.0, le=1.0)


class IntakeManifest(BaseModel):
    detected_language: str = "en"
    original_transcript: str = ""
    english_summary: str = ""
    donor_site_name: str = "Jumeirah Creekside Hotel — Main Banquet Kitchen"
    trays: list[ExtractedFoodTray]


class EvaluatedTray(ExtractedFoodTray):
    id: str
    haccp_status: HACCPStatus
    haccp_reason: str
    haccp_rule_cited: str
    assigned_tier: TierType


class AllocationLeg(BaseModel):
    id: str
    tier: TierType
    recipient_id: str
    recipient_name: str
    recipient_lang: str
    recipient_lat: float
    recipient_lng: float
    distance_km: float
    allocated_kg: float
    items: list[str]
    courier_provider: str
    courier_vehicle: str
    courier_eta_mins: int
    route_points: list[list[float]] = Field(default_factory=list)
    route_source: str = "azure_maps"
    external_booking_id: str = ""
    status: Literal["DISPATCHED", "REROUTED", "PICKED_UP", "DELIVERED", "SUPERSEDED"] = "DISPATCHED"
    pickup_qr_token: str
    dropoff_qr_token: str
    pickup_verified: bool = False
    dropoff_verified: bool = False
    estimated_recovery_usd: float = 0.0
    orchestration_fee_usd: float = 0.0


class WhatsAppMessage(BaseModel):
    id: str
    direction: Literal["inbound", "outbound"]
    sender_role: str
    recipient_name: str
    phone: str
    language: str
    body: str
    translated_en: Optional[str] = None
    media_url: Optional[str] = None
    timestamp: str


class TelemetryEvent(BaseModel):
    id: str
    agent: str
    action: str
    detail: str
    status: Literal["running", "done", "warning", "healed", "blocked"] = "done"
    duration_ms: int
    tokens_used: int = 0
    cost_usd: float = 0.0
    timestamp: str


class ESGCertificateSummary(BaseModel):
    certificate_id: str
    batch_id: str
    issued_at: str
    meals_saved: int
    safe_food_kg: float
    compost_diverted_kg: float
    total_diverted_kg: float
    landfill_diverted_pct: float
    co2e_avoided_kg: float
    value_recovered_usd: float
    sha256_signature: str
    pdf_url: str
    json_url: str


class RescueBatchState(BaseModel):
    batch_id: str
    source_channel: Literal["web", "whatsapp", "pos"] = "web"
    donor_site_name: str
    donor_lat: float = 25.2425
    donor_lng: float = 55.3412
    status: Literal[
        "INTAKE",
        "AWAITING_HITL",
        "DISPATCHED",
        "HEALING",
        "COMPLETED",
    ] = "INTAKE"
    created_at: str
    detected_language: str = "en"
    original_transcript: str = ""
    english_summary: str = ""
    photo_preview_url: Optional[str] = None
    total_kg: float = 0.0
    safe_kg: float = 0.0
    unsafe_kg: float = 0.0
    total_latency_ms: int = 0
    total_ai_cost_usd: float = 0.0
    meals_saved: int = 0
    co2e_avoided_kg: float = 0.0
    value_recovered_usd: float = 0.0
    landfill_diverted_pct: float = 100.0
    self_healed_count: int = 0
    trays: list[EvaluatedTray] = Field(default_factory=list)
    allocations: list[AllocationLeg] = Field(default_factory=list)
    whatsapp_messages: list[WhatsAppMessage] = Field(default_factory=list)
    telemetry: list[TelemetryEvent] = Field(default_factory=list)
    esg_certificate: Optional[ESGCertificateSummary] = None
    hitl_reason: Optional[str] = None
