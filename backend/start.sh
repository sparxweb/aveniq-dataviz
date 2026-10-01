#!/bin/bash
# Production startup script for Aveniq DataViz backend.
# InsForge/Heroku sets $PORT; we fall back to 8000 for local testing.
set -e

# Change into the backend directory if this script is run from root
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

echo "[startup] Activating virtualenv..."
if [ -f "venv/bin/activate" ]; then
  source venv/bin/activate
fi

echo "[startup] Installing dependencies..."
pip install -r requirements.txt --quiet

echo "[startup] Starting Uvicorn on port ${PORT:-8000}..."
exec uvicorn main:app --host 0.0.0.0 --port "${PORT:-8000}" --workers 2
