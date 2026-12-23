#!/bin/sh
# Rebuild the two files this connection could not upload as single binaries.
cd "$(dirname "$0")/.."
cat coach-guide/pdf.b64.* | tr -d '\n' | base64 -d > Snap-Edge-Coach-Guide.pdf
cat coach-guide/lock.b64.* | tr -d '\n' | base64 -d > package-lock.json
echo "Wrote Snap-Edge-Coach-Guide.pdf and package-lock.json"
