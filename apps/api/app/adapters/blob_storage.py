"""
Azure Blob Storage Adapter:
- Uploads EXIF-stripped kitchen photos to `rescue-media`
- Uploads signed Scope 3 ESG PDF certificates to `esg-certificates`
- Gracefully falls back when running locally without Azure Storage credentials.
"""

from __future__ import annotations

import asyncio
from typing import Optional

from app.config import get_settings


def _upload_sync(container: str, blob_name: str, data: bytes, content_type: str) -> Optional[str]:
    settings = get_settings()
    if not settings.azure_storage_connection_string:
        return None
    try:
        from azure.storage.blob import BlobServiceClient, ContentSettings

        service = BlobServiceClient.from_connection_string(settings.azure_storage_connection_string)
        blob = service.get_blob_client(container=container, blob=blob_name)
        blob.upload_blob(
            data,
            overwrite=True,
            content_settings=ContentSettings(content_type=content_type),
        )
        return blob.url
    except Exception as exc:
        print(f"[Azure Blob Storage non-blocking notice] {exc}")
        return None


async def upload_rescue_photo(batch_id: str, jpeg_bytes: bytes) -> Optional[str]:
    settings = get_settings()
    return await asyncio.to_thread(
        _upload_sync,
        settings.azure_storage_container_media,
        f"{batch_id}/kitchen-intake.jpg",
        jpeg_bytes,
        "image/jpeg",
    )


async def upload_esg_pdf(cert_id: str, pdf_bytes: bytes) -> Optional[str]:
    settings = get_settings()
    return await asyncio.to_thread(
        _upload_sync,
        settings.azure_storage_container_certs,
        f"{cert_id}.pdf",
        pdf_bytes,
        "application/pdf",
    )
