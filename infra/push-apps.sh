#!/usr/bin/env bash
set -euo pipefail

# Build & Deploy CircaPlate AI (API + Web) to Azure Container Apps using Cloud Builds (no local Docker required!)
set -a
source <(sed 's/^\([A-Z0-9_]*\)=\(.*\)$/\1="\2"/' .env | grep -v '^#' | grep '=')
set +a
TAG="v$(date +%Y%m%d%H%M%S)"

AZ="${AZ:-$HOME/.local/bin/az}"
ACR_LOGIN_SERVER="${ACR_NAME}.azurecr.io"
ACR_USER=$("$AZ" acr credential show -n "$ACR_NAME" --query username -o tsv)
ACR_PASS=$("$AZ" acr credential show -n "$ACR_NAME" --query passwords[0].value -o tsv)

echo "==> 0/4 Ensuring Azure Application Insights (ai-circaplate-prod) exists..."
"$AZ" monitor app-insights component create \
  --app ai-circaplate-prod \
  --location "$LOCATION" \
  --resource-group "$RG_NAME" \
  --application-type web -o none || true

APPINSIGHTS_CONN=$("$AZ" monitor app-insights component show \
  --app ai-circaplate-prod \
  --resource-group "$RG_NAME" \
  --query connectionString -o tsv || echo "")

# Resolve existing web FQDN if already deployed so PDF QR codes point to the live public URL
EXISTING_WEB_FQDN=$("$AZ" containerapp show --name ca-circaplate-web --resource-group "$RG_NAME" --query properties.configuration.ingress.fqdn -o tsv 2>/dev/null || echo "")
LIVE_WEB_URL="${EXISTING_WEB_FQDN:+https://${EXISTING_WEB_FQDN}}"
LIVE_WEB_URL="${LIVE_WEB_URL:-http://localhost:3000}"

echo "==> 1/4 Cloud-building FastAPI backend image in Azure Container Registry..."
"$AZ" acr build --registry "$ACR_NAME" --image circaplate-api:latest ./apps/api

echo "==> 2/4 Deploying ca-circaplate-api to Azure Container Apps (min-replicas=1)..."
"$AZ" containerapp create \
  --name ca-circaplate-api \
  --resource-group "$RG_NAME" \
  --environment "$ACA_ENV" \
  --image "${ACR_LOGIN_SERVER}/circaplate-api:latest" \
  --registry-server "$ACR_LOGIN_SERVER" \
  --registry-username "$ACR_USER" \
  --registry-password "$ACR_PASS" \
  --ingress external \
  --target-port 8000 \
  --min-replicas 1 --max-replicas 3 \
  --cpu 0.5 --memory 1.0Gi \
  --env-vars \
    AZURE_OPENAI_ENDPOINT="$AZURE_OPENAI_ENDPOINT" \
    AZURE_OPENAI_API_KEY="$AZURE_OPENAI_API_KEY" \
    AZURE_OPENAI_API_VERSION="$AZURE_OPENAI_API_VERSION" \
    AZURE_OPENAI_DEPLOYMENT_VISION="$AZURE_OPENAI_DEPLOYMENT_VISION" \
    AZURE_OPENAI_DEPLOYMENT_FAST="$AZURE_OPENAI_DEPLOYMENT_FAST" \
    AZURE_OPENAI_DEPLOYMENT_WHISPER="$AZURE_OPENAI_DEPLOYMENT_WHISPER" \
    AZURE_OPENAI_DEPLOYMENT_EMBED="$AZURE_OPENAI_DEPLOYMENT_EMBED" \
    DATABASE_URL="$DATABASE_URL" \
    REDIS_URL="$REDIS_URL" \
    AZURE_STORAGE_CONNECTION_STRING="$AZURE_STORAGE_CONNECTION_STRING" \
    WHATSAPP_PROVIDER="$WHATSAPP_PROVIDER" \
    PUBLIC_APP_URL="$LIVE_WEB_URL" \
    APPLICATIONINSIGHTS_CONNECTION_STRING="$APPINSIGHTS_CONN" -o none

API_FQDN=$("$AZ" containerapp show --name ca-circaplate-api --resource-group "$RG_NAME" --query properties.configuration.ingress.fqdn -o tsv)
API_URL="https://${API_FQDN}"

echo "==> 3/4 Cloud-building Next.js frontend image (pointing to ${API_URL})..."
"$AZ" acr build --registry "$ACR_NAME" --image circaplate-web:latest --build-arg INTERNAL_API_URL="$API_URL" ./apps/web

echo "==> 4/4 Deploying ca-circaplate-web to Azure Container Apps (min-replicas=1)..."
"$AZ" containerapp create \
  --name ca-circaplate-web \
  --resource-group "$RG_NAME" \
  --environment "$ACA_ENV" \
  --image "${ACR_LOGIN_SERVER}/circaplate-web:latest" \
  --registry-server "$ACR_LOGIN_SERVER" \
  --registry-username "$ACR_USER" \
  --registry-password "$ACR_PASS" \
  --ingress external \
  --target-port 3000 \
  --min-replicas 1 --max-replicas 3 \
  --cpu 0.5 --memory 1.0Gi \
  --env-vars INTERNAL_API_URL="$API_URL" -o none

WEB_FQDN=$("$AZ" containerapp show --name ca-circaplate-web --resource-group "$RG_NAME" --query properties.configuration.ingress.fqdn -o tsv)

echo ""
echo "🚀 CircaPlate AI is LIVE on Azure (100% Architecture Parity)!"
echo "   Live Prototype URL : https://${WEB_FQDN}"
echo "   Backend API URL    : ${API_URL}/api/health"
echo "   WhatsApp Webhook   : ${API_URL}/api/webhooks/whatsapp/inbound"
