#!/usr/bin/env bash
set -euo pipefail

# =============================================================================
# Steel Gear Rogue — Automated Blender 4.x High-Poly PBR .GLB Batch Exporter
# Runs headless Blender across all 13 Chassis, Pilot, Weapons/Transcends,
# 32 Enemy Archetypes, 15 Bosses, Drones, Munitions, and 20+ World Props.
# =============================================================================

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"

BLENDER_BIN=""
if [[ -x "/Applications/Blender.app/Contents/MacOS/Blender" ]]; then
  BLENDER_BIN="/Applications/Blender.app/Contents/MacOS/Blender"
elif command -v blender >/dev/null 2>&1; then
  BLENDER_BIN="$(command -v blender)"
elif [[ -x "$HOME/Applications/Blender.app/Contents/MacOS/Blender" ]]; then
  BLENDER_BIN="$HOME/Applications/Blender.app/Contents/MacOS/Blender"
fi

if [[ -z "$BLENDER_BIN" ]]; then
  echo "ERROR: Blender 3.6+ / 4.x executable not found."
  echo "Install Blender (e.g. 'brew install --cask blender' or download from blender.org)"
  echo "and re-run: ./blender/export_all_assets.sh"
  exit 1
fi

echo "[SGR-BLENDER] Using Blender: $BLENDER_BIN"
mkdir -p "$PROJECT_ROOT/public/assets/models" "$SCRIPT_DIR/out"

echo "[1/2] Building & Exporting All 13 Chassis, Exo-Pilot, 7-Attr/UR++ Barrels & Transcend Weapons..."
"$BLENDER_BIN" --background --python "$SCRIPT_DIR/build_all_13_chassis_and_weapons.py"

echo "[2/2] Building & Exporting All 32 Enemies, 15 Bosses, Allies, Munitions & World Props..."
"$BLENDER_BIN" --background --python "$SCRIPT_DIR/build_all_enemies_bosses_and_world.py"

echo "[SGR-BLENDER] All high-poly PBR .glb & .blend assets exported to public/assets/models/ and blender/out/!"
