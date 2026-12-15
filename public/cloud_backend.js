(() => {
  'use strict';
  // ===========================================================================
  // Steel Gear Rogue — Firebase Realtime Database & REST Cloud Sync Client
  // - Supports direct Google Firebase Realtime Database + Anonymous Auth REST
  //   whenever firebase.databaseURL is configured (via public/firebase_config.json
  //   or in-game Server Settings modal).
  // - Automatically connects to the built-in SQLite REST Backend (/api/*) when
  //   running via server/sgr_backend_server.py (PC & mobile Wi-Fi).
  // ===========================================================================

  const UID_STORAGE_KEY = 'sgr_cloud_uid_v1';
  const FB_OVERRIDE_KEY = 'sgr_firebase_override_v1';

  const state = {
    uid: '',
    idToken: '',
    mode: 'connecting', // 'firebase' | 'rest' | 'offline' | 'connecting'
    connected: false,
    lastSyncAt: 0,
    serverConfig: null,
    serverRankings: null,
    serverNotice: '',
    firebaseCfg: { apiKey: '', databaseURL: '', projectId: '' },
    restApiBase: '/api',
    _saveTimer: null
  };

  function getOrCreateUid() {
    if (state.uid) return state.uid;
    try {
      let saved = localStorage.getItem(UID_STORAGE_KEY);
      if (!saved) {
        saved = 'cmd_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 10);
        localStorage.setItem(UID_STORAGE_KEY, saved);
      }
      state.uid = saved;
    } catch (_) {
      state.uid = 'cmd_guest_' + Math.floor(100000 + Math.random() * 900000);
    }
    return state.uid;
  }

  function loadStoredFirebaseOverride() {
    try {
      const raw = localStorage.getItem(FB_OVERRIDE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') return parsed;
    } catch (_) {}
    return null;
  }

  function saveFirebaseOverride(cfg) {
    try {
      if (!cfg || !cfg.databaseURL) {
        localStorage.removeItem(FB_OVERRIDE_KEY);
      } else {
        localStorage.setItem(FB_OVERRIDE_KEY, JSON.stringify({
          apiKey: (cfg.apiKey || '').trim(),
          databaseURL: (cfg.databaseURL || '').trim().replace(/\/+$/, ''),
          projectId: (cfg.projectId || '').trim()
        }));
      }
    } catch (_) {}
  }

  async function fetchJsonWithTimeout(url, opts = {}, timeoutMs = 3500) {
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const t = ctrl ? setTimeout(() => ctrl.abort(), timeoutMs) : null;
    try {
      const res = await fetch(url, Object.assign({}, opts, ctrl ? { signal: ctrl.signal } : {}));
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } finally {
      if (t) clearTimeout(t);
    }
  }

  async function ensureFirebaseAuth() {
    const apiKey = state.firebaseCfg.apiKey;
    if (!apiKey || state.idToken) return state.idToken;
    try {
      const authRes = await fetchJsonWithTimeout(
        `https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${encodeURIComponent(apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ returnSecureToken: true })
        },
        4000
      );
      if (authRes && authRes.idToken) {
        state.idToken = authRes.idToken;
        if (authRes.localId) {
          state.uid = authRes.localId;
          try { localStorage.setItem(UID_STORAGE_KEY, state.uid); } catch (_) {}
        }
      }
    } catch (_) {}
    return state.idToken;
  }

  function fbUrl(path) {
    const base = (state.firebaseCfg.databaseURL || '').replace(/\/+$/, '');
    const q = state.idToken ? `?auth=${encodeURIComponent(state.idToken)}` : '';
    return `${base}/sgr_v1/${path}.json${q}`;
  }

  async function loadExternalConfigFile() {
    if (location.protocol.indexOf('http') === 0) {
      for (const candidate of ['./public/firebase_config.json', './firebase_config.json']) {
        try {
          const cfg = await fetchJsonWithTimeout(candidate, { cache: 'no-store' }, 1800);
          if (cfg && typeof cfg === 'object') {
            if (cfg.restApiBase) state.restApiBase = cfg.restApiBase.replace(/\/+$/, '');
            if (cfg.firebase && cfg.firebase.databaseURL) {
              state.firebaseCfg = {
                apiKey: (cfg.firebase.apiKey || '').trim(),
                databaseURL: (cfg.firebase.databaseURL || '').trim().replace(/\/+$/, ''),
                projectId: (cfg.firebase.projectId || '').trim()
              };
            }
            break;
          }
        } catch (_) {}
      }
    }
    const override = loadStoredFirebaseOverride();
    if (override && override.databaseURL) {
      state.firebaseCfg = override;
    }
  }

  async function bootstrapFromServer() {
    getOrCreateUid();
    await loadExternalConfigFile();

    // 1. Priority 1: Google Firebase Realtime Database if databaseURL is configured
    if (state.firebaseCfg && state.firebaseCfg.databaseURL) {
      try {
        await ensureFirebaseAuth();
        const [cfg, userNode, ranksNode, mailNode] = await Promise.all([
          fetchJsonWithTimeout(fbUrl('config'), {}, 3500).catch(() => null),
          fetchJsonWithTimeout(fbUrl(`users/${state.uid}`), {}, 3500).catch(() => null),
          fetchJsonWithTimeout(fbUrl('rankings'), {}, 3500).catch(() => null),
          fetchJsonWithTimeout(fbUrl(`mailbox/${state.uid}`), {}, 3500).catch(() => null)
        ]);
        state.mode = 'firebase';
        state.connected = true;
        state.lastSyncAt = Date.now();
        if (cfg && typeof cfg === 'object') {
          state.serverConfig = cfg;
          state.serverNotice = cfg.serverNotice || '';
        }
        if (ranksNode && typeof ranksNode === 'object') {
          state.serverRankings = Object.values(ranksNode).filter(Boolean);
        }
        const serverMail = mailNode && typeof mailNode === 'object' ? Object.values(mailNode).filter(Boolean) : [];
        return {
          ok: true,
          mode: 'firebase',
          uid: state.uid,
          config: state.serverConfig,
          save: userNode && userNode.save ? userNode.save : null,
          saveUpdatedAt: (userNode && userNode.updatedAt) || 0,
          rankings: state.serverRankings,
          serverMail
        };
      } catch (err) {
        console.warn('[SGR_CLOUD] Firebase connection failed, trying REST backend:', err);
      }
    }

    // 2. Priority 2: Live SQLite REST Backend Server (/api/bootstrap)
    if (location.protocol.indexOf('http') === 0) {
      try {
        const boot = await fetchJsonWithTimeout(
          `${state.restApiBase}/bootstrap?uid=${encodeURIComponent(state.uid)}`,
          { cache: 'no-store' },
          3000
        );
        if (boot && boot.ok) {
          state.mode = 'rest';
          state.connected = true;
          state.lastSyncAt = Date.now();
          state.serverConfig = boot.config || null;
          state.serverNotice = (boot.config && boot.config.serverNotice) || '';
          state.serverRankings = Array.isArray(boot.rankings) ? boot.rankings : null;
          return {
            ok: true,
            mode: 'rest',
            uid: state.uid,
            config: state.serverConfig,
            save: boot.save || null,
            saveUpdatedAt: boot.saveUpdatedAt || 0,
            rankings: state.serverRankings,
            serverMail: Array.isArray(boot.serverMail) ? boot.serverMail : []
          };
        }
      } catch (_) {}
    }

    state.mode = 'offline';
    state.connected = false;
    return { ok: false, mode: 'offline', uid: state.uid };
  }

  async function pushSaveNow(saveObj, rankingSnapshot = null) {
    if (!saveObj) return false;
    const uid = getOrCreateUid();
    const nowMs = Date.now();

    if (state.mode === 'firebase' && state.firebaseCfg.databaseURL) {
      try {
        await fetchJsonWithTimeout(
          fbUrl(`users/${uid}`),
          {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ uid, save: saveObj, updatedAt: nowMs })
          },
          3500
        );
        if (rankingSnapshot) {
          await fetchJsonWithTimeout(
            fbUrl(`rankings/${uid}`),
            {
              method: 'PUT',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(Object.assign({ uid, updatedAt: nowMs }, rankingSnapshot))
            },
            3500
          );
          const ranksNode = await fetchJsonWithTimeout(fbUrl('rankings'), {}, 3000).catch(() => null);
          if (ranksNode && typeof ranksNode === 'object') {
            state.serverRankings = Object.values(ranksNode).filter(Boolean);
          }
        }
        state.connected = true;
        state.lastSyncAt = nowMs;
        return true;
      } catch (_) {
        return false;
      }
    }

    if (location.protocol.indexOf('http') === 0) {
      try {
        const res = await fetchJsonWithTimeout(
          `${state.restApiBase}/save`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ uid, save: saveObj, ranking: rankingSnapshot })
          },
          3500
        );
        if (res && res.ok) {
          state.mode = 'rest';
          state.connected = true;
          state.lastSyncAt = nowMs;
          if (Array.isArray(res.rankings)) state.serverRankings = res.rankings;
          return true;
        }
      } catch (_) {}
    }
    return false;
  }

  function schedulePushSave(saveObj, buildRankingFn) {
    if (state._saveTimer) clearTimeout(state._saveTimer);
    state._saveTimer = setTimeout(() => {
      const rk = typeof buildRankingFn === 'function' ? buildRankingFn() : null;
      pushSaveNow(saveObj, rk);
    }, 650);
  }

  async function refreshRankings() {
    if (state.mode === 'firebase' && state.firebaseCfg.databaseURL) {
      try {
        const ranksNode = await fetchJsonWithTimeout(fbUrl('rankings'), {}, 3000);
        if (ranksNode && typeof ranksNode === 'object') {
          state.serverRankings = Object.values(ranksNode).filter(Boolean);
        }
      } catch (_) {}
      return state.serverRankings;
    }
    if (location.protocol.indexOf('http') === 0) {
      try {
        const res = await fetchJsonWithTimeout(`${state.restApiBase}/rankings`, {}, 2500);
        if (res && Array.isArray(res.rankings)) {
          state.mode = 'rest';
          state.connected = true;
          state.serverRankings = res.rankings;
        }
      } catch (_) {}
    }
    return state.serverRankings;
  }

  async function markServerMailClaimed(mailIds) {
    if (!Array.isArray(mailIds) || !mailIds.length) return;
    const uid = getOrCreateUid();
    if (state.mode === 'firebase' && state.firebaseCfg.databaseURL) {
      for (const mid of mailIds) {
        fetchJsonWithTimeout(
          fbUrl(`mailbox/${uid}/${mid}/claimed`),
          { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: 'true' },
          2500
        ).catch(() => {});
      }
      return;
    }
    if (location.protocol.indexOf('http') === 0 && state.connected) {
      fetchJsonWithTimeout(
        `${state.restApiBase}/mailbox/claim`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ uid, mailIds })
        },
        2500
      ).catch(() => {});
    }
  }

  function statusBadgeText() {
    if (state.mode === 'firebase' && state.connected) return 'FIREBASE LIVE';
    if (state.mode === 'rest' && state.connected) return 'SERVER LIVE';
    return 'OFFLINE CACHE';
  }

  window.SGR_CLOUD = {
    state,
    getOrCreateUid,
    bootstrapFromServer,
    pushSaveNow,
    schedulePushSave,
    refreshRankings,
    markServerMailClaimed,
    saveFirebaseOverride,
    loadStoredFirebaseOverride,
    statusBadgeText
  };
})();
