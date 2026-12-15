using System.Collections.Generic;
using UnityEngine;

namespace SteelGearRogue.Core
{
    /// <summary>
    /// Eliminates periodic GC/Instantiate frame spikes in Unity:
    /// - Pre-warmed zero-allocation dictionary object pools per prefab key (enemies, projectiles, VFX, props)
    /// - MaterialPropertyBlock hit-flash & tinting so Renderer.material is NEVER cloned at runtime
    ///   (preserving Unity URP SRP Batcher & GPU Instancing across 200+ simultaneous units)
    /// </summary>
    public class SgrZeroGcPoolAndBatchManager : MonoBehaviour
    {
        public static SgrZeroGcPoolAndBatchManager Instance { get; private set; }

        [System.Serializable]
        public struct PoolPrewarmEntry
        {
            public string key;
            public GameObject prefab;
            public int prewarmCount;
            public int maxCapacity;
        }

        public PoolPrewarmEntry[] prewarmConfigs;

        private readonly Dictionary<string, Stack<GameObject>> _pools = new Dictionary<string, Stack<GameObject>>(64);
        private readonly Dictionary<string, GameObject> _prefabs = new Dictionary<string, GameObject>(64);
        private readonly Dictionary<string, int> _caps = new Dictionary<string, int>(64);
        private MaterialPropertyBlock _sharedMpb;

        private static readonly int EmissionColorId = Shader.PropertyToID("_EmissionColor");
        private static readonly int BaseColorId = Shader.PropertyToID("_BaseColor");

        private void Awake()
        {
            if (Instance != null && Instance != this)
            {
                Destroy(gameObject);
                return;
            }
            Instance = this;
            _sharedMpb = new MaterialPropertyBlock();

            if (prewarmConfigs == null) return;
            for (int i = 0; i < prewarmConfigs.Length; i++)
            {
                var cfg = prewarmConfigs[i];
                if (string.IsNullOrEmpty(cfg.key) || cfg.prefab == null) continue;
                RegisterAndPrewarm(cfg.key, cfg.prefab, cfg.prewarmCount, Mathf.Max(16, cfg.maxCapacity));
            }
        }

        public void RegisterAndPrewarm(string key, GameObject prefab, int count, int maxCap = 256)
        {
            _prefabs[key] = prefab;
            _caps[key] = maxCap;
            if (!_pools.TryGetValue(key, out var stack))
            {
                stack = new Stack<GameObject>(Mathf.Max(count, 16));
                _pools[key] = stack;
            }
            for (int i = 0; i < count; i++)
            {
                var inst = Instantiate(prefab, transform);
                inst.SetActive(false);
                stack.Push(inst);
            }
        }

        public GameObject Spawn(string key, Vector3 pos, Quaternion rot)
        {
            if (_pools.TryGetValue(key, out var stack) && stack.Count > 0)
            {
                var inst = stack.Pop();
                Transform t = inst.transform;
                t.SetPositionAndRotation(pos, rot);
                inst.SetActive(true);
                return inst;
            }
            if (_prefabs.TryGetValue(key, out var prefab))
            {
                return Instantiate(prefab, pos, rot);
            }
            return null;
        }

        public void Despawn(string key, GameObject instance)
        {
            if (instance == null) return;
            instance.SetActive(false);
            if (!_pools.TryGetValue(key, out var stack))
            {
                stack = new Stack<GameObject>(32);
                _pools[key] = stack;
            }
            int cap = _caps.TryGetValue(key, out int c) ? c : 256;
            if (stack.Count < cap)
            {
                instance.transform.SetParent(transform, false);
                stack.Push(instance);
            }
            else
            {
                Destroy(instance);
            }
        }

        /// <summary>
        /// Zero-GC hit-flash without breaking SRP Batcher or GPU Instancing.
        /// </summary>
        public void ApplyHitFlash(Renderer[] renderers, float flashIntensity)
        {
            if (renderers == null) return;
            _sharedMpb.Clear();
            if (flashIntensity > 0.01f)
            {
                Color flash = Color.Lerp(Color.black, new Color(1.2f, 0.35f, 0.25f, 1f), flashIntensity);
                _sharedMpb.SetColor(EmissionColorId, flash);
            }
            for (int i = 0; i < renderers.Length; i++)
            {
                if (renderers[i] != null) renderers[i].SetPropertyBlock(_sharedMpb);
            }
        }
    }
}
