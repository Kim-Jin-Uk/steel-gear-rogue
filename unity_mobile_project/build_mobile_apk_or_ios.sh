#!/usr/bin/env bash
set -euo pipefail

TARGET="${1:-android}" # android | ios
PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$PROJECT_DIR/.." && pwd)"

# 1. Locate Unity Editor binary on macOS
UNITY_BIN="${UNITY_BIN:-}"
if [[ -z "$UNITY_BIN" ]]; then
  for cand in /Applications/Unity/Hub/Editor/*/Unity.app/Contents/MacOS/Unity /Applications/Unity/Unity.app/Contents/MacOS/Unity; do
    if [[ -x "$cand" ]]; then
      UNITY_BIN="$cand"
    fi
  done
fi

if [[ -z "$UNITY_BIN" || ! -x "$UNITY_BIN" ]]; then
  echo "=================================================================="
  echo " [안내] 이 Mac에서 Unity Editor 실행 파일을 찾을 수 없습니다."
  echo " Unity Hub에서 Unity 2022.3 LTS (또는 Unity 6) 설치 시"
  echo "   - Android 설치용: [Android Build Support -> OpenJDK + Android SDK & NDK]"
  echo "   - iPhone 설치용 : [iOS Build Support]"
  echo " 모듈을 체크해 설치한 뒤 이 스크립트를 다시 실행하면"
  echo " 자동으로 Builds/SteelGearRogue.apk 또는 Builds/iOS_Xcode 가 생성됩니다."
  echo ""
  echo " 지금 당장 스마트폰에 전체화면 앱으로 설치해 플레이하려면:"
  echo "   bash \"$REPO_ROOT/install_on_phone_now.sh\""
  echo "=================================================================="
  exit 1
fi

echo "[1/3] Unity Editor 확인됨: $UNITY_BIN"

# 2. Sync any exported Blender .glb/.fbx models if present
mkdir -p "$PROJECT_DIR/Assets/Resources/Models"
if [[ -d "$REPO_ROOT/public/assets/models" ]]; then
  cp -f "$REPO_ROOT/public/assets/models/"* "$PROJECT_DIR/Assets/Resources/Models/" 2>/dev/null || true
fi

# 3. Execute Batch Build
mkdir -p "$PROJECT_DIR/Builds"
if [[ "$TARGET" == "ios" ]]; then
  echo "[2/3] iOS Xcode 프로젝트 빌드 중..."
  "$UNITY_BIN" -batchmode -nographics -quit \
    -projectPath "$PROJECT_DIR" \
    -buildTarget iOS \
    -executeMethod SteelGearRogue.EditorTools.SgrOneClickMobileBuilder.BuildIosXcodeBatch \
    -logFile "$PROJECT_DIR/Builds/unity_ios_build.log"
  echo "[3/3] 완료! Xcode로 열어서 iPhone에 설치하세요:"
  echo "      open \"$PROJECT_DIR/Builds/iOS_Xcode/Unity-iPhone.xcodeproj\""
else
  echo "[2/3] Android ARM64 APK 빌드 중..."
  "$UNITY_BIN" -batchmode -nographics -quit \
    -projectPath "$PROJECT_DIR" \
    -buildTarget Android \
    -executeMethod SteelGearRogue.EditorTools.SgrOneClickMobileBuilder.BuildAndroidApkBatch \
    -logFile "$PROJECT_DIR/Builds/unity_android_build.log"
  APK_PATH="$PROJECT_DIR/Builds/SteelGearRogue.apk"
  echo "[3/3] APK 생성 완료: $APK_PATH"
  if command -v adb >/dev/null 2>&1 && adb get-state >/dev/null 2>&1; then
    echo "USB 연결된 Android 기기에 자동 설치 중 (adb install -r)..."
    adb install -r "$APK_PATH"
    echo "스마트폰 설치 완료!"
  else
    echo "생성된 Builds/SteelGearRogue.apk 파일을 Android 휴대폰으로 전송해 설치하거나 USB 디버깅 연결 후 'adb install -r \"$APK_PATH\"'를 실행하세요."
  fi
fi
