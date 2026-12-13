using UnityEngine;

namespace SteelGearRogue.View3D
{
    /// <summary>
    /// Connects directly to the Blender-generated GLB hierarchies:
    /// - SGR00_ModularTank_Root -> Turret_Pivot & Mod01..Mod05 sockets
    /// - FinalBoss_ArchonPrime -> Archon_GyroRing_Inner / Outer & OrbitPylons
    /// </summary>
    public class ModularTankAndBossPivotController : MonoBehaviour
    {
        [Header("SGR-00 Tank Pivots")]
        public Transform turretPivot;
        public GameObject[] modularWeapons; // Mod01..Mod05
        public float turretTurnSpeedDeg = 540f;

        [Header("Archon Prime Boss Gyro Pivots (Optional)")]
        public Transform archonInnerGyro;
        public Transform archonOuterGyro;

        public void ActivateWeaponSocket(int index)
        {
            if (modularWeapons == null) return;
            for (int i = 0; i < modularWeapons.Length; i++)
            {
                if (modularWeapons[i] != null)
                    modularWeapons[i].SetActive(i == index);
            }
        }

        public void AimTurretAtWorldPoint(Vector3 targetWorldPos)
        {
            if (turretPivot == null) return;
            Vector3 dir = targetWorldPos - turretPivot.position;
            dir.y = 0f;
            if (dir.sqrMagnitude > 0.001f)
            {
                Quaternion targetRot = Quaternion.LookRotation(dir.normalized, Vector3.up);
                turretPivot.rotation = Quaternion.RotateTowards(turretPivot.rotation, targetRot, turretTurnSpeedDeg * Time.deltaTime);
            }
        }

        private void Update()
        {
            if (archonInnerGyro != null)
                archonInnerGyro.Rotate(new Vector3(85f, 110f, 0f) * Time.deltaTime, Space.Self);
            if (archonOuterGyro != null)
                archonOuterGyro.Rotate(new Vector3(-60f, -95f, 45f) * Time.deltaTime, Space.Self);
        }
    }
}
