using System;
using System.Collections.Generic;
using UnityEngine;
using SteelGearRogue.Data;

namespace SteelGearRogue.Combat
{
    /// <summary>
    /// Universal Route Scaling (cannon-less chassis inheritance),
    /// Lv.2 T.A.C.-0 Auto-Awakening Dual Synergies, and Lv.5 Master Cap.
    /// </summary>
    public class StatAggregatorAndSynergy : MonoBehaviour
    {
        public const int MaxRouteLevel = 5;
        public ChassisConfigSO activeChassis;

        private readonly Dictionary<RouteType, int> _levels = new Dictionary<RouteType, int>();
        private readonly HashSet<string> _activeSynergies = new HashSet<string>();
        private readonly HashSet<RouteType> _masteredRoutes = new HashSet<RouteType>();

        public event Action<string> OnSynergyAutoAwakened;
        public event Action<RouteType> OnRouteMasteredLv5;

        public int GetLevel(RouteType r) => _levels.TryGetValue(r, out int v) ? v : 0;
        public bool HasSynergy(string id) => _activeSynergies.Contains(id);
        public bool IsMastered(RouteType r) => _masteredRoutes.Contains(r);

        /// <summary>Universal AoE scale inherited by Cannon, Blade length, 5th Gatling explosive, and Orbital Strikes.</summary>
        public float GetUniversalAoeScale()
        {
            float baseMult = activeChassis != null ? activeChassis.aoeMultiplier : 1.0f;
            return baseMult * (1.0f + GetLevel(RouteType.BLAST) * 0.22f);
        }

        public bool TryUpgradeRoute(RouteType route)
        {
            int cur = GetLevel(route);
            if (cur >= MaxRouteLevel) return false;
            int next = cur + 1;
            _levels[route] = next;

            if (next >= MaxRouteLevel && _masteredRoutes.Add(route))
                OnRouteMasteredLv5?.Invoke(route);

            EvaluateAutoSynergies();
            return true;
        }

        private void EvaluateAutoSynergies()
        {
            CheckPair("F01_BlastHammer", RouteType.BLAST, RouteType.MELEE);
            CheckPair("F02_IncendiaryBarrage", RouteType.MG, RouteType.DEBUFF);
            CheckPair("F03_ThermobaricBlast", RouteType.BLAST, RouteType.DEBUFF);
            CheckPair("F04_CavalryCharge", RouteType.MOBILITY, RouteType.MELEE);
            CheckPair("F05_MechanizedAssault", RouteType.MOBILITY, RouteType.SUMMON);
            CheckPair("F06_JointFireControl", RouteType.SUMMON, RouteType.SUPPORT);
        }

        private void CheckPair(string synId, RouteType a, RouteType b)
        {
            if (GetLevel(a) >= 2 && GetLevel(b) >= 2 && _activeSynergies.Add(synId))
                OnSynergyAutoAwakened?.Invoke(synId);
        }
    }
}
