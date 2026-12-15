#!/usr/bin/env bash
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
TARGET="${1:-ios}" # ios | android | pwa

sync_android_assets() {
  local DEST="$REPO_ROOT/android_apk_project/app/src/main/assets/web_bundle"
  rm -rf "$DEST"
  mkdir -p "$DEST/public"
  cp -f "$REPO_ROOT/index.html" "$DEST/index.html"
  cp -Rf "$REPO_ROOT/public/"* "$DEST/public/"
  echo "[동기화 완료] 최신 index.html + public/ -> android_apk_project/app/src/main/assets/web_bundle"
}

echo "=================================================================="
echo " STEEL GEAR ROGUE v1.8.0 — 실기기 테스트용 앱 빌드 & 설치 도우미"
echo " (포함 기능: 개인정보·약관 동의 팝업 / StoreKit2·Play 인앱결제 / 계정 영구 탈퇴)"
echo "=================================================================="

if [[ "$TARGET" == "ios" ]]; then
  sync_android_assets
  XCODE_PROJ="$REPO_ROOT/ios_xcode_project/SteelGearRogue.xcodeproj"
  echo "[iOS 실기기 설치 준비 완료]"
  echo "  - 프로젝트: $XCODE_PROJ"
  echo "  - 포함 리소스: 1024x1024 AppIcon, PrivacyInfo.xcprivacy, SteelGearRogue.storekit(17개 SKU), StoreKit 2 브리지"
  echo "  - 실기기 설치 순서:"
  echo "    1) USB로 iPhone을 Mac에 연결하고 상단 기기 목록에서 내 iPhone을 선택하세요."
  echo "    2) Signing & Capabilities 탭에서 Team(본인 Apple ID)을 선택하세요."
  echo "    3) ▶ Run(⌘R) 클릭 시 최신 게임 번들이 자동 패키징되어 iPhone에 즉시 설치됩니다."
  if command -v open >/dev/null 2>&1; then
    open "$XCODE_PROJ"
  fi
elif [[ "$TARGET" == "android" ]]; then
  sync_android_assets
  AND_DIR="$REPO_ROOT/android_apk_project"
  if [[ -z "${ANDROID_HOME:-}" ]]; then
    for cand in "$HOME/Library/Android/sdk" "/opt/homebrew/share/android-commandlinetools"; do
      if [[ -d "$cand" ]]; then
        export ANDROID_HOME="$cand"
        export ANDROID_SDK_ROOT="$cand"
        break
      fi
    done
  fi

  GRADLE_BIN=""
  if [[ -x "$AND_DIR/gradlew" ]]; then
    GRADLE_BIN="$AND_DIR/gradlew"
  elif command -v gradle >/dev/null 2>&1; then
    GRADLE_BIN="$(command -v gradle)"
  elif [[ -x "/Applications/Android Studio.app/Contents/jbr/Contents/Home/bin/java" ]]; then
    export JAVA_HOME="/Applications/Android Studio.app/Contents/jbr/Contents/Home"
  fi

  if [[ -n "$GRADLE_BIN" && -n "${ANDROID_HOME:-}" ]]; then
    echo "[Android APK 자동 빌드 시작] SDK: $ANDROID_HOME"
    (cd "$AND_DIR" && "$GRADLE_BIN" assembleDebug)
    APK_OUT="$AND_DIR/app/build/outputs/apk/debug/app-debug.apk"
    mkdir -p "$REPO_ROOT/Builds"
    cp -f "$APK_OUT" "$REPO_ROOT/Builds/SteelGearRogue-v1.8.0-debug.apk"
    echo "[APK 생성 완료] $REPO_ROOT/Builds/SteelGearRogue-v1.8.0-debug.apk"
    if command -v adb >/dev/null 2>&1 && adb get-state >/dev/null 2>&1; then
      echo "연결된 Android 실기기에 설치 중 (adb install -r)..."
      adb install -r "$REPO_ROOT/Builds/SteelGearRogue-v1.8.0-debug.apk"
      echo "Android 실기기 설치 완료!"
    fi
  elif [[ -d "/Applications/Android Studio.app" ]]; then
    echo "[안내] Android Studio로 android_apk_project를 엽니다. 상단 Build > Build APK(s) 또는 ▶ Run으로 실기기에 바로 설치하세요."
    open -a "Android Studio" "$AND_DIR"
  else
    echo "[안내] Android 프로젝트 에셋 동기화가 완료되었습니다: $AND_DIR"
    echo "Android Studio 또는 Gradle(ANDROID_HOME) 설치 후 './build_mobile_test_app.sh android'를 실행하면 Builds/SteelGearRogue-v1.8.0-debug.apk가 생성됩니다."
    echo "지금 즉시 Android/iPhone 실기기에서 설치형 앱(PWA + 실시간 DB 서버)으로 테스트하려면 './install_on_phone_now.sh'를 실행하세요."
  fi
elif [[ "$TARGET" == "pwa" ]]; then
  exec bash "$REPO_ROOT/install_on_phone_now.sh"
else
  echo "사용법:"
  echo "  ./build_mobile_test_app.sh ios      # Xcode로 iPhone 실기기 앱 빌드·설치"
  echo "  ./build_mobile_test_app.sh android  # Android APK(SteelGearRogue-v1.8.0-debug.apk) 빌드·설치"
  echo "  ./build_mobile_test_app.sh pwa      # Wi-Fi 실시간 백엔드 서버 + 모바일 홈화면 앱 즉시 실행"
fi
