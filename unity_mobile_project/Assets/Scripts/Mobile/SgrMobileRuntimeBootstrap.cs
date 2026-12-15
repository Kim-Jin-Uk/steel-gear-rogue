using System;
using System.Collections.Generic;
using UnityEngine;
using SteelGearRogue.Core;
using SteelGearRogue.Data;
using SteelGearRogue.View3D;

namespace SteelGearRogue.Mobile
{
    /// <summary>
    /// Self-bootstrapping Mobile 3D Runtime for Steel Gear Rogue (Android ARM64 / iOS).
    /// - Mobile GPU Optimized: zero-GC object pools, instanced shared materials, disabled soft shadows on mobile,
    ///   and 60 FPS thermal frame pacing for butter-smooth movement with zero stutter.
    /// - Booster Removed -> Replaced at bottom-right with a 360-degree Camera Orbit & Pitch Touchpad.
    /// - Max In-Game Level capped at Lv.30 with slower tactical XP progression curve.
    /// - First-Play-Only 4-Panel Cartoon Storyline Prologue overlay (PlayerPrefs gated).
    /// - Live Server Sync via SgrCloudBackendSync (Firebase Realtime Database / Live SQLite REST API).
    /// </summary>
    public class SgrMobileRuntimeBootstrap : MonoBehaviour
    {
        [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.AfterSceneLoad)]
        private static void AutoBootstrapOnMobileLaunch()
        {
            if (FindObjectOfType<SgrMobileRuntimeBootstrap>() != null) return;
            var go = new GameObject("SGR_MobileRuntimeHost");
            DontDestroyOnLoad(go);
            go.AddComponent<SgrZeroGcPoolAndBatchManager>();
            go.AddComponent<GameSpeedAndRunManager>();
            go.AddComponent<SgrCloudBackendSync>();
            go.AddComponent<SgrMobileRuntimeBootstrap>();
        }

        [Header("3D Orbital Camera (Zoomed Closer for Mobile Readability)")]
        public float cameraFov = 35f;
        public float cameraYawRad = 0f;       // 360-degree horizontal orbit
        public float cameraPitchRad = 0.69f;  // Forward-angled 3/4 view (clamped 0.38..1.32)
        public float cameraDistance = 17.5f;  // Zoomed ~1.6x closer so tank is large & detailed on mobile

        [Header("Player Chassis & Lv.30 Progression")]
        public string activeChassisId = "nemesis_prime";
        public float moveSpeed = 12.8f;
        public int maxIngameLevel = 30;

        private Camera _cam;
        private SgrCloudBackendSync _cloud;
        private Transform _playerRoot;
        private Transform _turretPivot;
        private Transform _eclipseHalo;
        private readonly List<EnemyUnit> _enemies = new List<EnemyUnit>(128);
        private readonly List<BulletUnit> _bullets = new List<BulletUnit>(128);
        private readonly List<Transform> _treadDecals = new List<Transform>(96);
        private int _treadCursor;
        private float _treadTimer;
        private float _fireTimer;
        private float _spawnTimer;
        private float _bossTimer = 18f;
        private bool _bossSpawned;

        // Left Touch Joystick (Movement)
        private int _joyFingerId = -1;
        private Vector2 _joyOrigin;
        private Vector2 _joyDelta;

        // Bottom-Right Camera Viewpoint Touchpad (Replaces old Booster button)
        private int _camFingerId = -1;
        private Vector2 _camLastPos;
        private int _camPresetIdx;

        // Lv.30 Slower XP Curve & Top-Right Settings State
        private int _level = 1;
        private int _xp;
        private int _xpNeed = 68;
        private int _kills;
        private float _playerHp = 350f;
        private float _playerMaxHp = 350f;
        private bool _settingsOpen;
        private float _bgmVol = 0.85f;
        private float _sfxVol = 0.85f;
        private bool _hapticsOn = true;

        // First-Play-Only Prologue Cartoon State
        private bool _showPrologueCartoon;
        private int _cartoonPanelIdx;
        private static readonly string[] CartoonTitles =
        {
            "CUT 01 // 2094 아이젠하르트 방위망 폭주",
            "CUT 02 // 제7 지하 격납고: 수동 기갑전차 강제 기동",
            "CUT 03 // 차원 균열(Xeno-Rift) 심부 신호 포착",
            "CUT 04 // 작전명: 스틸 기어 로그 출격"
        };
        private static readonly string[] CartoonCaptions =
        {
            "자율 방위 AI '아르콘'이 폭주하며 인류의 무인 기갑 군단이 일제히 도시로 포구를 돌렸다.",
            "네트워크에서 격리된 구세대 수동 조종 전차의 해치를 열고 차체에 'REBEL 01' 스텐실을 새겼다.",
            "단순한 해킹이 아니다. 대륙 8개 전술 구역 한가운데 열린 차원 균열이 기계 군단을 지배하고 있다.",
            "보급도 지원군도 없다. 적의 고철과 코어를 현지 개수해 균열 심장부까지 단독 돌파하라!"
        };

        private Material _matObsidian;
        private Material _matCrimson;
        private Material _matChrome;
        private Material _matGraffiti;
        private Material _matGold;
        private Material _matTread;

        private class EnemyUnit
        {
            public Transform root;
            public float hp;
            public float maxHp;
            public float speed;
            public float radius;
            public bool isBoss;
        }

        private class BulletUnit
        {
            public Transform root;
            public Vector3 velocity;
            public float life;
            public float damage;
        }

        private void Awake()
        {
            Application.targetFrameRate = 60;
            QualitySettings.vSyncCount = 0;
            // Mobile GPU optimization: disable expensive real-time soft shadows on handheld devices
            if (Application.isMobilePlatform)
            {
                QualitySettings.shadows = ShadowQuality.Disable;
                QualitySettings.antiAliasing = 0;
            }
            Screen.sleepTimeout = SleepTimeout.NeverSleep;
            Screen.orientation = ScreenOrientation.AutoRotation;
            Screen.autorotateToLandscapeLeft = true;
            Screen.autorotateToLandscapeRight = true;
            Screen.autorotateToPortrait = false;
            Screen.autorotateToPortraitUpsideDown = false;

            _cloud = GetComponent<SgrCloudBackendSync>();
            _xpNeed = CalcIngameXpNeed(_level);

            // First-play-only cartoon prologue check
            if (PlayerPrefs.GetInt("SGR_INTRO_CARTOON_SEEN", 0) == 0)
            {
                _showPrologueCartoon = true;
                _cartoonPanelIdx = 0;
            }

            BuildSharedMaterials();
            SetupLightingAndCamera();
            BuildStitchedOpenWorldArena();
            BuildNemesisOverlordGraffitiTank();
            PreallocateTreadPool();
        }

        private static int CalcIngameXpNeed(int lv)
        {
            int n = Mathf.Max(0, lv - 1);
            return Mathf.RoundToInt(68f + 38f * n + Mathf.Pow(n, 1.62f) * 14.5f);
        }

        private void AwardXp(int amount)
        {
            int cap = _cloud != null && _cloud.ServerMaxIngameLevel >= 10 ? _cloud.ServerMaxIngameLevel : maxIngameLevel;
            if (_level >= cap) return;
            _xp += amount;
            while (_level < cap && _xp >= _xpNeed)
            {
                _xp -= _xpNeed;
                _level++;
                _playerMaxHp += 18f;
                _playerHp = Mathf.Min(_playerMaxHp, _playerHp + 28f);
                _xpNeed = _level >= cap ? _xpNeed : CalcIngameXpNeed(_level);
                if (_cloud != null)
                    _cloud.PushProgressAsync(_level, _kills, 1200 + _level * 185);
            }
        }

        private static Shader ResolveLitShader()
        {
            Shader s = Shader.Find("Universal Render Pipeline/Lit");
            if (s == null) s = Shader.Find("Standard");
            if (s == null) s = Shader.Find("Diffuse");
            return s;
        }

        private Material MakeMat(Color baseCol, float metallic, float smoothness, Color emission = default)
        {
            var m = new Material(ResolveLitShader()) { enableInstancing = true };
            if (m.HasProperty("_BaseColor")) m.SetColor("_BaseColor", baseCol);
            m.color = baseCol;
            if (m.HasProperty("_Metallic")) m.SetFloat("_Metallic", metallic);
            if (m.HasProperty("_Smoothness")) m.SetFloat("_Smoothness", smoothness);
            if (m.HasProperty("_Glossiness")) m.SetFloat("_Glossiness", smoothness);
            if (emission.maxColorComponent > 0.01f)
            {
                m.EnableKeyword("_EMISSION");
                if (m.HasProperty("_EmissionColor")) m.SetColor("_EmissionColor", emission);
            }
            return m;
        }

        private void BuildSharedMaterials()
        {
            _matObsidian = MakeMat(new Color(0.07f, 0.08f, 0.12f), 0.72f, 0.74f);
            _matCrimson = MakeMat(new Color(0.58f, 0.07f, 0.16f), 0.65f, 0.68f);
            _matChrome = MakeMat(new Color(0.85f, 0.88f, 0.94f), 0.92f, 0.86f);
            _matGraffiti = MakeMat(new Color(0.98f, 0.24f, 0.38f), 0.20f, 0.75f, new Color(1.4f, 0.26f, 0.44f));
            _matGold = MakeMat(new Color(0.96f, 0.72f, 0.16f), 0.88f, 0.82f, new Color(0.5f, 0.35f, 0.05f));
            _matTread = MakeMat(new Color(0.95f, 0.22f, 0.36f, 0.65f), 0.1f, 0.4f, new Color(0.45f, 0.08f, 0.15f));
        }

        private void SetupLightingAndCamera()
        {
            _cam = Camera.main;
            if (_cam == null)
            {
                var camGo = new GameObject("Main Camera");
                camGo.tag = "MainCamera";
                _cam = camGo.AddComponent<Camera>();
            }
            _cam.orthographic = false;
            _cam.fieldOfView = cameraFov;
            _cam.nearClipPlane = 0.5f;
            _cam.farClipPlane = 165f;
            _cam.allowMSAA = !Application.isMobilePlatform;
            _cam.clearFlags = CameraClearFlags.SolidColor;
            _cam.backgroundColor = new Color(0.04f, 0.06f, 0.09f);

            if (FindObjectOfType<Light>() == null)
            {
                var lightGo = new GameObject("Directional Key Light");
                var dl = lightGo.AddComponent<Light>();
                dl.type = LightType.Directional;
                dl.color = new Color(1f, 0.97f, 0.92f);
                dl.intensity = 1.42f;
                dl.shadows = Application.isMobilePlatform ? LightShadows.None : LightShadows.Soft;
                lightGo.transform.rotation = Quaternion.Euler(52f, -34f, 0f);
            }
        }

        private void BuildStitchedOpenWorldArena()
        {
            var worldRoot = new GameObject("OpenWorld_8Case_Atlas").transform;
            Color[] regionColors =
            {
                new Color(0.13f, 0.18f, 0.15f),
                new Color(0.18f, 0.16f, 0.13f),
                new Color(0.19f, 0.12f, 0.11f),
                new Color(0.21f, 0.17f, 0.12f),
                new Color(0.13f, 0.15f, 0.20f),
                new Color(0.16f, 0.14f, 0.22f),
                new Color(0.11f, 0.19f, 0.20f),
                new Color(0.16f, 0.17f, 0.19f)
            };

            Material[] regionMats = new Material[regionColors.Length];
            for (int i = 0; i < regionColors.Length; i++)
                regionMats[i] = MakeMat(regionColors[i], 0.12f, 0.28f);

            int idx = 0;
            for (int gz = -2; gz <= 2; gz++)
            {
                for (int gx = -2; gx <= 2; gx++)
                {
                    int caseId = Mathf.Abs(gx * 3 + gz * 5 + idx) % regionMats.Length;
                    var tile = GameObject.CreatePrimitive(PrimitiveType.Cube);
                    tile.name = $"RegionTile_{gx}_{gz}_Case{caseId}";
                    tile.transform.SetParent(worldRoot, false);
                    tile.transform.position = new Vector3(gx * 36f, -0.5f, gz * 36f);
                    tile.transform.localScale = new Vector3(35.8f, 1f, 35.8f);
                    Destroy(tile.GetComponent<Collider>());
                    tile.GetComponent<Renderer>().sharedMaterial = regionMats[caseId];

                    var prop = GameObject.CreatePrimitive(caseId % 2 == 0 ? PrimitiveType.Cube : PrimitiveType.Cylinder);
                    prop.transform.SetParent(worldRoot, false);
                    prop.transform.position = new Vector3(gx * 36f + 9f, 1.4f, gz * 36f + 8f);
                    prop.transform.localScale = caseId % 3 == 0 ? new Vector3(3.2f, 2.8f, 3.2f) : new Vector3(2.2f, 3.8f, 2.2f);
                    Destroy(prop.GetComponent<Collider>());
                    prop.GetComponent<Renderer>().sharedMaterial = caseId % 2 == 0 ? _matObsidian : _matCrimson;
                    idx++;
                }
            }
        }

        private void BuildNemesisOverlordGraffitiTank()
        {
            GameObject imported = Resources.Load<GameObject>($"Models/chassis_{activeChassisId}");
            if (imported != null)
            {
                var inst = Instantiate(imported, Vector3.zero, Quaternion.identity);
                _playerRoot = inst.transform;
                var ctrl = inst.GetComponent<ModularTankAndBossPivotController>();
                _turretPivot = ctrl != null && ctrl.turretPivot != null ? ctrl.turretPivot : _playerRoot;
                _eclipseHalo = ctrl != null ? ctrl.archonOuterGyro : null;
                return;
            }

            _playerRoot = new GameObject("Chassis_nemesis_prime_Root").transform;
            AddPart("CoreHull", PrimitiveType.Cube, _playerRoot, new Vector3(0f, 0.55f, -0.1f), new Vector3(1.55f, 0.52f, 2.9f), Vector3.zero, _matObsidian);
            AddPart("Graffiti_RacingStripeL", PrimitiveType.Cube, _playerRoot, new Vector3(-0.36f, 0.83f, 0.05f), new Vector3(0.32f, 0.04f, 2.55f), new Vector3(0f, 5f, 0f), _matGraffiti);
            AddPart("Graffiti_GoldPinStripe", PrimitiveType.Cube, _playerRoot, new Vector3(-0.12f, 0.835f, 0.08f), new Vector3(0.11f, 0.04f, 2.45f), new Vector3(0f, 5f, 0f), _matGold);

            for (int side = -1; side <= 1; side += 2)
            {
                AddPart($"CatamaranProw_{side}", PrimitiveType.Cube, _playerRoot, new Vector3(side * 0.72f, 0.52f, 1.45f), new Vector3(0.52f, 0.38f, 1.65f), new Vector3(0f, side * -6f, 0f), _matObsidian);
                AddPart($"ReaperScytheBlade_{side}", PrimitiveType.Cube, _playerRoot, new Vector3(side * 1.05f, 0.48f, 2.28f), new Vector3(0.18f, 0.10f, 1.35f), new Vector3(0f, side * -22f, 0f), _matChrome);
                AddPart($"OutriggerHoverPod_{side}", PrimitiveType.Cube, _playerRoot, new Vector3(side * 1.42f, 0.46f, -0.05f), new Vector3(0.46f, 0.32f, 2.95f), Vector3.zero, _matCrimson);
                AddPart($"FlankGraffitiMural_{side}", PrimitiveType.Cube, _playerRoot, new Vector3(side * 1.66f, 0.50f, 0.12f), new Vector3(0.04f, 0.24f, 1.75f), Vector3.zero, _matGraffiti);
            }

            AddPart("SingularityCore", PrimitiveType.Sphere, _playerRoot, new Vector3(0f, 0.56f, 1.55f), new Vector3(0.46f, 0.46f, 0.46f), Vector3.zero, _matGraffiti);

            _turretPivot = new GameObject("Turret_Pivot").transform;
            _turretPivot.SetParent(_playerRoot, false);
            _turretPivot.localPosition = new Vector3(0f, 0.95f, -0.05f);

            AddPart("PredatorTurret", PrimitiveType.Cube, _turretPivot, Vector3.zero, new Vector3(1.36f, 0.42f, 1.75f), Vector3.zero, _matObsidian);
            AddPart("VisorBrow", PrimitiveType.Cube, _turretPivot, new Vector3(0f, 0.14f, 0.86f), new Vector3(0.95f, 0.12f, 0.18f), Vector3.zero, _matGold);

            for (int side = -1; side <= 1; side += 2)
            {
                AddPart($"GullwingAeroCowl_{side}", PrimitiveType.Cube, _turretPivot, new Vector3(side * 1.18f, 0.34f, -0.45f), new Vector3(1.28f, 0.08f, 0.65f), new Vector3(-12f, side * -26f, side * 18f), _matCrimson);
                AddPart($"ReaperRailgun_{side}", PrimitiveType.Cube, _turretPivot, new Vector3(side * 0.22f, 0.04f, 1.78f), new Vector3(0.14f, 0.16f, 2.15f), Vector3.zero, _matChrome);
            }
            AddPart("RailCoreBeam", PrimitiveType.Cube, _turretPivot, new Vector3(0f, 0.04f, 1.72f), new Vector3(0.10f, 0.08f, 1.95f), Vector3.zero, _matGraffiti);
            _eclipseHalo = AddPart("Archon_GyroRing_Outer", PrimitiveType.Cylinder, _turretPivot, new Vector3(0f, 0.62f, -0.32f), new Vector3(1.85f, 0.03f, 1.85f), new Vector3(14f, 0f, 0f), _matGraffiti);
        }

        private static Transform AddPart(string partName, PrimitiveType type, Transform parent, Vector3 localPos, Vector3 localScale, Vector3 localEuler, Material mat)
        {
            var go = GameObject.CreatePrimitive(type);
            go.name = partName;
            go.transform.SetParent(parent, false);
            go.transform.localPosition = localPos;
            go.transform.localScale = localScale;
            go.transform.localEulerAngles = localEuler;
            var col = go.GetComponent<Collider>();
            if (col != null) Destroy(col);
            go.GetComponent<Renderer>().sharedMaterial = mat;
            return go.transform;
        }

        private void PreallocateTreadPool()
        {
            var treadHolder = new GameObject("Pooled_LargeTreadMarks").transform;
            for (int i = 0; i < 96; i++)
            {
                var tr = AddPart($"TreadDecal_{i}", PrimitiveType.Cube, treadHolder, new Vector3(0f, -50f, 0f), new Vector3(2.85f, 0.03f, 0.95f), Vector3.zero, _matTread);
                tr.gameObject.SetActive(false);
                _treadDecals.Add(tr);
            }
        }

        private void Update()
        {
            if (_showPrologueCartoon || _settingsOpen)
            {
                UpdateOrbitalCamera();
                return;
            }

            float dt = Time.deltaTime;
            HandleMobileTouchAndKeyboardInput(out Vector2 moveInput);
            UpdatePlayerMovementAndTreads(moveInput, dt);
            UpdateEnemiesAndBossSpawns(dt);
            UpdateAutoTurretAndProjectiles(dt);
            UpdateOrbitalCamera();
        }

        private void HandleMobileTouchAndKeyboardInput(out Vector2 moveDir)
        {
            moveDir = Vector2.zero;

            // Keyboard fallback for Editor testing (Q/E/R control camera viewpoint instead of Space boost)
            float kx = Input.GetAxisRaw("Horizontal");
            float ky = Input.GetAxisRaw("Vertical");
            if (Mathf.Abs(kx) > 0.01f || Mathf.Abs(ky) > 0.01f)
                moveDir = new Vector2(kx, ky).normalized;
            if (Input.GetKey(KeyCode.Q)) cameraYawRad -= 1.8f * Time.deltaTime;
            if (Input.GetKey(KeyCode.E)) cameraYawRad += 1.8f * Time.deltaTime;
            if (Input.GetKeyDown(KeyCode.R)) ResetCameraViewpoint();

            const float maxJoyRadius = 64f;
            Rect camPadZone = GetCameraTouchpadScreenRect();

            for (int i = 0; i < Input.touchCount; i++)
            {
                Touch t = Input.GetTouch(i);
                // Convert Input.GetTouch (bottom-left origin) check for bottom-right camera touchpad zone
                bool inRightHalf = t.position.x >= Screen.width * 0.55f && t.position.y <= Screen.height * 0.52f;

                if (t.phase == TouchPhase.Began)
                {
                    if (_camFingerId == -1 && (inRightHalf || camPadZone.Contains(new Vector2(t.position.x, Screen.height - t.position.y))))
                    {
                        _camFingerId = t.fingerId;
                        _camLastPos = t.position;
                    }
                    else if (_joyFingerId == -1 && t.position.x < Screen.width * 0.55f)
                    {
                        _joyFingerId = t.fingerId;
                        _joyOrigin = t.position;
                        _joyDelta = Vector2.zero;
                    }
                }
                else if (t.fingerId == _camFingerId)
                {
                    if (t.phase == TouchPhase.Moved)
                    {
                        Vector2 delta = t.position - _camLastPos;
                        _camLastPos = t.position;
                        cameraYawRad += delta.x * 0.014f;
                        cameraPitchRad = Mathf.Clamp(cameraPitchRad - delta.y * 0.0085f, 0.38f, 1.34f);
                    }
                    else if (t.phase == TouchPhase.Ended || t.phase == TouchPhase.Canceled)
                    {
                        _camFingerId = -1;
                    }
                }
                else if (t.fingerId == _joyFingerId)
                {
                    if (t.phase == TouchPhase.Moved || t.phase == TouchPhase.Stationary)
                    {
                        Vector2 diff = t.position - _joyOrigin;
                        if (diff.magnitude > maxJoyRadius)
                        {
                            _joyOrigin = t.position - diff.normalized * maxJoyRadius;
                            diff = t.position - _joyOrigin;
                        }
                        _joyDelta = diff / maxJoyRadius;
                    }
                    else if (t.phase == TouchPhase.Ended || t.phase == TouchPhase.Canceled)
                    {
                        _joyFingerId = -1;
                        _joyDelta = Vector2.zero;
                    }
                }
            }

            if (_joyFingerId != -1 && _joyDelta.sqrMagnitude > 0.015f)
                moveDir = _joyDelta.normalized;

            // Camera-relative movement transformation
            if (moveDir.sqrMagnitude > 0.001f)
            {
                float cosY = Mathf.Cos(cameraYawRad);
                float sinY = Mathf.Sin(cameraYawRad);
                moveDir = new Vector2(
                    moveDir.x * cosY + moveDir.y * sinY,
                    -moveDir.x * sinY + moveDir.y * cosY
                );
            }
        }

        private void ResetCameraViewpoint()
        {
            cameraYawRad = 0f;
            cameraPitchRad = 0.73f;
        }

        private void CycleCameraPreset()
        {
            _camPresetIdx = (_camPresetIdx + 1) % 3;
            switch (_camPresetIdx)
            {
                case 0: cameraPitchRad = 0.69f; cameraDistance = 17.5f; break; // Mobile Zoomed 3/4
                case 1: cameraPitchRad = 0.92f; cameraDistance = 14.2f; break; // Close Chase Action
                case 2: cameraPitchRad = 0.46f; cameraDistance = 22.0f; break; // Tactical Overview
            }
        }

        private void UpdatePlayerMovementAndTreads(Vector2 moveInput, float dt)
        {
            if (_eclipseHalo != null) _eclipseHalo.Rotate(0f, 95f * dt, 0f, Space.Self);

            Vector3 vel = new Vector3(moveInput.x, 0f, moveInput.y) * moveSpeed;
            if (vel.sqrMagnitude > 0.05f)
            {
                _playerRoot.position += vel * dt;
                Quaternion targetRot = Quaternion.LookRotation(vel.normalized, Vector3.up);
                _playerRoot.rotation = Quaternion.Slerp(_playerRoot.rotation, targetRot, 14f * dt);

                _treadTimer -= dt;
                if (_treadTimer <= 0f)
                {
                    _treadTimer = 0.09f;
                    var decal = _treadDecals[_treadCursor];
                    _treadCursor = (_treadCursor + 1) % _treadDecals.Count;
                    decal.position = new Vector3(_playerRoot.position.x, 0.03f, _playerRoot.position.z);
                    decal.rotation = _playerRoot.rotation;
                    decal.gameObject.SetActive(true);
                }
            }
        }

        private void UpdateEnemiesAndBossSpawns(float dt)
        {
            _spawnTimer -= dt;
            if (_spawnTimer <= 0f && _enemies.Count < 56)
            {
                _spawnTimer = 0.72f;
                SpawnEnemy(false);
            }

            _bossTimer -= dt;
            if (!_bossSpawned && _bossTimer <= 0f)
            {
                _bossSpawned = true;
                SpawnEnemy(true);
            }

            Vector3 pPos = _playerRoot.position;
            for (int i = _enemies.Count - 1; i >= 0; i--)
            {
                var e = _enemies[i];
                Vector3 toP = pPos - e.root.position;
                toP.y = 0f;
                float dist = toP.magnitude;
                if (dist > 0.1f)
                {
                    Vector3 dir = toP / dist;
                    e.root.position += dir * (e.speed * dt);
                    e.root.rotation = Quaternion.LookRotation(dir, Vector3.up);
                }
                if (dist < e.radius + 1.3f)
                {
                    _playerHp = Mathf.Max(1f, _playerHp - (e.isBoss ? 26f : 8f) * dt);
                }
            }
        }

        private void SpawnEnemy(bool colossalBoss)
        {
            float ang = UnityEngine.Random.Range(0f, Mathf.PI * 2f);
            float dist = colossalBoss ? 24f : UnityEngine.Random.Range(18f, 26f);
            Vector3 pos = _playerRoot.position + new Vector3(Mathf.Cos(ang) * dist, 0f, Mathf.Sin(ang) * dist);

            var root = new GameObject(colossalBoss ? "ColossalBoss_Flagship" : "Enemy_ArmoredUnit").transform;
            root.position = pos;
            float sc = colossalBoss ? 4.4f : 1.15f;
            AddPart("Hull", PrimitiveType.Cube, root, new Vector3(0f, 0.55f * sc, 0f), new Vector3(1.3f * sc, 0.7f * sc, 1.8f * sc), Vector3.zero, colossalBoss ? _matCrimson : _matObsidian);
            AddPart("Core", PrimitiveType.Sphere, root, new Vector3(0f, 1.05f * sc, 0.2f * sc), Vector3.one * (0.55f * sc), Vector3.zero, colossalBoss ? _matGold : _matGraffiti);

            _enemies.Add(new EnemyUnit
            {
                root = root,
                hp = colossalBoss ? 4200f : 95f,
                maxHp = colossalBoss ? 4200f : 95f,
                speed = colossalBoss ? 4.8f : 6.4f,
                radius = colossalBoss ? 3.2f : 1.0f,
                isBoss = colossalBoss
            });
        }

        private void UpdateAutoTurretAndProjectiles(float dt)
        {
            EnemyUnit nearest = null;
            float bestD2 = 34f * 34f;
            Vector3 pPos = _playerRoot.position;
            for (int i = 0; i < _enemies.Count; i++)
            {
                float d2 = (_enemies[i].root.position - pPos).sqrMagnitude;
                if (d2 < bestD2) { bestD2 = d2; nearest = _enemies[i]; }
            }

            if (nearest != null && _turretPivot != null)
            {
                Vector3 aimDir = nearest.root.position - _turretPivot.position;
                aimDir.y = 0f;
                if (aimDir.sqrMagnitude > 0.01f)
                    _turretPivot.rotation = Quaternion.Slerp(_turretPivot.rotation, Quaternion.LookRotation(aimDir.normalized, Vector3.up), 18f * dt);
            }

            _fireTimer -= dt;
            if (_fireTimer <= 0f && nearest != null)
            {
                _fireTimer = 0.18f;
                Vector3 fwd = _turretPivot != null ? _turretPivot.forward : _playerRoot.forward;
                float dmgScale = 1f + (_level - 1) * 0.085f;
                var b = AddPart("ReaperRailBolt", PrimitiveType.Cube, null, _playerRoot.position + Vector3.up * 0.95f + fwd * 1.9f, new Vector3(0.22f, 0.16f, 0.95f), Vector3.zero, _matGold);
                b.rotation = Quaternion.LookRotation(fwd, Vector3.up);
                _bullets.Add(new BulletUnit { root = b, velocity = fwd * 42f, life = 1.1f, damage = 58f * dmgScale });
            }

            for (int i = _bullets.Count - 1; i >= 0; i--)
            {
                var b = _bullets[i];
                b.life -= dt;
                b.root.position += b.velocity * dt;
                bool hit = false;
                for (int eIdx = _enemies.Count - 1; eIdx >= 0; eIdx--)
                {
                    var e = _enemies[eIdx];
                    Vector3 diff = e.root.position - b.root.position;
                    diff.y = 0f;
                    if (diff.sqrMagnitude <= (e.radius + 0.55f) * (e.radius + 0.55f))
                    {
                        e.hp -= b.damage;
                        hit = true;
                        if (e.hp <= 0f)
                        {
                            _kills++;
                            AwardXp(e.isBoss ? 24 : 3);
                            if (e.isBoss) { _bossSpawned = false; _bossTimer = 25f; }
                            Destroy(e.root.gameObject);
                            _enemies.RemoveAt(eIdx);
                        }
                        break;
                    }
                }
                if (hit || b.life <= 0f)
                {
                    Destroy(b.root.gameObject);
                    _bullets.RemoveAt(i);
                }
            }
        }

        private void UpdateOrbitalCamera()
        {
            if (_cam == null || _playerRoot == null) return;
            float yHeight = Mathf.Cos(cameraPitchRad) * cameraDistance;
            float hBack = Mathf.Sin(cameraPitchRad) * cameraDistance;
            float sinY = Mathf.Sin(cameraYawRad);
            float cosY = Mathf.Cos(cameraYawRad);

            Vector3 offset = new Vector3(-sinY * hBack, yHeight, -cosY * hBack);
            Vector3 targetPos = _playerRoot.position + offset;
            _cam.transform.position = Vector3.Lerp(_cam.transform.position, targetPos, 1f - Mathf.Exp(-14f * Time.deltaTime));
            Vector3 lookLead = new Vector3(sinY * 1.4f, 0.4f, cosY * 1.4f);
            _cam.transform.LookAt(_playerRoot.position + lookLead);
        }

        private Rect GetCameraTouchpadScreenRect()
        {
            Rect safe = Screen.safeArea;
            float padSize = Mathf.Max(112f, Screen.height * 0.19f);
            return new Rect(safe.xMax - padSize - 22f, safe.yMax - padSize - 22f, padSize, padSize);
        }

        private void CompletePrologueCartoon()
        {
            _showPrologueCartoon = false;
            PlayerPrefs.SetInt("SGR_INTRO_CARTOON_SEEN", 1);
            PlayerPrefs.Save();
        }

        private void OnGUI()
        {
            Rect safe = Screen.safeArea;

            if (_showPrologueCartoon)
            {
                DrawPrologueCartoonOverlay(safe);
                return;
            }

            int cap = _cloud != null && _cloud.ServerMaxIngameLevel >= 10 ? _cloud.ServerMaxIngameLevel : maxIngameLevel;
            string srvTag = _cloud != null ? _cloud.ActiveBackendMode : "LOCAL";
            GUIStyle hudStyle = new GUIStyle(GUI.skin.box)
            {
                fontSize = Mathf.Max(13, Screen.height / 38),
                alignment = TextAnchor.MiddleLeft,
                normal = { textColor = new Color(0.95f, 0.96f, 0.98f) }
            };
            string lvText = _level >= cap ? $"LV.{cap} MAX" : $"LV.{_level}/{cap} ({_xp}/{_xpNeed})";
            GUI.Box(new Rect(safe.xMin + 14f, safe.yMin + 10f, 590f, 38f),
                $" [{srvTag}]  {lvText}  |  HP {Mathf.CeilToInt(_playerHp)}/{Mathf.CeilToInt(_playerMaxHp)}  |  KILLS {_kills}", hudStyle);

            GUIStyle btnStyle = new GUIStyle(GUI.skin.button)
            {
                fontSize = Mathf.Max(13, Screen.height / 36),
                fontStyle = FontStyle.Bold
            };

            // Bottom-Right Camera Viewpoint Touchpad (Replaced Booster Button)
            Rect padRect = GetCameraTouchpadScreenRect();
            int yawDeg = Mathf.RoundToInt(((cameraYawRad * Mathf.Rad2Deg) % 360f + 360f) % 360f);
            int pitchDeg = Mathf.RoundToInt(cameraPitchRad * Mathf.Rad2Deg);
            GUIStyle padStyle = new GUIStyle(GUI.skin.box)
            {
                fontSize = Mathf.Max(13, Screen.height / 36),
                fontStyle = FontStyle.Bold,
                alignment = TextAnchor.MiddleCenter,
                normal = { textColor = new Color(0.55f, 0.88f, 1f) }
            };
            GUI.Box(padRect, $"CAM VIEW 360°\n드래그 시점 회전\n{yawDeg}° / {pitchDeg}°", padStyle);

            if (GUI.Button(new Rect(padRect.xMin, padRect.yMin - 40f, padRect.width * 0.54f - 3f, 34f), "시점 전환", btnStyle))
                CycleCameraPreset();
            if (GUI.Button(new Rect(padRect.xMin + padRect.width * 0.54f + 3f, padRect.yMin - 40f, padRect.width * 0.46f - 3f, 34f), "정면", btnStyle))
                ResetCameraViewpoint();

            var mgr = FindObjectOfType<GameSpeedAndRunManager>();
            if (mgr != null)
            {
                string spdLbl = mgr.is2xSpeed ? "2.0x" : "1.0x";
                if (GUI.Button(new Rect(safe.xMax - 208f, safe.yMin + 10f, 84f, 38f), spdLbl, btnStyle))
                    mgr.ToggleGameSpeed();
            }

            if (GUI.Button(new Rect(safe.xMax - 116f, safe.yMin + 10f, 102f, 38f), "설정", btnStyle))
                _settingsOpen = !_settingsOpen;

            if (_settingsOpen)
                DrawIngameSettingsModal(safe, btnStyle);
        }

        private void DrawIngameSettingsModal(Rect safe, GUIStyle btnStyle)
        {
            float w = Mathf.Min(safe.width * 0.84f, 760f);
            float h = Mathf.Min(safe.height * 0.80f, 440f);
            Rect modal = new Rect(safe.center.x - w * 0.5f, safe.center.y - h * 0.5f, w, h);

            GUIStyle boxStyle = new GUIStyle(GUI.skin.box)
            {
                fontSize = Mathf.Max(15, Screen.height / 32),
                fontStyle = FontStyle.Bold,
                alignment = TextAnchor.UpperLeft,
                padding = new RectOffset(22, 22, 18, 18),
                normal = { textColor = Color.white }
            };
            float atkVal = Mathf.Round(58f * (1f + (_level - 1) * 0.085f));
            GUI.Box(modal, $"전투 설정 · 빌드 확인 (LV.{_level}/{maxIngameLevel})\n\n[현재 전투 빌드]\n주무기: 쌍열 리퍼 레일건 (위력 {atkVal} · 주기 0.18s · 관통)\n기체: 네메시스 오버로드 · 체력 {Mathf.CeilToInt(_playerHp)}/{Mathf.CeilToInt(_playerMaxHp)}", boxStyle);

            GUIStyle lblStyle = new GUIStyle(GUI.skin.label)
            {
                fontSize = Mathf.Max(13, Screen.height / 36),
                fontStyle = FontStyle.Bold,
                normal = { textColor = new Color(0.88f, 0.92f, 0.97f) }
            };

            float y0 = modal.yMin + 150f;
            GUI.Label(new Rect(modal.xMin + 24f, y0, 180f, 28f), $"배경음 (BGM): {Mathf.RoundToInt(_bgmVol * 100f)}%", lblStyle);
            _bgmVol = GUI.HorizontalSlider(new Rect(modal.xMin + 220f, y0 + 8f, modal.width - 260f, 24f), _bgmVol, 0f, 1f);

            GUI.Label(new Rect(modal.xMin + 24f, y0 + 44f, 180f, 28f), $"효과음 (SFX): {Mathf.RoundToInt(_sfxVol * 100f)}%", lblStyle);
            _sfxVol = GUI.HorizontalSlider(new Rect(modal.xMin + 220f, y0 + 52f, modal.width - 260f, 24f), _sfxVol, 0f, 1f);
            AudioListener.volume = Mathf.Max(_bgmVol, _sfxVol);

            string hapTxt = _hapticsOn ? "햅틱 진동: ON" : "햅틱 진동: OFF";
            if (GUI.Button(new Rect(modal.xMin + 24f, y0 + 92f, 180f, 40f), hapTxt, btnStyle))
            {
                _hapticsOn = !_hapticsOn;
                if (_hapticsOn && Application.isMobilePlatform) Handheld.Vibrate();
            }

            if (GUI.Button(new Rect(modal.xMax - 320f, modal.yMax - 60f, 146f, 42f), "항복 (긴급 사출)", btnStyle))
            {
                _settingsOpen = false;
                _level = 1;
                _xp = 0;
                _xpNeed = CalcIngameXpNeed(1);
                _kills = 0;
                _playerMaxHp = 350f;
                _playerHp = 350f;
                _playerRoot.position = Vector3.zero;
            }

            if (GUI.Button(new Rect(modal.xMax - 162f, modal.yMax - 60f, 140f, 42f), "전투 계속하기 ▶", btnStyle))
                _settingsOpen = false;
        }

        private void DrawPrologueCartoonOverlay(Rect safe)
        {
            float w = Mathf.Min(safe.width * 0.86f, 820f);
            float h = Mathf.Min(safe.height * 0.78f, 460f);
            Rect card = new Rect(safe.center.x - w * 0.5f, safe.center.y - h * 0.5f, w, h);

            GUIStyle boxStyle = new GUIStyle(GUI.skin.box)
            {
                fontSize = Mathf.Max(18, Screen.height / 26),
                fontStyle = FontStyle.Bold,
                alignment = TextAnchor.UpperLeft,
                wordWrap = true,
                padding = new RectOffset(28, 28, 24, 24),
                normal = { textColor = Color.white }
            };
            GUI.Box(card, $"PROLOGUE GRAPHIC NOVEL  [{_cartoonPanelIdx + 1} / {CartoonTitles.Length}]\n\n{CartoonTitles[_cartoonPanelIdx]}\n\n{CartoonCaptions[_cartoonPanelIdx]}", boxStyle);

            GUIStyle btnStyle = new GUIStyle(GUI.skin.button)
            {
                fontSize = Mathf.Max(15, Screen.height / 32),
                fontStyle = FontStyle.Bold
            };

            if (GUI.Button(new Rect(card.xMax - 270f, card.yMax - 62f, 118f, 44f), "건너뛰기", btnStyle))
                CompletePrologueCartoon();

            string nextLabel = _cartoonPanelIdx >= CartoonTitles.Length - 1 ? "전장 출격 ▶" : "다음 컷 ▶";
            if (GUI.Button(new Rect(card.xMax - 142f, card.yMax - 62f, 124f, 44f), nextLabel, btnStyle))
            {
                if (_cartoonPanelIdx >= CartoonTitles.Length - 1)
                    CompletePrologueCartoon();
                else
                    _cartoonPanelIdx++;
            }
        }
    }
}
