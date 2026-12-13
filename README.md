# Steel Gear Rogue (v1.4)

탑다운 오토슈터 기갑 마개조 로그라이크 프로젝트 저장소입니다.

## 저장소 디렉토리 구조
- `GDD.md` / `docs/`: 통합 기획서(v1.4), 10스테이지 점층형 스토리라인, Unity 확장 기술 문서
- `obsidian/`: 옵시디언 보관함(Vault) 원본 노트 (`obsidian` 폴더를 Vault로 열기)
- `src/` & `public/` & `index.html`: TypeScript + Vite + Canvas 플레이어블 프로토타입 (v1.4)
- `blender/` & `3d_viewer/`: 아군 SGR-00 및 적·보스 4종 Blender 3D 자동 빌드 스크립트 & 웹 3D 뷰어
- `unity_scripts/`: Unity URP C# 코어 연동 스크립트 (20분 런·난이도 분기 해금·2배속·3D 피벗 제어)

## 핵심 진행 구조 플로우차트 (GitHub Mermaid 네이티브 렌더링)

```mermaid
flowchart LR
    S1E["Stage 1 쉬움\n(20분 / 2배속 10분)"] --> S1N["Stage 1 보통"] --> S1H["Stage 1 어려움"]
    S1E --> S2E["Stage 2 쉬움"] --> S2N["Stage 2 보통"] --> S2H["Stage 2 어려움"]
    S2E --> S3["Stage 3 ~ 10 순차 분기 확장"]
```

## 빠른 실행
- **웹 프로토타입 즉시 실행**: `open index.html` 또는 `npm install && npm run dev`
- **3D 모델 뷰어 실행**: `open 3d_viewer/viewer_3d_sgr00.html` / `open 3d_viewer/viewer_3d_enemies_and_bosses.html`
- **Blender `.blend`/`.glb` 빌드**: `/Applications/Blender.app/Contents/MacOS/Blender --background --python blender/build_sgr00_modular_tank.py`
