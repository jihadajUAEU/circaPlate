import httpx
from app.config import get_settings


async def dispatch_offer(phone, details):
    settings = get_settings()
    if settings.whatsapp_provider not in ("meta", "twilio"):
        return "failed"
    reference = details.split(" • ")[0]
    body = f"{details}\nReply ACCEPT {reference}, DECLINE {reference} or FULL {reference}"
    try:
        async with httpx.AsyncClient(timeout=8) as client:
            if settings.whatsapp_provider == "twilio" and settings.twilio_account_sid and settings.twilio_auth_token:
                sid = settings.twilio_account_sid
                r = await client.post(f"https://api.twilio.com/2010-04-01/Accounts/{sid}/Messages.json",
                                      auth=(sid, settings.twilio_auth_token),
                                      data={"From": settings.twilio_whatsapp_from,
                                            "To": f"whatsapp:{phone}", "Body": body})
            elif settings.whatsapp_provider == "meta" and settings.meta_whatsapp_access_token and settings.meta_whatsapp_phone_number_id:
                r = await client.post(f"https://graph.facebook.com/v21.0/{settings.meta_whatsapp_phone_number_id}/messages",
                                      headers={"Authorization": f"Bearer {settings.meta_whatsapp_access_token}"},
                                      json={"messaging_product":"whatsapp", "to":phone.lstrip("+"),
                                            "type":"text", "text":{"body":body}})
            else:
                return "failed"
            return "submitted" if r.is_success else "failed"
    except httpx.RequestError:
        return "unknown"
