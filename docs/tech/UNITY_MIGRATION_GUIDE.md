# Unity URP 확장 및 마이그레이션 가이드 (v1.4)

1. **데이터 이식**: `src/gameData_v1.4.json` 및 `src/gameData_v1.3.json`을 `unity_scripts/Data/SgrDataModels.cs`의 `ScriptableObject`로 1:1 매핑합니다.
2. **20분 런 · 난이도 분기 해금 · 2배속**: `unity_scripts/Core/GameSpeedAndRunManager.cs`가 `Time.timeScale = 2.0f` 및 고정 `Time.fixedDeltaTime = 0.02f`를 유지하여 2배속에서도 물리 판정 누락 없이 동작합니다.
3. **전역 루트 계승 & 자동 시너지**: `unity_scripts/Combat/StatAggregatorAndSynergy.cs`가 비주포 차체의 범위·디버프 치환과 Lv.2 자동 시너지, Lv.5 마스터 상한을 처리합니다.
4. **Blender 3D 프리팹 연동**: `blender/` 내 파이썬 스크립트 2종으로 생성되는 `.glb` 모델을 Unity URP에 임포트한 뒤 `unity_scripts/View3D/ModularTankAndBossPivotController.cs`에 `Turret_Pivot` 및 `Archon_GyroRing_Inner/Outer`를 연결합니다.
