#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")" && pwd)"
EXAMPLE="$ROOT/backend/.env.example"
TARGET="$ROOT/backend/.env"

read -r -p "Chon LLM provider (gemini/openai, bo trong de dung fallback rubric): " PROVIDER
PROVIDER="$(printf '%s' "$PROVIDER" | tr '[:upper:]' '[:lower:]' | xargs)"
if [ -n "$PROVIDER" ] && [ "$PROVIDER" != "gemini" ] && [ "$PROVIDER" != "openai" ]; then
  echo "LLM provider khong hop le. Chi chon gemini, openai hoac de trong." >&2
  exit 1
fi

read -r -p "Nhap JUDGE0_URL (bo trong neu chua co): " JUDGE0_URL
read -r -p "Nhap JUDGE0_API_KEY (bo trong neu khong can): " JUDGE0_API_KEY

GEMINI_KEY=""
OPENAI_KEY=""
if [ "$PROVIDER" = "gemini" ]; then
  read -r -s -p "Nhap GEMINI_API_KEY moi (bo trong de dung rubric fallback): " GEMINI_KEY
  printf '\n'
  if [ -z "$GEMINI_KEY" ]; then
    PROVIDER=""
  fi
elif [ "$PROVIDER" = "openai" ]; then
  read -r -s -p "Nhap OPENAI_API_KEY moi (bo trong de dung rubric fallback): " OPENAI_KEY
  printf '\n'
  if [ -z "$OPENAI_KEY" ]; then
    PROVIDER=""
  fi
fi

JWT_SECRET="$(openssl rand -hex 32)"
sed -e 's/^LLM_PROVIDER=.*/LLM_PROVIDER=gemini/' \
    -e "s|^LLM_PROVIDER=.*|LLM_PROVIDER=$PROVIDER|" \
    -e "s|^GEMINI_API_KEY=.*|GEMINI_API_KEY=$GEMINI_KEY|" \
    -e "s|^OPENAI_API_KEY=.*|OPENAI_API_KEY=$OPENAI_KEY|" \
    -e "s|^JUDGE0_URL=.*|JUDGE0_URL=$JUDGE0_URL|" \
    -e "s|^JUDGE0_API_KEY=.*|JUDGE0_API_KEY=$JUDGE0_API_KEY|" \
    -e "s|^JWT_SECRET=.*|JWT_SECRET=$JWT_SECRET|" \
    "$EXAMPLE" > "$TARGET"
chmod 600 "$TARGET"
echo "Da tao backend/.env. File nay da duoc .gitignore bao ve."
echo "Neu provider hoac API key bo trong, he thong se chay rubric fallback minh bach."
