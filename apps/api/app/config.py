from functools import lru_cache
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=("../../.env", ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    # Azure OpenAI
    azure_openai_endpoint: str = ""
    azure_openai_api_key: str = ""
    azure_openai_api_version: str = "2024-10-21"
    azure_openai_deployment_vision: str = "gpt-4o"
    azure_openai_deployment_fast: str = "gpt-4o-mini"
    azure_openai_deployment_whisper: str = "whisper"
    azure_openai_deployment_embed: str = "text-embedding-3-small"

    # Database (defaults to local SQLite if Azure PG not yet configured)
    database_url: str = "sqlite+aiosqlite:///./circaplate_local.db"

    # Redis (optional locally; used for atomic fridge locks in Azure ACA)
    redis_url: str = ""

    # Azure Blob Storage
    azure_storage_connection_string: str = ""
    azure_storage_container_media: str = "rescue-media"
    azure_storage_container_certs: str = "esg-certificates"

    # Bi-directional WhatsApp (Twilio / Meta Cloud API + built-in live simulator)
    whatsapp_provider: str = "simulator"
    twilio_account_sid: str = ""
    twilio_auth_token: str = ""
    twilio_whatsapp_from: str = "whatsapp:+14155238886"
    meta_whatsapp_verify_token: str = "circaplate-verify-2027"
    meta_whatsapp_access_token: str = ""
    meta_whatsapp_phone_number_id: str = ""

    # Azure Maps (Live Dubai road routing & traffic ETAs)
    azure_maps_key: str = ""

    # Plug-and-play Dubai Cold-Chain Courier API (simulator | quiqup | uber_direct)
    courier_provider: str = "simulator"
    quiqup_base_url: str = "https://api-staging.quiqup.com"
    quiqup_api_token: str = ""
    uber_direct_client_id: str = ""
    uber_direct_client_secret: str = ""
    uber_direct_customer_id: str = ""

    # App URLs
    public_app_url: str = "http://localhost:3000"

    @property
    def has_azure_openai(self) -> bool:
        return bool(self.azure_openai_endpoint and self.azure_openai_api_key)

    @property
    def is_postgres(self) -> bool:
        return self.database_url.startswith("postgresql")


@lru_cache
def get_settings() -> Settings:
    return Settings()
