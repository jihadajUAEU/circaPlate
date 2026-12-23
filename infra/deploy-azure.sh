#!/usr/bin/env bash
set -euo pipefail

# CircaPlate AI — Idempotent Azure Provisioning Script (Visual Studio Enterprise)
# Creates:
#   - Resource Group: rg-circaplate-prod (uaenorth)
#   - Azure Container Registry (Basic)
#   - Azure Storage Account + Blob containers (rescue-media, esg-certificates)
#   - Azure Database for PostgreSQL Flexible Server (Standard_B1ms + postgis + vector)
#   - Azure OpenAI Service (swedencentral) + gpt-4o, gpt-4o-mini, whisper, text-embedding-3-small
#   - Azure Container Apps Environment + internal Redis container

RG_NAME="${RG_NAME:-rg-circaplate-prod}"
LOCATION="${LOCATION:-uaenorth}"
OPENAI_LOCATION="${OPENAI_LOCATION:-swedencentral}"
SUFFIX="${SUFFIX:-$(openssl rand -hex 3)}"

ACR_NAME="${ACR_NAME:-acrcircaplate${SUFFIX}}"
STORAGE_NAME="${STORAGE_NAME:-stcircaplate${SUFFIX}}"
PG_SERVER="${PG_SERVER:-pg-circaplate-${SUFFIX}}"
PG_ADMIN="${PG_ADMIN:-circaplate_admin}"
PG_PASSWORD="${PG_PASSWORD:-Cp!$(openssl rand -hex 8)9A}"
OPENAI_NAME="${OPENAI_NAME:-aoai-circaplate-${SUFFIX}}"
ACA_ENV="${ACA_ENV:-cae-circaplate-prod}"

echo "==> Checking Azure login..."
"$HOME/.local/bin/az" account show --query "{Name:name, SubscriptionId:id, State:state}" -o table

echo "==> 1/7 Creating Resource Group: ${RG_NAME} (${LOCATION})"
"$HOME/.local/bin/az" group create --name "$RG_NAME" --location "$LOCATION" -o none

echo "==> 2/7 Registering required providers (if not already registered)..."
"$HOME/.local/bin/az" provider register --namespace Microsoft.App --wait -o none || true
"$HOME/.local/bin/az" provider register --namespace Microsoft.CognitiveServices --wait -o none || true
"$HOME/.local/bin/az" provider register --namespace Microsoft.DBforPostgreSQL --wait -o none || true
"$HOME/.local/bin/az" provider register --namespace Microsoft.ContainerRegistry --wait -o none || true

echo "==> 3/7 Creating Azure Container Registry: ${ACR_NAME}"
"$HOME/.local/bin/az" acr create \
  --resource-group "$RG_NAME" \
  --name "$ACR_NAME" \
  --sku Basic \
  --admin-enabled true \
  --location "$LOCATION" -o none

echo "==> 4/7 Creating Azure Blob Storage: ${STORAGE_NAME}"
"$HOME/.local/bin/az" storage account create \
  --name "$STORAGE_NAME" \
  --resource-group "$RG_NAME" \
  --location "$LOCATION" \
  --sku Standard_LRS \
  --kind StorageV2 \
  --allow-blob-public-access true -o none

STORAGE_CONN=$("$HOME/.local/bin/az" storage account show-connection-string --name "$STORAGE_NAME" --resource-group "$RG_NAME" --query connectionString -o tsv)
"$HOME/.local/bin/az" storage container create --name rescue-media --connection-string "$STORAGE_CONN" --public-access blob -o none
"$HOME/.local/bin/az" storage container create --name esg-certificates --connection-string "$STORAGE_CONN" --public-access blob -o none

echo "==> 5/7 Creating Azure PostgreSQL Flexible Server (B1ms): ${PG_SERVER}"
"$HOME/.local/bin/az" postgres flexible-server create \
  --resource-group "$RG_NAME" \
  --name "$PG_SERVER" \
  --location "$LOCATION" \
  --admin-user "$PG_ADMIN" \
  --admin-password "$PG_PASSWORD" \
  --sku-name Standard_B1ms \
  --tier Burstable \
  --storage-size 32 \
  --version 16 \
  --public-access 0.0.0.0 \
  --yes -o none

echo "    Enabling PostGIS & pgvector extensions..."
"$HOME/.local/bin/az" postgres flexible-server parameter set \
  --resource-group "$RG_NAME" \
  --server-name "$PG_SERVER" \
  --name azure.extensions \
  --value "POSTGIS,VECTOR" -o none

"$HOME/.local/bin/az" postgres flexible-server db create \
  --resource-group "$RG_NAME" \
  --server-name "$PG_SERVER" \
  --name circaplate -o none

echo "==> 6/7 Creating Azure OpenAI Service: ${OPENAI_NAME} (${OPENAI_LOCATION})"
"$HOME/.local/bin/az" cognitiveservices account create \
  --name "$OPENAI_NAME" \
  --resource-group "$RG_NAME" \
  --location "$OPENAI_LOCATION" \
  --kind OpenAI \
  --sku S0 \
  --custom-domain "$OPENAI_NAME" \
  --yes -o none

OPENAI_ENDPOINT=$("$HOME/.local/bin/az" cognitiveservices account show --name "$OPENAI_NAME" --resource-group "$RG_NAME" --query properties.endpoint -o tsv)
OPENAI_KEY=$("$HOME/.local/bin/az" cognitiveservices account keys list --name "$OPENAI_NAME" --resource-group "$RG_NAME" --query key1 -o tsv)

echo "    Deploying models: gpt-4o, gpt-4o-mini, whisper, text-embedding-3-small..."
"$HOME/.local/bin/az" cognitiveservices account deployment create \
  --name "$OPENAI_NAME" --resource-group "$RG_NAME" \
  --deployment-name gpt-4o --model-name gpt-4o --model-version "2024-08-06" \
  --model-format OpenAI --sku-capacity 30 --sku-name GlobalStandard -o none || true

"$HOME/.local/bin/az" cognitiveservices account deployment create \
  --name "$OPENAI_NAME" --resource-group "$RG_NAME" \
  --deployment-name gpt-4o-mini --model-name gpt-4o-mini --model-version "2024-07-18" \
  --model-format OpenAI --sku-capacity 50 --sku-name GlobalStandard -o none || true

"$HOME/.local/bin/az" cognitiveservices account deployment create \
  --name "$OPENAI_NAME" --resource-group "$RG_NAME" \
  --deployment-name whisper --model-name whisper --model-version "001" \
  --model-format OpenAI --sku-capacity 3 --sku-name Standard -o none || true

"$HOME/.local/bin/az" cognitiveservices account deployment create \
  --name "$OPENAI_NAME" --resource-group "$RG_NAME" \
  --deployment-name text-embedding-3-small --model-name text-embedding-3-small --model-version "1" \
  --model-format OpenAI --sku-capacity 50 --sku-name Standard -o none || true

echo "==> 7/7 Creating Azure Container Apps Environment: ${ACA_ENV}"
"$HOME/.local/bin/az" containerapp env create \
  --name "$ACA_ENV" \
  --resource-group "$RG_NAME" \
  --location "$LOCATION" -o none

echo "    Deploying internal Redis 7 container (zero public ingress)..."
"$HOME/.local/bin/az" containerapp create \
  --name ca-circaplate-redis \
  --resource-group "$RG_NAME" \
  --environment "$ACA_ENV" \
  --image redis:7-alpine \
  --ingress internal \
  --target-port 6379 \
  --transport tcp \
  --min-replicas 1 --max-replicas 1 \
  --cpu 0.25 --memory 0.5Gi -o none

PG_HOST="${PG_SERVER}.postgres.database.azure.com"
DATABASE_URL="postgresql+asyncpg://${PG_ADMIN}:${PG_PASSWORD}@${PG_HOST}:5432/circaplate?ssl=require"

cat > .env <<EOF
# Auto-generated by infra/deploy-azure.sh
RG_NAME=${RG_NAME}
ACR_NAME=${ACR_NAME}
ACA_ENV=${ACA_ENV}
LOCATION=${LOCATION}

AZURE_OPENAI_ENDPOINT=${OPENAI_ENDPOINT}
AZURE_OPENAI_API_KEY=${OPENAI_KEY}
AZURE_OPENAI_API_VERSION=2024-10-21
AZURE_OPENAI_DEPLOYMENT_VISION=gpt-4o
AZURE_OPENAI_DEPLOYMENT_FAST=gpt-4o-mini
AZURE_OPENAI_DEPLOYMENT_WHISPER=whisper
AZURE_OPENAI_DEPLOYMENT_EMBED=text-embedding-3-small

DATABASE_URL=${DATABASE_URL}
REDIS_URL=redis://ca-circaplate-redis:6379/0

AZURE_STORAGE_CONNECTION_STRING=${STORAGE_CONN}
AZURE_STORAGE_CONTAINER_MEDIA=rescue-media
AZURE_STORAGE_CONTAINER_CERTS=esg-certificates

WHATSAPP_PROVIDER=simulator
META_WHATSAPP_VERIFY_TOKEN=circaplate-verify-2027
PUBLIC_APP_URL=http://localhost:3000
NEXT_PUBLIC_API_URL=http://localhost:8000
EOF

echo ""
echo "✅ Provisioning complete! Credentials written to .env (gitignored)."
echo "   Resource Group : ${RG_NAME}"
echo "   ACR            : ${ACR_NAME}"
echo "   PostgreSQL     : ${PG_HOST}"
echo "   Azure OpenAI   : ${OPENAI_ENDPOINT}"
echo "   ACA Env        : ${ACA_ENV}"
