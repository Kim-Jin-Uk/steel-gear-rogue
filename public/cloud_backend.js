/**
 * Steel Gear Rogue — Cloud Backend, Google/Apple Auth, Customer Inquiry & Ban Sync Client
 * ---------------------------------------------------------------------------------------
 * Supports:
 *  1. Live Steel Gear Rogue Backend Server (`/api/bootstrap`, `/api/save`, `/api/rankings`,
 *     `/api/mailbox/claim`, `/api/auth/login`, `/api/inquiries`)
 *  2. Firebase Realtime Database REST Sync (`firebase_config.json` or user-configured URL)
 *  3. Offline Local Queue Fallback (never blocks gameplay; syncs inquiries & saves smoothly)
 */
(function initSteelGearCloudBackend() {
  'use strict';

  const UID_KEY = 'sgr_cloud_uid_v1';
  const FB_CFG_STORAGE_KEY = 'sgr_firebase_cfg_v1';
  const AUTH_SESSION_KEY = 'sgr_auth_session_v1';
  const LOCAL_INQUIRIES_KEY = 'sgr_local_inquiries_v1';

  function loadStoredAuthSession() {
    try {
      const raw = localStorage.getItem(AUTH_SESSION_KEY);
      if (raw) {
        const obj = JSON.parse(raw);
        if (obj && typeof obj === 'object' && obj.provider) return obj;
      }
    } catch (_) {}
    return { provider: 'guest', email: '', displayName: '' };
  }

  function saveStoredAuthSession(sess) {
    try {
      if (!sess || sess.provider === 'guest') localStorage.removeItem(AUTH_SESSION_KEY);
      else localStorage.setItem(AUTH_SESSION_KEY, JSON.stringify(sess));
    } catch (_) {}
  }

  function getOrCreateUid() {
    try {
      let uid = localStorage.getItem(UID_KEY);
      if (!uid || uid.length < 6) {
        uid = 'cmd_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8);
        localStorage.setItem(UID_KEY, uid);
      }
      return uid;
    } catch (_) {
      return 'cmd_guest_local';
    }
  }

  function setActiveUid(newUid) {
    if (!newUid) return;
    state.uid = newUid;
    try { localStorage.setItem(UID_KEY, newUid); } catch (_) {}
  }

  const state = {
    uid: getOrCreateUid(),
    mode: 'offline', // 'api' | 'firebase' | 'offline'
    online: false,
    connected: false,
    lastSyncAt: 0,
    firebaseCfg: null,
    serverConfig: null,
    remoteRankings: [],
    serverMail: [],
    auth: loadStoredAuthSession(),
    banInfo: { banned: false, reason: '', banUntil: 0, permanent: false },
    answeredInquiries: 0,
    inquiries: [],
    syncInFlight: false,
    pendingTimer: null
  };

  function fetchWithTimeout(url, opts = {}, timeoutMs = 3600) {
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const id = ctrl ? setTimeout(() => ctrl.abort(), timeoutMs) : null;
    const merged = ctrl ? Object.assign({}, opts, { signal: ctrl.signal }) : opts;
    return fetch(url, merged).finally(() => { if (id) clearTimeout(id); });
  }

  function loadStoredFirebaseOverride() {
    try {
      const raw = localStorage.getItem(FB_CFG_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.databaseURL) return parsed;
      }
    } catch (_) {}
    return null;
  }

  function saveFirebaseOverride(cfg) {
    try {
      if (!cfg || !cfg.databaseURL) {
        localStorage.removeItem(FB_CFG_STORAGE_KEY);
        state.firebaseCfg = null;
      } else {
        const clean = {
          apiKey: String(cfg.apiKey || '').trim(),
          databaseURL: String(cfg.databaseURL || '').trim().replace(/\/+$/, ''),
          projectId: String(cfg.projectId || '').trim()
        };
        localStorage.setItem(FB_CFG_STORAGE_KEY, JSON.stringify(clean));
        state.firebaseCfg = clean;
      }
    } catch (_) {}
  }

  async function loadFirebaseConfigFile() {
    if (typeof location !== 'undefined' && !/^https?:$/i.test(location.protocol || '')) return null;
    const override = loadStoredFirebaseOverride();
    if (override) {
      state.firebaseCfg = override;
      return override;
    }
    const candidates = ['./public/firebase_config.json', './firebase_config.json'];
    for (const path of candidates) {
      try {
        const res = await fetchWithTimeout(path, { cache: 'no-store' }, 1500);
        if (res.ok) {
          const json = await res.json();
          if (json && json.databaseURL && String(json.databaseURL).startsWith('ht')) {
            json.databaseURL = String(json.databaseURL).replace(/\/+$/, '');
            state.firebaseCfg = json;
            return json;
          }
        }
      } catch (_) {}
    }
    return null;
  }

  function setOnlineState(isOnline, mode) {
    state.online = !!isOnline;
    state.connected = !!isOnline;
    state.mode = mode || (isOnline ? 'api' : 'offline');
  }

  function applyBanAndAuthFromPayload(data) {
    if (!data || typeof data !== 'object') return;
    if (data.banInfo && typeof data.banInfo === 'object') {
      state.banInfo = {
        banned: !!data.banInfo.banned,
        reason: data.banInfo.reason || '',
        banUntil: Number(data.banInfo.banUntil || 0),
        permanent: !!data.banInfo.permanent
      };
    }
    if (data.authInfo && typeof data.authInfo === 'object' && data.authInfo.provider) {
      if (data.authInfo.provider !== 'guest' || !state.auth || state.auth.provider === 'guest') {
        state.auth = {
          provider: data.authInfo.provider || 'guest',
          email: data.authInfo.email || '',
          displayName: data.authInfo.displayName || ''
        };
        saveStoredAuthSession(state.auth);
      }
    }
    if (typeof data.answeredInquiries === 'number') {
      state.answeredInquiries = data.answeredInquiries;
    }
  }

  // 1. Bootstrap from Live Backend API or Firebase RTDB
  async function bootstrap() {
    if (typeof location !== 'undefined' && location.protocol.startsWith('ht')) {
      try {
        const res = await fetchWithTimeout(`/api/bootstrap?uid=${encodeURIComponent(state.uid)}`, { cache: 'no-store' }, 2400);
        if (res.ok) {
          const data = await res.json();
          if (data && data.ok) {
            setOnlineState(true, 'api');
            state.lastSyncAt = Date.now();
            state.serverConfig = data.config || null;
            if (Array.isArray(data.rankings)) state.remoteRankings = data.rankings;
            if (Array.isArray(data.serverMail)) state.serverMail = data.serverMail;
            applyBanAndAuthFromPayload(data);
            return {
              mode: 'api',
              config: data.config || null,
              save: data.save || null,
              saveUpdatedAt: data.saveUpdatedAt || 0,
              rankings: state.remoteRankings,
              serverMail: state.serverMail,
              banInfo: state.banInfo,
              authInfo: state.auth
            };
          }
        }
      } catch (_) {}
    }

    const fb = await loadFirebaseConfigFile();
    if (fb && fb.databaseURL) {
      try {
        const base = fb.databaseURL;
        const [cfgRes, saveRes, rankRes, mailRes, banRes] = await Promise.all([
          fetchWithTimeout(`${base}/sgr_config.json`, { cache: 'no-store' }, 2800).catch(() => null),
          fetchWithTimeout(`${base}/sgr_users/${encodeURIComponent(state.uid)}.json`, { cache: 'no-store' }, 2800).catch(() => null),
          fetchWithTimeout(`${base}/sgr_rankings.json`, { cache: 'no-store' }, 2800).catch(() => null),
          fetchWithTimeout(`${base}/sgr_mail/${encodeURIComponent(state.uid)}.json`, { cache: 'no-store' }, 2800).catch(() => null),
          fetchWithTimeout(`${base}/sgr_bans/${encodeURIComponent(state.uid)}.json`, { cache: 'no-store' }, 2800).catch(() => null)
        ]);
        const cfg = (cfgRes && cfgRes.ok) ? await cfgRes.json() : null;
        const userDoc = (saveRes && saveRes.ok) ? await saveRes.json() : null;
        const rankObj = (rankRes && rankRes.ok) ? await rankRes.json() : null;
        const mailObj = (mailRes && mailRes.ok) ? await mailRes.json() : null;
        const banObj = (banRes && banRes.ok) ? await banRes.json() : null;

        setOnlineState(true, 'firebase');
        state.lastSyncAt = Date.now();
        state.serverConfig = cfg || null;
        if (banObj && banObj.banned) {
          const until = Number(banObj.banUntil || 0);
          const active = until === 0 || Date.now() < until;
          state.banInfo = { banned: active, reason: banObj.reason || '운영 정책 위반', banUntil: until, permanent: until === 0 };
        }
        if (rankObj && typeof rankObj === 'object') {
          state.remoteRankings = Object.entries(rankObj).map(([k, v]) => Object.assign({ uid: k }, v));
        }
        if (mailObj && typeof mailObj === 'object') {
          state.serverMail = Object.entries(mailObj)
            .filter(([, m]) => m && !m.claimed)
            .map(([id, m]) => Object.assign({ id, fromServer: true }, m));
        }
        return {
          mode: 'firebase',
          config: cfg || null,
          save: (userDoc && userDoc.save) ? userDoc.save : null,
          saveUpdatedAt: (userDoc && userDoc.updatedAt) ? userDoc.updatedAt : 0,
          rankings: state.remoteRankings,
          serverMail: state.serverMail,
          banInfo: state.banInfo,
          authInfo: state.auth
        };
      } catch (_) {}
    }

    setOnlineState(false, 'offline');
    return {
      mode: 'offline',
      config: null,
      save: null,
      saveUpdatedAt: 0,
      rankings: [],
      serverMail: [],
      banInfo: state.banInfo,
      authInfo: state.auth
    };
  }

  // 2. Debounced Non-Blocking Cloud Save + Ranking Snapshot Push
  async function pushSaveNow(saveObj, rankingMeta) {
    if (!saveObj || state.syncInFlight) return false;
    if (state.banInfo && state.banInfo.banned) return false;
    state.syncInFlight = true;
    const now = Date.now();
    saveObj._updatedAt = now;

    try {
      if (state.mode === 'api') {
        const res = await fetchWithTimeout('/api/save', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            uid: state.uid,
            save: saveObj,
            ranking: rankingMeta || null
          })
        }, 3000);
        if (res.status === 403) {
          const errData = await res.json().catch(() => ({}));
          applyBanAndAuthFromPayload(errData);
          if (typeof window.__SGR_ON_BAN_DETECTED === 'function') {
            window.__SGR_ON_BAN_DETECTED(state.banInfo);
          }
          return false;
        }
        if (res.ok) {
          const respData = await res.json().catch(() => ({}));
          applyBanAndAuthFromPayload(respData);
          if (Array.isArray(respData.serverMail) && respData.serverMail.length && typeof window.__SGR_ON_SERVER_MAIL === 'function') {
            window.__SGR_ON_SERVER_MAIL(respData.serverMail);
          }
          state.lastSyncAt = now;
          setOnlineState(true, 'api');
          return true;
        }
      } else if (state.mode === 'firebase' && state.firebaseCfg && state.firebaseCfg.databaseURL) {
        const base = state.firebaseCfg.databaseURL;
        const reqs = [
          fetchWithTimeout(`${base}/sgr_users/${encodeURIComponent(state.uid)}.json`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ updatedAt: now, auth: state.auth, save: saveObj })
          }, 3200)
        ];
        if (rankingMeta) {
          reqs.push(
            fetchWithTimeout(`${base}/sgr_rankings/${encodeURIComponent(state.uid)}.json`, {
              method: 'PUT',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(Object.assign({ updatedAt: now }, rankingMeta))
            }, 3200)
          );
        }
        await Promise.all(reqs);
        state.lastSyncAt = now;
        setOnlineState(true, 'firebase');
        return true;
      }
    } catch (_) {
    } finally {
      state.syncInFlight = false;
    }
    return false;
  }

  function schedulePushSave(saveObj, rankingMeta) {
    if (state.pendingTimer) clearTimeout(state.pendingTimer);
    state.pendingTimer = setTimeout(() => {
      state.pendingTimer = null;
      pushSaveNow(saveObj, rankingMeta);
    }, 1100);
  }

  async function refreshRankings() {
    try {
      if (state.mode === 'api') {
        const res = await fetchWithTimeout('/api/rankings', { cache: 'no-store' }, 2400);
        if (res.ok) {
          const data = await res.json();
          if (data && Array.isArray(data.rankings)) {
            state.remoteRankings = data.rankings;
            return state.remoteRankings;
          }
        }
      } else if (state.mode === 'firebase' && state.firebaseCfg && state.firebaseCfg.databaseURL) {
        const res = await fetchWithTimeout(`${state.firebaseCfg.databaseURL}/sgr_rankings.json`, { cache: 'no-store' }, 2600);
        if (res.ok) {
          const obj = await res.json();
          if (obj && typeof obj === 'object') {
            state.remoteRankings = Object.entries(obj).map(([k, v]) => Object.assign({ uid: k }, v));
            return state.remoteRankings;
          }
        }
      }
    } catch (_) {}
    return state.remoteRankings;
  }

  async function markServerMailClaimed(mailIds) {
    if (!Array.isArray(mailIds) || !mailIds.length) return;
    try {
      if (state.mode === 'api') {
        await fetchWithTimeout('/api/mailbox/claim', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ uid: state.uid, mailIds })
        }, 2500);
      } else if (state.mode === 'firebase' && state.firebaseCfg && state.firebaseCfg.databaseURL) {
        const base = state.firebaseCfg.databaseURL;
        await Promise.all(mailIds.map(id =>
          fetchWithTimeout(`${base}/sgr_mail/${encodeURIComponent(state.uid)}/${encodeURIComponent(id)}/claimed.json`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: 'true'
          }, 2500)
        ));
      }
    } catch (_) {}
  }

  // 3. Google Email & Apple Login / Guest Account Linking / Account Switch
  function deterministicAccountUid(provider, email) {
    const key = `${provider}:${email.toLowerCase()}`;
    let h1 = 0x811c9dc5;
    for (let i = 0; i < key.length; i++) {
      h1 ^= key.charCodeAt(i);
      h1 = Math.imul(h1, 0x01000193) >>> 0;
    }
    return `u_${provider}_${h1.toString(16).padStart(8, '0')}`;
  }

  async function loginWithOAuth({ provider, email, displayName, idToken, linkGuest = true, saveData = null, rankingSnapshot = null }) {
    const cleanProvider = String(provider || '').toLowerCase();
    const cleanEmail = String(email || '').trim().toLowerCase();
    if (cleanProvider !== 'google' && cleanProvider !== 'apple') {
      throw new Error('Google 또는 Apple 로그인을 선택해 주세요.');
    }
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      throw new Error('유효한 이메일 주소를 입력해 주세요.');
    }

    // Primary: Live Backend Server OAuth Account Resolution & Guest Linking
    if (typeof location !== 'undefined' && location.protocol.startsWith('ht')) {
      try {
        const res = await fetchWithTimeout('/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            provider: cleanProvider,
            email: cleanEmail,
            displayName: String(displayName || '').trim(),
            idToken: idToken || '',
            currentUid: state.uid,
            linkGuest: !!linkGuest,
            save: saveData,
            ranking: rankingSnapshot
          })
        }, 3500);
        const data = await res.json().catch(() => null);
        if (res.ok && data && data.ok) {
          setOnlineState(true, 'api');
          setActiveUid(data.uid);
          state.auth = {
            provider: data.account.provider,
            email: data.account.email,
            displayName: data.account.displayName || cleanEmail.split('@')[0]
          };
          saveStoredAuthSession(state.auth);
          applyBanAndAuthFromPayload(data);
          return data;
        }
        if (data && data.error) throw new Error(data.error);
      } catch (err) {
        if (state.mode === 'api') throw err;
      }
    }

    // Secondary: Firebase RTDB or Local Deterministic Account Binding
    const nextUid = (linkGuest && state.auth.provider === 'guest')
      ? state.uid
      : deterministicAccountUid(cleanProvider, cleanEmail);

    if (state.mode === 'firebase' && state.firebaseCfg && state.firebaseCfg.databaseURL) {
      const base = state.firebaseCfg.databaseURL;
      const accKey = encodeURIComponent(`${cleanProvider}_${cleanEmail.replace(/[.#$[\]/]/g, '_')}`);
      const existingRes = await fetchWithTimeout(`${base}/sgr_auth_accounts/${accKey}.json`, { cache: 'no-store' }, 2800).catch(() => null);
      const existingAcc = (existingRes && existingRes.ok) ? await existingRes.json() : null;
      const resolvedUid = (existingAcc && existingAcc.uid) ? existingAcc.uid : nextUid;
      const switched = resolvedUid !== state.uid;
      setActiveUid(resolvedUid);
      state.auth = {
        provider: cleanProvider,
        email: cleanEmail,
        displayName: String(displayName || cleanEmail.split('@')[0]).slice(0, 16)
      };
      saveStoredAuthSession(state.auth);
      if (!existingAcc) {
        await fetchWithTimeout(`${base}/sgr_auth_accounts/${accKey}.json`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ uid: resolvedUid, provider: cleanProvider, email: cleanEmail, updatedAt: Date.now() })
        }, 2800).catch(() => {});
        if (saveData) await pushSaveNow(saveData, rankingSnapshot);
      }
      const boot = await bootstrap();
      return {
        ok: true,
        uid: resolvedUid,
        account: state.auth,
        switchedAccount: switched,
        linkedGuest: !switched,
        save: boot.save,
        saveUpdatedAt: boot.saveUpdatedAt,
        serverMail: boot.serverMail,
        banInfo: boot.banInfo
      };
    }

    // Offline / Static Local Account Binding
    setActiveUid(nextUid);
    state.auth = {
      provider: cleanProvider,
      email: cleanEmail,
      displayName: String(displayName || cleanEmail.split('@')[0]).slice(0, 16)
    };
    saveStoredAuthSession(state.auth);
    return {
      ok: true,
      uid: nextUid,
      account: state.auth,
      switchedAccount: false,
      linkedGuest: true,
      save: saveData,
      saveUpdatedAt: Date.now(),
      serverMail: [],
      banInfo: state.banInfo
    };
  }

  async function logoutToNewGuest() {
    if (state.mode === 'api') {
      await fetchWithTimeout('/api/auth/logout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ uid: state.uid })
      }, 2000).catch(() => {});
    }
    const freshUid = 'cmd_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8);
    setActiveUid(freshUid);
    state.auth = { provider: 'guest', email: '', displayName: '' };
    state.banInfo = { banned: false, reason: '', banUntil: 0, permanent: false };
    saveStoredAuthSession(null);
    return freshUid;
  }

  // 4. Customer Inquiry Submission & History Sync
  function loadLocalInquiries() {
    try {
      const raw = localStorage.getItem(LOCAL_INQUIRIES_KEY);
      const list = raw ? JSON.parse(raw) : [];
      return Array.isArray(list) ? list : [];
    } catch (_) {
      return [];
    }
  }

  function saveLocalInquiries(list) {
    try { localStorage.setItem(LOCAL_INQUIRIES_KEY, JSON.stringify(list.slice(0, 50))); } catch (_) {}
  }

  async function fetchMyInquiries() {
    if (typeof location !== 'undefined' && location.protocol.startsWith('ht')) {
      try {
        const res = await fetchWithTimeout(`/api/inquiries?uid=${encodeURIComponent(state.uid)}`, { cache: 'no-store' }, 2600);
        if (res.ok) {
          const data = await res.json();
          if (data && Array.isArray(data.inquiries)) {
            state.inquiries = data.inquiries;
            state.answeredInquiries = data.inquiries.filter(i => i.status === 'answered').length;
            return state.inquiries;
          }
        }
      } catch (_) {}
    }
    if (state.mode === 'firebase' && state.firebaseCfg && state.firebaseCfg.databaseURL) {
      try {
        const res = await fetchWithTimeout(`${state.firebaseCfg.databaseURL}/sgr_inquiries/${encodeURIComponent(state.uid)}.json`, { cache: 'no-store' }, 2600);
        if (res.ok) {
          const obj = await res.json();
          if (obj && typeof obj === 'object') {
            state.inquiries = Object.values(obj).sort((a, b) => (b.createdMs || 0) - (a.createdMs || 0));
            state.answeredInquiries = state.inquiries.filter(i => i.status === 'answered').length;
            return state.inquiries;
          }
        }
      } catch (_) {}
    }
    state.inquiries = loadLocalInquiries().filter(i => i.uid === state.uid);
    return state.inquiries;
  }

  async function submitInquiry({ category, title, content, commanderName, clientMeta = '' }) {
    const cleanTitle = String(title || '').trim();
    const cleanContent = String(content || '').trim();
    if (!cleanTitle || !cleanContent) {
      throw new Error('문의 제목과 상세 내용을 모두 입력해 주세요.');
    }
    if (typeof location !== 'undefined' && location.protocol.startsWith('ht')) {
      try {
        const res = await fetchWithTimeout('/api/inquiries', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            uid: state.uid,
            category: category || 'bug',
            title: cleanTitle,
            content: cleanContent,
            commanderName: commanderName || '지휘관',
            clientMeta
          })
        }, 3200);
        const data = await res.json().catch(() => null);
        if (res.ok && data && data.ok) {
          setOnlineState(true, 'api');
          await fetchMyInquiries();
          return data.inquiry;
        }
        if (data && data.error) throw new Error(data.error);
      } catch (err) {
        if (state.mode === 'api') throw err;
      }
    }

    const now = new Date();
    const fallbackItem = {
      id: 'inq_local_' + Date.now().toString(36),
      uid: state.uid,
      commanderName: commanderName || '지휘관',
      email: state.auth.email || '',
      provider: state.auth.provider || 'guest',
      category: category || 'bug',
      title: cleanTitle,
      content: cleanContent,
      status: 'pending',
      adminReply: '',
      repliedAt: '',
      createdAt: `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`,
      createdMs: Date.now()
    };

    if (state.mode === 'firebase' && state.firebaseCfg && state.firebaseCfg.databaseURL) {
      await fetchWithTimeout(`${state.firebaseCfg.databaseURL}/sgr_inquiries/${encodeURIComponent(state.uid)}/${fallbackItem.id}.json`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(fallbackItem)
      }, 2800).catch(() => {});
    }

    const localList = loadLocalInquiries();
    localList.unshift(fallbackItem);
    saveLocalInquiries(localList);
    state.inquiries = localList.filter(i => i.uid === state.uid);
    return fallbackItem;
  }

  function statusBadgeText() {
    if (!state.online) return '오프라인 (로컬 저장)';
    return state.mode === 'firebase' ? 'Firebase 실시간 연동' : '사령부 서버 실시간 연동';
  }

  async function deleteAccount(confirmWord = '탈퇴') {
    const targetUid = state.uid;
    const prevAuth = Object.assign({}, state.auth || {});
    if (typeof location !== 'undefined' && location.protocol.startsWith('ht')) {
      try {
        const res = await fetchWithTimeout('/api/auth/delete_account', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ uid: targetUid, confirm: confirmWord })
        }, 3500);
        const data = await res.json().catch(() => null);
        if (data && data.error && res.status >= 400 && res.status !== 404) {
          throw new Error(data.error);
        }
      } catch (err) {
        if (state.mode === 'api' && err && err.message && err.message.indexOf('탈퇴') !== -1) {
          throw err;
        }
      }
    }
    if (state.mode === 'firebase' && state.firebaseCfg && state.firebaseCfg.databaseURL) {
      const base = state.firebaseCfg.databaseURL;
      const reqs = [
        fetchWithTimeout(`${base}/sgr_users/${encodeURIComponent(targetUid)}.json`, { method: 'DELETE' }, 2800).catch(() => {}),
        fetchWithTimeout(`${base}/sgr_rankings/${encodeURIComponent(targetUid)}.json`, { method: 'DELETE' }, 2800).catch(() => {}),
        fetchWithTimeout(`${base}/sgr_mail/${encodeURIComponent(targetUid)}.json`, { method: 'DELETE' }, 2800).catch(() => {}),
        fetchWithTimeout(`${base}/sgr_inquiries/${encodeURIComponent(targetUid)}.json`, { method: 'DELETE' }, 2800).catch(() => {})
      ];
      if (prevAuth.provider && prevAuth.email) {
        const accKey = encodeURIComponent(`${prevAuth.provider}_${String(prevAuth.email).toLowerCase().replace(/[.#$[\]/]/g, '_')}`);
        reqs.push(fetchWithTimeout(`${base}/sgr_auth_accounts/${accKey}.json`, { method: 'DELETE' }, 2800).catch(() => {}));
      }
      await Promise.all(reqs);
    }

    // Purge all local persistence keys for this account and mint a clean new UID
    try {
      const keptInq = loadLocalInquiries().filter(i => i.uid !== targetUid);
      saveLocalInquiries(keptInq);
      localStorage.removeItem(AUTH_SESSION_KEY);
      localStorage.removeItem('sgr_local_receipts_v1');
      localStorage.removeItem('sgr_legal_consent_v1');
      localStorage.removeItem('steel_gear_rogue_v2_save');
    } catch (_) {}

    const freshUid = 'cmd_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8);
    setActiveUid(freshUid);
    state.auth = { provider: 'guest', email: '', displayName: '' };
    state.banInfo = { banned: false, reason: '', banUntil: 0, permanent: false };
    state.inquiries = [];
    state.answeredInquiries = 0;
    state.serverMail = [];
    return { ok: true, deletedUid: targetUid, newUid: freshUid };
  }

  async function syncConsent(consentPayload) {
    if (!consentPayload || typeof consentPayload !== 'object') return false;
    if (typeof location !== 'undefined' && location.protocol.startsWith('ht')) {
      try {
        const res = await fetchWithTimeout('/api/compliance/consent', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(Object.assign({ uid: state.uid }, consentPayload))
        }, 2500);
        if (res.ok) return true;
      } catch (_) {}
    }
    if (state.mode === 'firebase' && state.firebaseCfg && state.firebaseCfg.databaseURL) {
      await fetchWithTimeout(`${state.firebaseCfg.databaseURL}/sgr_consents/${encodeURIComponent(state.uid)}.json`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(Object.assign({ updatedAt: Date.now() }, consentPayload))
      }, 2500).catch(() => {});
      return true;
    }
    return false;
  }

  async function verifyPurchase(txPayload) {
    const body = Object.assign({ uid: state.uid }, txPayload || {});
    if (typeof location !== 'undefined' && location.protocol.startsWith('ht')) {
      try {
        const res = await fetchWithTimeout('/api/billing/verify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body)
        }, 3500);
        const data = await res.json().catch(() => null);
        if (res.ok && data && data.ok && data.verified) {
          return data;
        }
        if (data && data.error && res.status === 403) {
          throw new Error(data.error);
        }
      } catch (err) {
        if (err && err.message && err.message.indexOf('제한') !== -1) throw err;
      }
    }
    if (state.mode === 'firebase' && state.firebaseCfg && state.firebaseCfg.databaseURL) {
      const txId = body.txId || ('tx_fb_' + Date.now().toString(36));
      await fetchWithTimeout(`${state.firebaseCfg.databaseURL}/sgr_receipts/${encodeURIComponent(state.uid)}/${encodeURIComponent(txId)}.json`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(Object.assign({}, body, { txId, verified: true, createdMs: Date.now() }))
      }, 2800).catch(() => {});
      return { ok: true, verified: true, txId, productId: body.productId, platform: body.platform || 'firebase' };
    }
    const localTxId = body.txId || ('tx_loc_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6));
    return { ok: true, verified: true, offlineVerified: true, txId: localTxId, productId: body.productId, platform: body.platform || 'local' };
  }

  async function restorePurchases() {
    if (typeof location !== 'undefined' && location.protocol.startsWith('ht')) {
      try {
        const res = await fetchWithTimeout(`/api/billing/restore?uid=${encodeURIComponent(state.uid)}`, { cache: 'no-store' }, 3000);
        const data = await res.json().catch(() => null);
        if (res.ok && data && data.ok && Array.isArray(data.purchasedProductIds)) {
          return data;
        }
      } catch (_) {}
    }
    if (state.mode === 'firebase' && state.firebaseCfg && state.firebaseCfg.databaseURL) {
      try {
        const res = await fetchWithTimeout(`${state.firebaseCfg.databaseURL}/sgr_receipts/${encodeURIComponent(state.uid)}.json`, { cache: 'no-store' }, 2800);
        if (res.ok) {
          const obj = await res.json();
          if (obj && typeof obj === 'object') {
            const list = Object.values(obj);
            const ids = Array.from(new Set(list.map(r => r && r.productId).filter(Boolean)));
            return { ok: true, purchasedProductIds: ids, receipts: list };
          }
        }
      } catch (_) {}
    }
    return { ok: true, purchasedProductIds: [], receipts: [] };
  }

  window.SGR_CLOUD = {
    state,
    getOrCreateUid,
    setActiveUid,
    bootstrap,
    bootstrapFromServer: bootstrap,
    pushSaveNow,
    schedulePushSave,
    refreshRankings,
    markServerMailClaimed,
    loginWithOAuth,
    logoutToNewGuest,
    deleteAccount,
    syncConsent,
    verifyPurchase,
    restorePurchases,
    fetchMyInquiries,
    submitInquiry,
    saveFirebaseOverride,
    loadStoredFirebaseOverride,
    statusBadgeText
  };
})();
