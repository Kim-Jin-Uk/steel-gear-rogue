#!/usr/bin/env bash
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
MODE="${1:-xcode}" # xcode | unity-ios | unity-android

echo "=================================================================="
echo " STEEL GEAR ROGUE — iOS Xcode / UnityHub 가로모드 풀스크린 빌드"
echo "=================================================================="

if [[ "$MODE" == "xcode" ]]; then
  XCODE_PROJ="$REPO_ROOT/ios_xcode_project/SteelGearRogue.xcodeproj"
  echo "[1/2] 네이티브 iOS 강제 가로모드 Xcode 프로젝트 준비 완료:"
  echo "      $XCODE_PROJ"
  echo "      - 가로모드 강제 고정 (LandscapeLeft / LandscapeRight, Portrait 완전 차단)"
  echo "      - 좌우 100% 풀스크린 엣지 투 엣지 & CoreHaptics 진동 연동"
  echo "      - 빌드 시 index.html + public/ 최신 리소스 자동 번들링"
  if command -v open >/dev/null 2>&1; then
    echo "[2/2] Xcode 실행 중... (상단에서 연결된 iPhone 선택 후 ▶ Run 클릭)"
    open "$XCODE_PROJ"
  fi
elif [[ "$MODE" == "unity-ios" ]]; then
  bash "$REPO_ROOT/unity_mobile_project/build_mobile_apk_or_ios.sh" ios
  if [[ -d "$REPO_ROOT/unity_mobile_project/Builds/iOS_Xcode/Unity-iPhone.xcodeproj" ]]; then
    open "$REPO_ROOT/unity_mobile_project/Builds/iOS_Xcode/Unity-iPhone.xcodeproj"
  fi
elif [[ "$MODE" == "unity-android" ]]; then
  bash "$REPO_ROOT/unity_mobile_project/build_mobile_apk_or_ios.sh" android
else
  echo "사용법:"
  echo "  ./open_in_xcode_or_unity.sh xcode         # 즉시 네이티브 iOS 프로젝트를 Xcode로 열어 아이폰 설치"
  echo "  ./open_in_xcode_or_unity.sh unity-ios     # UnityHub 에디터로 iOS Xcode 프로젝트 익스포트 후 Xcode 실행"
  echo "  ./open_in_xcode_or_unity.sh unity-android # UnityHub 에디터로 Android ARM64 APK 빌드"
fi
