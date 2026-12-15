#if UNITY_EDITOR
using UnityEditor;
using UnityEngine;

namespace SteelGearRogue.View3D
{
    /// <summary>
    /// Automatically optimizes Blender 4.x / SGR .glb & .fbx 3D assets on Unity import:
    /// - Enables GPU Instancing on all shared PBR materials (SRP Batcher + DrawMeshInstanced ready)
    /// - Optimizes vertex cache/polygon order & disables Read/Write mesh memory duplication
    /// - Auto-wires Turret_Pivot, Weapon_Socket, and Boss GyroRing transforms onto ModularTankAndBossPivotController
    /// </summary>
    public class SgrBlenderAssetPostprocessor : AssetPostprocessor
    {
        private void OnPreprocessModel()
        {
            if (!assetPath.Contains("SGR") && !assetPath.Contains("chassis_") &&
                !assetPath.Contains("enemy_") && !assetPath.Contains("boss_") &&
                !assetPath.Contains("pilot_"))
            {
                return;
            }

            var importer = (ModelImporter)assetImporter;
            importer.globalScale = 1.0f;
            importer.useFileUnits = true;
            importer.bakeAxisConversion = true;
            importer.isReadable = false; // Cuts runtime RAM in half (no CPU copy)
            importer.optimizeMeshPolygons = true;
            importer.optimizeMeshVertices = true;
            importer.importBlendShapes = false;
            importer.importCameras = false;
            importer.importLights = false;
            importer.meshCompression = ModelImporterMeshCompression.Medium;
            importer.importNormals = ModelImporterNormals.Import;
            importer.importTangents = ModelImporterTangents.CalculateMikk;
        }

        private void OnPostprocessMaterial(Material material)
        {
            if (material != null)
            {
                material.enableInstancing = true;
            }
        }

        private void OnPostprocessModel(GameObject root)
        {
            if (root == null) return;

            foreach (var r in root.GetComponentsInChildren<Renderer>(true))
            {
                r.shadowCastingMode = UnityEngine.Rendering.ShadowCastingMode.On;
                r.receiveShadows = true;
                if (r.sharedMaterials != null)
                {
                    foreach (var m in r.sharedMaterials)
                    {
                        if (m != null) m.enableInstancing = true;
                    }
                }
            }

            Transform turret = FindChildRecursive(root.transform, "Turret_Pivot")
                            ?? FindChildRecursive(root.transform, "Nemesis_MainTurret_Pivot");
            Transform gyroIn = FindChildRecursive(root.transform, "Archon_GyroRing_Inner");
            Transform gyroOut = FindChildRecursive(root.transform, "Archon_GyroRing_Outer");

            if (turret != null || gyroIn != null)
            {
                var ctrl = root.GetComponent<ModularTankAndBossPivotController>();
                if (ctrl == null) ctrl = root.AddComponent<ModularTankAndBossPivotController>();
                ctrl.turretPivot = turret;
                ctrl.archonInnerGyro = gyroIn;
                ctrl.archonOuterGyro = gyroOut;
            }
        }

        private static Transform FindChildRecursive(Transform parent, string exactName)
        {
            if (parent.name == exactName) return parent;
            for (int i = 0; i < parent.childCount; i++)
            {
                var found = FindChildRecursive(parent.GetChild(i), exactName);
                if (found != null) return found;
            }
            return null;
        }
    }
}
#endif
