using System;
using System.Collections.Generic;
using UnityEngine;

namespace SteelGearRogue.Data
{
    public enum DifficultyId { Easy, Normal, Hard }
    public enum RouteType { BLAST, DEBUFF, MG, MELEE, MOBILITY, SUMMON, SUPPORT }

    [Serializable]
    public class DifficultySpec
    {
        public string id;
        public string label;
        public float enemyHpMult = 1.0f;
        public float enemyDmgMult = 1.0f;
        public float spawnRateMult = 1.0f;
        public float sampleRewardMult = 1.0f;
    }

    [CreateAssetMenu(fileName = "ChassisConfig", menuName = "SteelGearRogue/Chassis Config")]
    public class ChassisConfigSO : ScriptableObject
    {
        public string chassisId;
        public string displayName;
        public bool hasMainCannon;
        public string weaponMode; // standard_cannon, siege_cannon, twin_gatling, barrel_greatsword, command_radar
        public float baseHp = 145f;
        public float moveSpeed = 8.5f;
        public float dashCooldown = 3.0f;
        public float aoeMultiplier = 1.0f;
        public int freeRerolls = 0;
        public RouteType startingRoute = RouteType.BLAST;
    }

    [Serializable]
    public class CampaignProgressSave
    {
        public int metaSamples = 35;
        public int armorRank;   // Cap 5 (+20% HP)
        public int overclockRank; // Cap 5 (+15% ASPD)
        public int magnetRank;  // Cap 4 (+20 initial scrap)
        public int repairRank;  // Cap 3 (+30% repair)
        public List<string> unlockedStageKeys = new List<string> { "S1_easy" };
        public List<string> clearedStageKeys = new List<string>();
        public float preferredTimeScale = 1.0f;
    }
}
