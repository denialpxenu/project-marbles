#!/usr/bin/env bash
# scripts/set-eas-secrets.sh
#
# One-time setup: push AdMob production IDs into EAS as secrets so EAS Build
# can substitute them at build time without baking them into git.
#
# Usage:
#   1. Create an AdMob app at https://apps.admob.com → Apps → ADD APP → Android
#      → "Project Marbles", platform Android, link Play Store later
#   2. Copy the App ID (format: ca-app-pub-XXXXXXXXXXXXXXXX~YYYYYYYYYY)
#   3. Create two ad units under the app:
#        - Interstitial → "Marbles Interstitial"  → copy unit ID
#        - Rewarded     → "Marbles Rewarded Skin" → copy unit ID
#   4. Run:
#        ./scripts/set-eas-secrets.sh ADMOB_APP_ID INTERSTITIAL_ID REWARDED_ID
#
# Ad unit ID format: ca-app-pub-XXXXXXXXXXXXXXXX/YYYYYYYYYY

set -euo pipefail

if [[ $# -ne 3 ]]; then
  cat <<EOF >&2
Usage: $0 <admob_app_id> <interstitial_unit_id> <rewarded_unit_id>

Example:
  $0 ca-app-pub-1234~5678 ca-app-pub-1234/1111 ca-app-pub-1234/2222
EOF
  exit 1
fi

APP_ID="$1"
INTER_ID="$2"
REWARD_ID="$3"

# Validate formats
[[ "$APP_ID"    =~ ^ca-app-pub-[0-9]+~[0-9]+$ ]]      || { echo "Bad APP_ID format" >&2; exit 1; }
[[ "$INTER_ID"  =~ ^ca-app-pub-[0-9]+/[0-9]+$ ]]      || { echo "Bad interstitial ID format" >&2; exit 1; }
[[ "$REWARD_ID" =~ ^ca-app-pub-[0-9]+/[0-9]+$ ]]      || { echo "Bad rewarded ID format" >&2; exit 1; }

echo "→ Pushing to EAS as plain secrets (visible at build time only)..."
# Use --force to overwrite if already set
npx eas-cli@latest secret:create --scope project \
  --name EXPO_PUBLIC_ADMOB_APP_ID_ANDROID --value "$APP_ID" --force --type string
npx eas-cli@latest secret:create --scope project \
  --name EXPO_PUBLIC_ADMOB_INTERSTITIAL_ID --value "$INTER_ID" --force --type string
npx eas-cli@latest secret:create --scope project \
  --name EXPO_PUBLIC_ADMOB_REWARDED_ID --value "$REWARD_ID" --force --type string

echo
echo "✓ EAS secrets set. Verify with: npx eas-cli@latest secret:list"
echo
echo "Next: trigger a build"
echo "  npx eas-cli@latest build --platform android --profile preview"
