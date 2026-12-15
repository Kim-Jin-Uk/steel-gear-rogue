#!/usr/bin/env bash
set -euo pipefail

PORT="${1:-8080}"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

LAN_IP="$(python3 -c '
import socket
s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
try:
    s.connect(("8.8.8.8", 80))
    print(s.getsockname()[0])
except Exception:
    print("127.0.0.1")
finally:
    s.close()
')"

echo "=================================================================="
echo " STEEL GEAR ROGUE — 실시간 클라우드 API + 스마트폰 앱 설치 서버"
echo "=================================================================="
echo " 1. 스마트폰과 Mac을 동일한 Wi-Fi에 연결하세요."
echo " 2. 스마트폰 브라우저(Android Chrome / iPhone Safari)에서 접속:"
echo ""
echo "    👉  ${LAN_IP}:${PORT}"
echo ""
echo " 3. 실시간 DB 서버(SQLite /api/*)가 함께 가동되어 세이브·랭킹·우편·상점 데이터가"
echo "    서버에서 실시간 동기화됩니다. (Firebase URL 입력 시 Firebase로 자동 전환)"
echo " 4. 브라우저 메뉴에서 [앱 설치 / 홈 화면에 추가]를 누르면 전체화면 앱으로 설치됩니다."
echo "=================================================================="

python3 server/sgr_backend_server.py "$PORT"
