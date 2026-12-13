using System;
using UnityEngine;
using SteelGearRogue.Data;

namespace SteelGearRogue.Core
{
    /// <summary>
    /// Steel Gear Rogue v1.4 — Single-Stage 20m (1200s) Run Controller,
    /// Stage x Difficulty 2D Unlock Matrix, and Deterministic 1x/2x Speed Toggle.
    /// </summary>
    public class GameSpeedAndRunManager : MonoBehaviour
    {
        public const int SubWavesPerStage = 10;
        public const float SubWaveDurationSec = 120f; // 10 x 120s = 1200s (20 min at 1x, 10 min at 2x)
        private const float BaseFixedDelta = 0.02f;   // 50Hz deterministic physics step

        public int currentStageNumber = 1; // 1..10
        public DifficultyId currentDifficulty = DifficultyId.Easy;
        public int currentSubWave = 1;     // 1..10
        public float waveTimeRemaining = SubWaveDurationSec;
        public bool is2xSpeed;

        public CampaignProgressSave SaveData { get; private set; } = new CampaignProgressSave();
        public event Action<int> OnEnterFieldWorkshop;
        public event Action<int, DifficultyId, string[]> OnStageRunCleared;

        private void Start()
        {
            LoadProgress();
            ApplyTimeScale(SaveData.preferredTimeScale >= 1.9f);
        }

        private void Update()
        {
            if (Input.GetKeyDown(KeyCode.Tab) || Input.GetKeyDown(KeyCode.F))
            {
                ToggleGameSpeed();
            }

            if (waveTimeRemaining > 0f)
            {
                waveTimeRemaining -= Time.deltaTime;
                if (waveTimeRemaining <= 0f)
                {
                    CompleteCurrentSubWave();
                }
            }
        }

        public void ToggleGameSpeed() => ApplyTimeScale(!is2xSpeed);

        public void ApplyTimeScale(bool fast2x)
        {
            is2xSpeed = fast2x;
            Time.timeScale = is2xSpeed ? 2.0f : 1.0f;
            // Keep physics step granularity identical between 1x and 2x (zero projectile tunneling)
            Time.fixedDeltaTime = BaseFixedDelta;
            SaveData.preferredTimeScale = Time.timeScale;
            SaveProgress();
        }

        private void CompleteCurrentSubWave()
        {
            if (currentSubWave >= SubWavesPerStage)
            {
                CompleteStageVictory();
            }
            else
            {
                Time.timeScale = 0f; // Pause for Field Repair Shop
                OnEnterFieldWorkshop?.Invoke(currentSubWave);
            }
        }

        public void ProceedToNextSubWave()
        {
            currentSubWave++;
            waveTimeRemaining = SubWaveDurationSec;
            Time.timeScale = is2xSpeed ? 2.0f : 1.0f;
        }

        /// <summary>
        /// Implements v1.4 2D Branch Unlock:
        /// Stage N [Easy] Clear -> unlocks Stage N [Normal] AND Stage N+1 [Easy].
        /// Stage N [Normal] Clear -> unlocks Stage N [Hard].
        /// </summary>
        public void CompleteStageVictory()
        {
            string diffKey = currentDifficulty.ToString().ToLowerInvariant();
            string curKey = $"S{currentStageNumber}_{diffKey}";
            if (!SaveData.clearedStageKeys.Contains(curKey))
                SaveData.clearedStageKeys.Add(curKey);

            var newlyUnlocked = new System.Collections.Generic.List<string>();
            void TryUnlock(string k)
            {
                if (!SaveData.unlockedStageKeys.Contains(k))
                {
                    SaveData.unlockedStageKeys.Add(k);
                    newlyUnlocked.Add(k);
                }
            }

            if (currentDifficulty == DifficultyId.Easy)
            {
                TryUnlock($"S{currentStageNumber}_normal");
                if (currentStageNumber < 10)
                    TryUnlock($"S{currentStageNumber + 1}_easy");
            }
            else if (currentDifficulty == DifficultyId.Normal)
            {
                TryUnlock($"S{currentStageNumber}_hard");
            }

            SaveProgress();
            OnStageRunCleared?.Invoke(currentStageNumber, currentDifficulty, newlyUnlocked.ToArray());
        }

        private void LoadProgress()
        {
            string raw = PlayerPrefs.GetString("SGR_SAVE_V14", string.Empty);
            if (!string.IsNullOrEmpty(raw))
                SaveData = JsonUtility.FromJson<CampaignProgressSave>(raw);
        }

        public void SaveProgress()
        {
            PlayerPrefs.SetString("SGR_SAVE_V14", JsonUtility.ToJson(SaveData));
            PlayerPrefs.Save();
        }
    }
}
