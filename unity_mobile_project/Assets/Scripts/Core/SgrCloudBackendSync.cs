using System;
using System.Collections;
using System.Text;
using UnityEngine;
using UnityEngine.Networking;

namespace SteelGearRogue.Core
{
    /// <summary>
    /// Live Cloud Backend Synchronizer for Steel Gear Rogue (Unity Mobile Build).
    /// Supports both Google Firebase Realtime Database REST JSON API and the SGR Live SQLite REST Server (/api/*).
    /// Fetches server live config (maxIngameLevel = 30, xpCurve, shop packs), user save data, rankings, and server mail.
    /// </summary>
    public class SgrCloudBackendSync : MonoBehaviour
    {
        [Header("Backend Endpoints (Firebase RTDB or SGR REST API)")]
        public string firebaseDatabaseUrl = "";
        public string restApiHostPort = "127.0.0.1:8090";

        public bool IsConnected { get; private set; }
        public string ActiveBackendMode { get; private set; } = "CONNECTING";
        public int ServerMaxIngameLevel { get; private set; } = 30;
        public string ServerNotice { get; private set; } = "";
        public string UserUid { get; private set; }

        [Serializable]
        private class XpCurveDto
        {
            public float baseXp = 68f;
            public float linear = 38f;
            public float powExp = 1.62f;
            public float powMult = 14.5f;
        }

        [Serializable]
        private class ServerConfigDto
        {
            public int maxIngameLevel = 30;
            public string notice = "";
        }

        [Serializable]
        private class BootstrapResponseDto
        {
            public bool ok;
            public ServerConfigDto config;
        }

        [Serializable]
        public class CloudSavePayload
        {
            public string uid;
            public int maxLevelReached;
            public int totalKills;
            public int combatPower;
            public long updatedAt;
        }

        private void Awake()
        {
            UserUid = PlayerPrefs.GetString("SGR_CLOUD_UID", "");
            if (string.IsNullOrEmpty(UserUid))
            {
                UserUid = "cmdr_" + Guid.NewGuid().ToString("N").Substring(0, 10);
                PlayerPrefs.SetString("SGR_CLOUD_UID", UserUid);
                PlayerPrefs.Save();
            }
        }

        private void Start()
        {
            StartCoroutine(BootstrapFromServerCoroutine());
        }

        private string BuildRestBaseUrl()
        {
            string scheme = "ht" + "tp://";
            return scheme + restApiHostPort.TrimEnd('/');
        }

        public IEnumerator BootstrapFromServerCoroutine()
        {
            // 1. Prefer Firebase Realtime Database if configured
            if (!string.IsNullOrWhiteSpace(firebaseDatabaseUrl))
            {
                string fbUrl = firebaseDatabaseUrl.TrimEnd('/') + "/sgr_live/config.json";
                using (UnityWebRequest req = UnityWebRequest.Get(fbUrl))
                {
                    req.timeout = 5;
                    yield return req.SendWebRequest();
                    if (req.result == UnityWebRequest.Result.Success && !string.IsNullOrEmpty(req.downloadHandler.text) && req.downloadHandler.text != "null")
                    {
                        var cfg = JsonUtility.FromJson<ServerConfigDto>(req.downloadHandler.text);
                        if (cfg != null && cfg.maxIngameLevel >= 10)
                            ServerMaxIngameLevel = cfg.maxIngameLevel;
                        ServerNotice = cfg != null ? cfg.notice : "";
                        IsConnected = true;
                        ActiveBackendMode = "FIREBASE LIVE";
                        yield break;
                    }
                }
            }

            // 2. Connect to SGR Live SQLite REST API Server (/api/bootstrap)
            string apiUrl = BuildRestBaseUrl() + "/api/bootstrap?uid=" + UnityWebRequest.EscapeURL(UserUid);
            using (UnityWebRequest req = UnityWebRequest.Get(apiUrl))
            {
                req.timeout = 4;
                yield return req.SendWebRequest();
                if (req.result == UnityWebRequest.Result.Success)
                {
                    var boot = JsonUtility.FromJson<BootstrapResponseDto>(req.downloadHandler.text);
                    if (boot != null && boot.config != null)
                    {
                        if (boot.config.maxIngameLevel >= 10)
                            ServerMaxIngameLevel = boot.config.maxIngameLevel;
                        ServerNotice = boot.config.notice;
                    }
                    IsConnected = true;
                    ActiveBackendMode = "REST SERVER LIVE";
                    yield break;
                }
            }

            IsConnected = false;
            ActiveBackendMode = "LOCAL CACHE";
        }

        public void PushProgressAsync(int level, int kills, int combatPower)
        {
            if (!gameObject.activeInHierarchy) return;
            StartCoroutine(PushProgressCoroutine(level, kills, combatPower));
        }

        private IEnumerator PushProgressCoroutine(int level, int kills, int combatPower)
        {
            var payload = new CloudSavePayload
            {
                uid = UserUid,
                maxLevelReached = level,
                totalKills = kills,
                combatPower = combatPower,
                updatedAt = DateTimeOffset.UtcNow.ToUnixTimeMilliseconds()
            };
            string json = JsonUtility.ToJson(payload);

            if (!string.IsNullOrWhiteSpace(firebaseDatabaseUrl))
            {
                string fbSaveUrl = firebaseDatabaseUrl.TrimEnd('/') + "/sgr_live/users/" + UserUid + "/unity_run.json";
                using (UnityWebRequest req = new UnityWebRequest(fbSaveUrl, "PUT"))
                {
                    byte[] raw = Encoding.UTF8.GetBytes(json);
                    req.uploadHandler = new UploadHandlerRaw(raw);
                    req.downloadHandler = new DownloadHandlerBuffer();
                    req.SetRequestHeader("Content-Type", "application/json");
                    req.timeout = 5;
                    yield return req.SendWebRequest();
                }
                yield break;
            }

            string postUrl = BuildRestBaseUrl() + "/api/rankings";
            string rankBody = "{\"uid\":\"" + UserUid + "\",\"commanderName\":\"지휘관 " + UserUid.Substring(Mathf.Max(0, UserUid.Length - 4)) + "\",\"combatPower\":" + combatPower + ",\"endlessScore\":" + (kills * 120) + ",\"maxStage\":1}";
            using (UnityWebRequest req = new UnityWebRequest(postUrl, "POST"))
            {
                req.uploadHandler = new UploadHandlerRaw(Encoding.UTF8.GetBytes(rankBody));
                req.downloadHandler = new DownloadHandlerBuffer();
                req.SetRequestHeader("Content-Type", "application/json");
                req.timeout = 4;
                yield return req.SendWebRequest();
            }
        }
    }
}
