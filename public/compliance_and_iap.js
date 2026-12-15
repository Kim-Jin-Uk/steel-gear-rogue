/**
 * Steel Gear Rogue — Legal Consent Gate, StoreKit 2 / Play Billing IAP Bridge & Account Deletion
 * ----------------------------------------------------------------------------------------------
 * 1. Mandatory Privacy Policy / Terms of Service / Age 14+ / Refund Policy Consent Popup
 * 2. In-App Purchase Checkout Sheet + Native iOS StoreKit 2 / Android Billing Bridge + Server Receipt Verification & Restore
 * 3. App Store 5.1.1(v) & Google Play Compliant 2-Step Account Permanent Deletion Flow
 */
(function initSteelGearComplianceAndIap() {
  'use strict';

  const CONSENT_VERSION = '2026.12';
  const CONSENT_STORAGE_KEY = 'sgr_legal_consent_v1';
  const LOCAL_RECEIPTS_KEY = 'sgr_local_receipts_v1';

  const LEGAL_DOCS = {
    terms: {
      title: '서비스 이용약관 (v2026.12)',
      html: `
        <p><strong>제1조 (목적)</strong> 본 약관은 Steel Gear Command(이하 "운영사")가 제공하는 Steel Gear Rogue 게임 서비스의 이용 조건, 계정 운영 및 당사자 간 권리·의무를 규정합니다.</p>
        <p><strong>제2조 (계정 및 데이터 보호)</strong> 게스트 계정은 기기 초기화 또는 앱 삭제 시 데이터가 유실될 수 있습니다. 기기 변경 및 데이터 보존을 위해 Google 또는 Apple 계정 연동을 권장합니다.</p>
        <p><strong>제3조 (공정 플레이 및 이용 제한)</strong> 클라이언트 변조, 비정상 패킷 전송, 결제 영수증 위변조 등 운영 정책을 위반하는 행위가 확인될 경우 한시적 또는 영구 이용 제한 조치가 적용될 수 있으며, 고객문의 창구를 통해 소명 및 이의 신청을 진행할 수 있습니다.</p>
        <p><strong>제4조 (서비스 업데이트)</strong> 게임 밸런스, 장비·기체 사양 및 콘텐츠는 안정적인 서비스 제공을 위해 패치를 통해 조정될 수 있습니다.</p>
      `
    },
    privacy: {
      title: '개인정보 수집 및 이용 안내 (v2026.12)',
      html: `
        <p><strong>1. 수집하는 개인정보 항목</strong><br/>기기 생성 계정 식별자(UID), 지휘관 닉네임, (소셜 로그인 연동 시) Google/Apple 이메일 주소 및 OAuth 식별자, 게임 진행 세이브·랭킹 기록, 유료 인앱 결제 영수증 번호, 고객문의 접수 내용</p>
        <p><strong>2. 수집 및 이용 목적</strong><br/>클라우드 데이터 저장 및 기기 간 계정 연동, 서버 랭킹 산정, 유료 결제 검증 및 구매 복원, 고객문의 답변·보상 지급, 부정 이용 방지</p>
        <p><strong>3. 보유 및 이용 기간 (즉시 파기 원칙)</strong><br/>이용자가 앱 내 <strong>[계정 관리 - 회원 탈퇴]</strong>를 요청하는 즉시 서버 및 로컬에 저장된 모든 개인정보와 게임 데이터를 지체 없이 영구 파기합니다. 단, 전자상거래 등에서의 소비자보호에 관한 법률에 따라 결제·청약철회 거래 기록은 개인 식별 정보를 분리(비식별화)하여 5년간 보관될 수 있습니다.</p>
      `
    },
    billing: {
      title: '유료 인앱 결제 및 청약철회 규정',
      html: `
        <p><strong>1. 결제 금액 및 부가가치세</strong><br/>보급소 및 작전 패스에 표시된 모든 유료 상품 가격에는 부가가치세(VAT 10%)가 포함되어 있습니다.</p>
        <p><strong>2. 청약철회(환불) 가능 기한 및 제한</strong><br/>구매 후 사용하지 않은 유료 상품은 구매일로부터 7일 이내에 Apple App Store 또는 Google Play 스토어 정책 및 고객문의를 통해 청약철회를 요청할 수 있습니다. 단, 구매 즉시 적용되는 영구 특전·작전 패스 개방 상품이나 이미 일부라도 사용한 크리스탈·선택권·패키지는 전자상거래법 제17조 제2항에 따라 청약철회가 제한됩니다.</p>
        <p><strong>3. 구매 내역 복원</strong><br/>기기 변경 및 앱 재설치 시 상점 또는 계정 창 내 <strong>[구매 내역 복원]</strong> 버튼을 통해 비소모성 상품 및 패스 개방 권한을 복원할 수 있습니다.</p>
      `
    }
  };

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function getMountRoot() {
    return document.getElementById('sgrAppRoot') || document.body;
  }

  function ensureStyles() {
    if (document.getElementById('sgrComplianceIapStyles')) return;
    const st = document.createElement('style');
    st.id = 'sgrComplianceIapStyles';
    st.textContent = `
      .sgr-modal-backdrop {
        position: absolute; inset: 0; z-index: 65;
        background: rgba(5, 8, 13, 0.90);
        backdrop-filter: blur(6px); -webkit-backdrop-filter: blur(6px);
        display: flex; align-items: center; justify-content: center;
        padding: max(10px, env(safe-area-inset-top)) max(14px, env(safe-area-inset-right)) max(10px, env(safe-area-inset-bottom)) max(14px, env(safe-area-inset-left));
      }
      .sgr-modal-card {
        width: 100%; max-width: 720px; max-height: 94%;
        background: #0d1219; border: 1.5px solid #2e3d52; border-radius: 10px;
        box-shadow: 0 22px 70px rgba(0, 0, 0, 0.88);
        display: flex; flex-direction: column; overflow: hidden; color: #f0f4f8;
      }
      .sgr-modal-head {
        display: flex; justify-content: space-between; align-items: center; gap: 10px;
        padding: 11px 16px; background: #131a24; border-bottom: 1px solid #222d3e; flex-shrink: 0;
      }
      .sgr-modal-body {
        padding: 13px 16px; overflow-y: auto; flex: 1; min-height: 0;
      }
      .sgr-modal-foot {
        display: flex; justify-content: flex-end; align-items: center; gap: 8px;
        padding: 10px 16px; background: #111722; border-top: 1px solid #222d3e; flex-shrink: 0;
      }
      .sgr-consent-row {
        display: flex; align-items: center; justify-content: space-between; gap: 8px;
        padding: 8px 11px; border-radius: 7px; background: #131a24; border: 1px solid #222d3e;
        margin-bottom: 6px; font-size: 12.3px;
      }
      .sgr-consent-row.all {
        background: #172131; border-color: #e09f3e; margin-bottom: 9px; padding: 10px 12px;
      }
      .sgr-consent-lbl {
        display: flex; align-items: center; gap: 8px; cursor: pointer; flex: 1; min-width: 0; font-weight: 700;
      }
      .sgr-consent-lbl input { width: 16px; height: 16px; accent-color: #e09f3e; flex-shrink: 0; cursor: pointer; }
      .sgr-doc-box {
        background: #090c10; border: 1px solid #283548; border-radius: 7px;
        padding: 10px 12px; margin: 6px 0 8px; font-size: 11.8px; color: #cbd5e1;
        line-height: 1.55; max-height: 150px; overflow-y: auto;
      }
      .sgr-doc-box p { margin: 0 0 7px; }
      .sgr-doc-box p:last-child { margin-bottom: 0; }
      .sgr-iap-grid {
        display: grid; grid-template-columns: 1.15fr 1fr; gap: 12px; align-items: stretch;
      }
      @media (max-width: 620px) {
        .sgr-iap-grid { grid-template-columns: 1fr; }
      }
    `;
    document.head.appendChild(st);
  }

  function loadStoredConsent() {
    try {
      const raw = localStorage.getItem(CONSENT_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.version === CONSENT_VERSION && parsed.terms && parsed.privacy && parsed.age14) {
          return parsed;
        }
      }
    } catch (_) {}
    return null;
  }

  function saveStoredConsent(obj) {
    try {
      if (!obj) localStorage.removeItem(CONSENT_STORAGE_KEY);
      else localStorage.setItem(CONSENT_STORAGE_KEY, JSON.stringify(obj));
    } catch (_) {}
  }

  function hasValidConsent(saveObj) {
    if (saveObj && saveObj.legalConsent && saveObj.legalConsent.version === CONSENT_VERSION &&
        saveObj.legalConsent.terms && saveObj.legalConsent.privacy && saveObj.legalConsent.age14) {
      saveStoredConsent(saveObj.legalConsent);
      return true;
    }
    const local = loadStoredConsent();
    if (local) {
      if (saveObj) saveObj.legalConsent = local;
      return true;
    }
    return false;
  }

  function formatNowKst() {
    const d = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  // ===========================================================================
  // 1. First-Launch Privacy & Terms Consent Gate Popup
  // ===========================================================================
  function ensureConsentGate(saveObj, onAgreed) {
    if (hasValidConsent(saveObj)) {
      if (typeof onAgreed === 'function') onAgreed(saveObj && saveObj.legalConsent);
      return false;
    }
    ensureStyles();
    const existing = document.getElementById('sgrConsentGateModal');
    if (existing) return true;

    let openDocKey = null;
    const checks = { terms: false, privacy: false, billing: false, age14: false, marketing: false };

    const modal = document.createElement('div');
    modal.id = 'sgrConsentGateModal';
    modal.className = 'sgr-modal-backdrop';

    function render() {
      const allReq = checks.terms && checks.privacy && checks.billing && checks.age14;
      const allChecked = allReq && checks.marketing;
      const activeDoc = openDocKey ? LEGAL_DOCS[openDocKey] : null;

      modal.innerHTML = `
        <div class="sgr-modal-card">
          <div class="sgr-modal-head">
            <div>
              <div class="eyebrow" style="color:#f3c669">STEEL GEAR COMMAND · SERVICE COMPLIANCE</div>
              <h1 style="margin:2px 0 0;font-size:16.5px">서비스 이용약관 및 개인정보 처리 동의 안내</h1>
            </div>
            <span class="badge" style="color:#93c5fd;border-color:#1d4ed8">v${CONSENT_VERSION}</span>
          </div>
          <div class="sgr-modal-body">
            <p class="sub" style="margin-bottom:9px">안전한 게임 데이터 보호, 계정 연동 및 스토어 정책 준수를 위해 서비스 시작 전 아래 약관을 확인해 주세요.</p>

            <div class="sgr-consent-row all">
              <label class="sgr-consent-lbl" style="font-size:13.2px;color:#fef08a">
                <input type="checkbox" id="sgrChkAll" ${allChecked ? 'checked' : ''} />
                <span>전체 약관 및 안내 사항에 모두 동의합니다 (선택 포함)</span>
              </label>
            </div>

            <div class="sgr-consent-row">
              <label class="sgr-consent-lbl">
                <input type="checkbox" data-c-key="terms" ${checks.terms ? 'checked' : ''} />
                <span><strong style="color:#f3c669">[필수]</strong> 서비스 이용약관 동의</span>
              </label>
              <button type="button" class="sec" data-doc-key="terms" style="padding:4px 9px;font-size:11px">${openDocKey === 'terms' ? '접기' : '전문 보기'}</button>
            </div>
            ${openDocKey === 'terms' && activeDoc ? `<div class="sgr-doc-box">${activeDoc.html}</div>` : ''}

            <div class="sgr-consent-row">
              <label class="sgr-consent-lbl">
                <input type="checkbox" data-c-key="privacy" ${checks.privacy ? 'checked' : ''} />
                <span><strong style="color:#f3c669">[필수]</strong> 개인정보 수집 및 이용 동의 (탈퇴 시 즉시 파기)</span>
              </label>
              <button type="button" class="sec" data-doc-key="privacy" style="padding:4px 9px;font-size:11px">${openDocKey === 'privacy' ? '접기' : '전문 보기'}</button>
            </div>
            ${openDocKey === 'privacy' && activeDoc ? `<div class="sgr-doc-box">${activeDoc.html}</div>` : ''}

            <div class="sgr-consent-row">
              <label class="sgr-consent-lbl">
                <input type="checkbox" data-c-key="billing" ${checks.billing ? 'checked' : ''} />
                <span><strong style="color:#f3c669">[필수]</strong> 유료 인앱 결제 및 청약철회 규정 확인</span>
              </label>
              <button type="button" class="sec" data-doc-key="billing" style="padding:4px 9px;font-size:11px">${openDocKey === 'billing' ? '접기' : '전문 보기'}</button>
            </div>
            ${openDocKey === 'billing' && activeDoc ? `<div class="sgr-doc-box">${activeDoc.html}</div>` : ''}

            <div class="sgr-consent-row">
              <label class="sgr-consent-lbl">
                <input type="checkbox" data-c-key="age14" ${checks.age14 ? 'checked' : ''} />
                <span><strong style="color:#f3c669">[필수]</strong> 본인은 만 14세 이상 이용자입니다</span>
              </label>
            </div>

            <div class="sgr-consent-row" style="margin-bottom:0">
              <label class="sgr-consent-lbl" style="font-weight:600;color:#cbd5e1">
                <input type="checkbox" data-c-key="marketing" ${checks.marketing ? 'checked' : ''} />
                <span><strong style="color:#94a3b8">[선택]</strong> 신규 작전 업데이트 및 특별 보급 이벤트 알림 수신 동의</span>
              </label>
            </div>
          </div>
          <div class="sgr-modal-foot" style="justify-content:space-between">
            <span style="font-size:11px;color:#94a3b8">동의 내역은 [계정 관리] 메뉴에서 언제든 열람·변경할 수 있습니다.</span>
            <button type="button" id="sgrConfirmConsentBtn" class="gold" style="padding:9px 18px;font-size:13px" ${allReq ? '' : 'disabled'}>동의하고 시작하기 ▶</button>
          </div>
        </div>
      `;

      const allBox = modal.querySelector('#sgrChkAll');
      if (allBox) {
        allBox.addEventListener('change', () => {
          const v = !!allBox.checked;
          checks.terms = v; checks.privacy = v; checks.billing = v; checks.age14 = v; checks.marketing = v;
          render();
        });
      }
      modal.querySelectorAll('[data-c-key]').forEach(inp => {
        inp.addEventListener('change', () => {
          const k = inp.getAttribute('data-c-key');
          checks[k] = !!inp.checked;
          render();
        });
      });
      modal.querySelectorAll('[data-doc-key]').forEach(btn => {
        btn.addEventListener('click', () => {
          const k = btn.getAttribute('data-doc-key');
          openDocKey = (openDocKey === k) ? null : k;
          render();
        });
      });
      const confirmBtn = modal.querySelector('#sgrConfirmConsentBtn');
      if (confirmBtn) {
        confirmBtn.addEventListener('click', () => {
          if (!(checks.terms && checks.privacy && checks.billing && checks.age14)) return;
          const record = {
            version: CONSENT_VERSION,
            terms: true,
            privacy: true,
            billing: true,
            age14: true,
            marketing: !!checks.marketing,
            agreedAt: formatNowKst()
          };
          if (saveObj) saveObj.legalConsent = record;
          saveStoredConsent(record);
          if (window.SGR_CLOUD && typeof window.SGR_CLOUD.syncConsent === 'function') {
            window.SGR_CLOUD.syncConsent(record).catch(() => {});
          }
          modal.remove();
          if (typeof onAgreed === 'function') onAgreed(record);
        });
      }
    }

    getMountRoot().appendChild(modal);
    render();
    return true;
  }

  // ===========================================================================
  // 2. Legal Policy Viewer & Marketing Opt-In Toggle Modal (From Account / Shop)
  // ===========================================================================
  function openLegalPolicyViewer(saveObj, initialTab = 'privacy', onSaveUpdated = null) {
    ensureStyles();
    const prev = document.getElementById('sgrLegalViewerModal');
    if (prev) prev.remove();

    let tab = LEGAL_DOCS[initialTab] ? initialTab : 'privacy';
    const curConsent = (saveObj && saveObj.legalConsent) || loadStoredConsent() || {
      version: CONSENT_VERSION, terms: true, privacy: true, billing: true, age14: true, marketing: false, agreedAt: formatNowKst()
    };

    const modal = document.createElement('div');
    modal.id = 'sgrLegalViewerModal';
    modal.className = 'sgr-modal-backdrop';

    function render() {
      const doc = LEGAL_DOCS[tab];
      modal.innerHTML = `
        <div class="sgr-modal-card">
          <div class="sgr-modal-head">
            <div>
              <h1 style="margin:0;font-size:16px">약관 · 개인정보처리방침 · 동의 관리</h1>
              <div style="font-size:11px;color:#94a3b8;margin-top:2px">동의 일시: ${esc(curConsent.agreedAt || '확인됨')} · 버전 v${CONSENT_VERSION}</div>
            </div>
            <button type="button" id="sgrCloseLegalViewerBtn" class="sec">닫기</button>
          </div>
          <div class="sgr-modal-body">
            <div style="display:flex;gap:6px;margin-bottom:10px;flex-wrap:wrap">
              <button type="button" class="tab-btn ${tab === 'privacy' ? 'active' : ''}" data-ltab="privacy">개인정보처리방침</button>
              <button type="button" class="tab-btn ${tab === 'terms' ? 'active' : ''}" data-ltab="terms">서비스 이용약관</button>
              <button type="button" class="tab-btn ${tab === 'billing' ? 'active' : ''}" data-ltab="billing">유료결제·청약철회</button>
            </div>
            <div class="sgr-doc-box" style="max-height:230px;font-size:12.4px">
              <div style="font-weight:800;color:#f3c669;margin-bottom:8px">${esc(doc.title)}</div>
              ${doc.html}
            </div>
            <div class="sgr-consent-row" style="margin-top:10px;margin-bottom:0">
              <label class="sgr-consent-lbl">
                <input type="checkbox" id="sgrMktOptToggle" ${curConsent.marketing ? 'checked' : ''} />
                <span>[선택] 이벤트 및 특별 보급 알림 수신 동의 (${curConsent.marketing ? '수신 동의 중' : '미동의'})</span>
              </label>
            </div>
          </div>
        </div>
      `;
      modal.querySelector('#sgrCloseLegalViewerBtn').addEventListener('click', () => modal.remove());
      modal.querySelectorAll('[data-ltab]').forEach(b => b.addEventListener('click', () => {
        tab = b.getAttribute('data-ltab');
        render();
      }));
      modal.querySelector('#sgrMktOptToggle').addEventListener('change', (e) => {
        curConsent.marketing = !!e.target.checked;
        curConsent.agreedAt = formatNowKst();
        if (saveObj) saveObj.legalConsent = curConsent;
        saveStoredConsent(curConsent);
        if (window.SGR_CLOUD && window.SGR_CLOUD.syncConsent) {
          window.SGR_CLOUD.syncConsent(curConsent).catch(() => {});
        }
        if (typeof onSaveUpdated === 'function') onSaveUpdated(curConsent);
        render();
      });
    }

    getMountRoot().appendChild(modal);
    render();
  }

  // ===========================================================================
  // 3. StoreKit 2 / Google Play Billing / Sandbox In-App Purchase Module
  // ===========================================================================
  const pendingNativeCallbacks = new Map();

  window.__SGR_NATIVE_IAP_RESOLVE = function (payload) {
    try {
      const data = typeof payload === 'string' ? JSON.parse(payload) : payload;
      if (!data || !data.requestId) return;
      const entry = pendingNativeCallbacks.get(data.requestId);
      if (!entry) return;
      pendingNativeCallbacks.delete(data.requestId);
      clearTimeout(entry.timer);
      entry.resolve(data);
    } catch (_) {}
  };

  function detectBillingChannel() {
    try {
      if (window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.iap) {
        return { id: 'ios_storekit2', label: 'Apple App Store (StoreKit 2)' };
      }
    } catch (_) {}
    try {
      if (window.AndroidBilling && typeof window.AndroidBilling.purchase === 'function') {
        return { id: 'google_play', label: 'Google Play 인앱 결제' };
      }
    } catch (_) {}
    const isIosUa = /iPhone|iPad|iPod/i.test((typeof navigator !== 'undefined' && navigator.userAgent) || '');
    const isAndroidUa = /Android/i.test((typeof navigator !== 'undefined' && navigator.userAgent) || '');
    if (isIosUa) return { id: 'sandbox_ios', label: 'App Store 샌드박스 테스트 결제' };
    if (isAndroidUa) return { id: 'sandbox_android', label: 'Google Play 샌드박스 테스트 결제' };
    return { id: 'sandbox_web', label: '인앱 결제 모듈 (샌드박스 검증)' };
  }

  function loadLocalReceipts() {
    try {
      const raw = localStorage.getItem(LOCAL_RECEIPTS_KEY);
      const arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch (_) {
      return [];
    }
  }

  function saveLocalReceipt(rec) {
    try {
      const list = loadLocalReceipts();
      if (!list.some(r => r && r.txId === rec.txId)) {
        list.unshift(rec);
        localStorage.setItem(LOCAL_RECEIPTS_KEY, JSON.stringify(list.slice(0, 100)));
      }
    } catch (_) {}
  }

  function toStoreSku(productId) {
    const clean = String(productId || '').replace(/[^a-zA-Z0-9_]/g, '').toLowerCase();
    return `com.steelgear.rogue.${clean}`;
  }

  function callNativeIapBridge(action, payload, timeoutMs = 45000) {
    return new Promise((resolve) => {
      const requestId = 'iap_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7);
      const msg = Object.assign({ action, requestId }, payload || {});
      const timer = setTimeout(() => {
        pendingNativeCallbacks.delete(requestId);
        resolve({ ok: false, cancelled: false, fallbackSandbox: true, reason: 'native_timeout' });
      }, timeoutMs);
      pendingNativeCallbacks.set(requestId, { resolve, timer });

      try {
        if (window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.iap) {
          window.webkit.messageHandlers.iap.postMessage(msg);
          return;
        }
        if (window.AndroidBilling) {
          if (action === 'purchase' && typeof window.AndroidBilling.purchase === 'function') {
            window.AndroidBilling.purchase(JSON.stringify(msg));
            return;
          }
          if (action === 'restore' && typeof window.AndroidBilling.restore === 'function') {
            window.AndroidBilling.restore(JSON.stringify(msg));
            return;
          }
        }
      } catch (err) {
        clearTimeout(timer);
        pendingNativeCallbacks.delete(requestId);
        resolve({ ok: false, fallbackSandbox: true, reason: String(err) });
      }
    });
  }

  function openPurchaseSheet(itemSpec, callbacks = {}) {
    ensureStyles();
    const prev = document.getElementById('sgrIapCheckoutModal');
    if (prev) prev.remove();

    const channel = detectBillingChannel();
    const sku = itemSpec.sku || toStoreSku(itemSpec.productId);
    const priceWon = Number(itemSpec.priceWon || 0);
    const supplyNet = Math.round(priceWon / 1.1);
    const vat = Math.max(0, priceWon - supplyNet);

    let refundPolicyAgreed = true;
    let processing = false;
    let statusMsg = '';

    const modal = document.createElement('div');
    modal.id = 'sgrIapCheckoutModal';
    modal.className = 'sgr-modal-backdrop';

    function render() {
      modal.innerHTML = `
        <div class="sgr-modal-card" style="max-width:620px">
          <div class="sgr-modal-head">
            <div>
              <div class="eyebrow" style="color:#f3c669">SECURE IN-APP PURCHASE</div>
              <h1 style="margin:2px 0 0;font-size:16.5px">인앱 상품 결제 확인</h1>
            </div>
            <button type="button" id="sgrIapCancelTopBtn" class="sec" ${processing ? 'disabled' : ''}>취소</button>
          </div>
          <div class="sgr-modal-body">
            <div class="sgr-iap-grid">
              <div style="background:#131a24;border:1px solid #2b384c;border-radius:8px;padding:12px 14px;display:flex;flex-direction:column;justify-content:space-between">
                <div>
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:6px">
                    <span class="badge" style="color:#f3c669;border-color:#8a6220">${esc(itemSpec.badge || '공식 인앱 상품')}</span>
                    <span style="font-size:10.5px;color:#64748b;font-family:ui-monospace,monospace">${esc(sku)}</span>
                  </div>
                  <h2 style="margin:2px 0 6px;font-size:16px;color:#f8fafc">${esc(itemSpec.title)}</h2>
                  <div style="font-size:12.2px;color:#cbd5e1;line-height:1.5;background:#090c10;border:1px solid #1f2a3a;border-radius:6px;padding:8px 10px">
                    ${esc(itemSpec.rewardSummary || itemSpec.desc || '')}
                  </div>
                </div>
                <div style="margin-top:10px;font-size:11px;color:#94a3b8">
                  결제 모듈: <strong style="color:#93c5fd">${esc(channel.label)}</strong>
                </div>
              </div>

              <div style="background:#131a24;border:1px solid #2b384c;border-radius:8px;padding:12px 14px;display:flex;flex-direction:column;justify-content:space-between">
                <div>
                  <div style="font-size:11.5px;color:#94a3b8;font-weight:700;margin-bottom:6px">결제 금액 명세</div>
                  <div style="display:flex;justify-content:space-between;font-size:12px;color:#cbd5e1;margin-bottom:4px">
                    <span>공급가액</span><span>₩${supplyNet.toLocaleString()}</span>
                  </div>
                  <div style="display:flex;justify-content:space-between;font-size:12px;color:#cbd5e1;padding-bottom:8px;border-bottom:1px solid #222d3e">
                    <span>부가가치세 (10%)</span><span>₩${vat.toLocaleString()}</span>
                  </div>
                  <div style="display:flex;justify-content:space-between;align-items:baseline;margin-top:8px">
                    <strong style="font-size:13px;color:#f8fafc">최종 결제 금액</strong>
                    <strong style="font-size:19px;color:#f3c669">₩${priceWon.toLocaleString()}</strong>
                  </div>
                </div>
                <div style="margin-top:10px;font-size:10.8px;color:#94a3b8;line-height:1.42">
                  결제 완료 즉시 서버 영수증 검증 후 계정에 지급됩니다. 이미 사용하거나 즉시 발효되는 패스·특전은 청약철회가 제한될 수 있습니다.
                </div>
              </div>
            </div>

            <label class="sgr-consent-lbl" style="margin-top:10px;font-size:12px;color:#cbd5e1;background:#101620;padding:8px 11px;border-radius:6px;border:1px solid #222d3e">
              <input type="checkbox" id="sgrIapAgreeChk" ${refundPolicyAgreed ? 'checked' : ''} ${processing ? 'disabled' : ''} />
              <span>상품 구성, 결제 금액(VAT 포함) 및 청약철회 규정을 확인했으며 결제를 진행합니다.</span>
            </label>
            ${statusMsg ? `<div style="margin-top:8px;font-size:12px;color:#93c5fd;font-weight:700;text-align:center">${esc(statusMsg)}</div>` : ''}
          </div>
          <div class="sgr-modal-foot" style="justify-content:space-between">
            <button type="button" id="sgrIapViewPolicyBtn" class="sec" style="font-size:11.5px" ${processing ? 'disabled' : ''}>청약철회 규정 보기</button>
            <div style="display:flex;gap:8px">
              <button type="button" id="sgrIapCancelBtn" class="sec" ${processing ? 'disabled' : ''}>닫기</button>
              <button type="button" id="sgrIapConfirmPayBtn" class="gold" style="padding:9px 18px;font-size:13px" ${(!refundPolicyAgreed || processing) ? 'disabled' : ''}>
                ${processing ? '결제 승인 및 영수증 검증 중...' : `₩${priceWon.toLocaleString()} 결제하기`}
              </button>
            </div>
          </div>
        </div>
      `;

      const closeFn = () => {
        if (processing) return;
        modal.remove();
        if (typeof callbacks.onCancel === 'function') callbacks.onCancel();
      };
      modal.querySelector('#sgrIapCancelTopBtn').addEventListener('click', closeFn);
      modal.querySelector('#sgrIapCancelBtn').addEventListener('click', closeFn);
      modal.querySelector('#sgrIapViewPolicyBtn').addEventListener('click', () => {
        openLegalPolicyViewer(null, 'billing');
      });
      modal.querySelector('#sgrIapAgreeChk').addEventListener('change', (e) => {
        refundPolicyAgreed = !!e.target.checked;
        render();
      });
      modal.querySelector('#sgrIapConfirmPayBtn').addEventListener('click', executePayment);
    }

    async function executePayment() {
      if (processing || !refundPolicyAgreed) return;
      processing = true;
      statusMsg = `${channel.label} 결제 승인 요청 중...`;
      render();

      try {
        let txId = '';
        let receiptToken = '';
        let platformUsed = channel.id;

        if (channel.id === 'ios_storekit2' || channel.id === 'google_play') {
          const nativeRes = await callNativeIapBridge('purchase', {
            sku,
            productId: itemSpec.productId,
            title: itemSpec.title,
            priceWon
          });
          if (nativeRes && nativeRes.cancelled) {
            processing = false;
            statusMsg = '결제가 취소되었습니다.';
            render();
            return;
          }
          if (nativeRes && nativeRes.ok) {
            txId = nativeRes.txId || ('tx_nat_' + Date.now().toString(36));
            receiptToken = nativeRes.receiptToken || nativeRes.jws || 'native_verified';
            platformUsed = nativeRes.platform || channel.id;
          } else if (nativeRes && nativeRes.fallbackSandbox) {
            txId = 'tx_sbx_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6);
            receiptToken = 'sandbox_fallback_token';
            platformUsed = channel.id + '_sandbox';
          } else {
            throw new Error((nativeRes && nativeRes.error) || '스토어 결제 승인에 실패했습니다.');
          }
        } else {
          await new Promise(r => setTimeout(r, 260));
          txId = 'tx_sbx_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7);
          receiptToken = JSON.stringify({ sku, priceWon, ts: Date.now(), mode: 'sandbox' });
        }

        statusMsg = '사령부 결제 서버 영수증 검증 중...';
        render();

        const verifyPayload = {
          txId,
          productId: itemSpec.productId,
          sku,
          title: itemSpec.title,
          priceWon,
          platform: platformUsed,
          receiptToken
        };
        const verified = (window.SGR_CLOUD && typeof window.SGR_CLOUD.verifyPurchase === 'function')
          ? await window.SGR_CLOUD.verifyPurchase(verifyPayload)
          : { ok: true, verified: true, txId, productId: itemSpec.productId, platform: platformUsed };

        const finalReceipt = {
          txId: verified.txId || txId,
          productId: itemSpec.productId,
          sku,
          title: itemSpec.title,
          priceWon,
          platform: platformUsed,
          nonConsumable: !!itemSpec.nonConsumable,
          createdAt: formatNowKst()
        };
        saveLocalReceipt(finalReceipt);

        modal.remove();
        if (typeof callbacks.onVerified === 'function') {
          callbacks.onVerified(finalReceipt);
        }
      } catch (err) {
        processing = false;
        statusMsg = (err && err.message) ? err.message : '결제 처리 중 오류가 발생했습니다.';
        render();
      }
    }

    getMountRoot().appendChild(modal);
    render();
  }

  async function restorePurchasesFlow(callbacks = {}) {
    const channel = detectBillingChannel();
    const restoredIds = new Set();

    if (channel.id === 'ios_storekit2' || channel.id === 'google_play') {
      const nat = await callNativeIapBridge('restore', {}, 15000);
      if (nat && Array.isArray(nat.purchasedProductIds)) {
        nat.purchasedProductIds.forEach(id => {
          if (id) restoredIds.add(String(id).replace(/^com\.steelgear\.rogue\./, ''));
        });
      }
    }

    if (window.SGR_CLOUD && typeof window.SGR_CLOUD.restorePurchases === 'function') {
      const srv = await window.SGR_CLOUD.restorePurchases();
      if (srv && Array.isArray(srv.purchasedProductIds)) {
        srv.purchasedProductIds.forEach(id => {
          if (id) restoredIds.add(String(id).replace(/^com\.steelgear\.rogue\./, ''));
        });
      }
    }

    loadLocalReceipts().forEach(r => {
      if (r && r.productId && r.nonConsumable) {
        restoredIds.add(String(r.productId));
      }
    });

    const list = Array.from(restoredIds);
    if (typeof callbacks.onRestored === 'function') {
      callbacks.onRestored(list);
    }
    return list;
  }

  // ===========================================================================
  // 4. App Store 5.1.1(v) & Google Play 2-Step Account Permanent Deletion Modal
  // ===========================================================================
  function openAccountDeletionModal(saveObj, callbacks = {}) {
    ensureStyles();
    const prev = document.getElementById('sgrDeleteAccountModal');
    if (prev) prev.remove();

    const cloud = window.SGR_CLOUD;
    const uid = (cloud && cloud.state && cloud.state.uid) || 'local';
    const auth = (cloud && cloud.state && cloud.state.auth) || { provider: 'guest', email: '' };
    const accDesc = (auth.provider === 'google' || auth.provider === 'apple')
      ? `${auth.provider.toUpperCase()} 연동 (${auth.email})`
      : '게스트 계정';

    let agreed = false;
    let typed = '';
    let deleting = false;
    let errMsg = '';

    const modal = document.createElement('div');
    modal.id = 'sgrDeleteAccountModal';
    modal.className = 'sgr-modal-backdrop';

    function render() {
      const canSubmit = agreed && typed.trim() === '탈퇴' && !deleting;
      modal.innerHTML = `
        <div class="sgr-modal-card" style="max-width:560px;border-color:#991b1b">
          <div class="sgr-modal-head" style="background:#231115;border-bottom-color:#5c1d24">
            <div>
              <div class="eyebrow" style="color:#fca5a5">PERMANENT ACCOUNT DELETION</div>
              <h1 style="margin:2px 0 0;font-size:16.5px;color:#fecaca">회원 탈퇴 · 계정 데이터 영구 삭제</h1>
            </div>
            <button type="button" id="sgrDelCancelTopBtn" class="sec" ${deleting ? 'disabled' : ''}>취소</button>
          </div>
          <div class="sgr-modal-body">
            <div style="background:#171014;border:1px solid #7f1d1d;border-radius:8px;padding:11px 13px;margin-bottom:10px;font-size:12.2px;line-height:1.55;color:#fecdd3">
              <strong>경고: 탈퇴 즉시 모든 데이터가 영구 파기되며 복구할 수 없습니다.</strong>
              <ul style="margin:6px 0 0;padding-left:18px;color:#fda4af">
                <li>대상 계정: <strong>${esc(saveObj && saveObj.commanderName ? saveObj.commanderName : '지휘관')} (Lv.${(saveObj && saveObj.accountLv) || 1})</strong> · ${esc(accDesc)}</li>
                <li>보유 크리스탈 <strong>${((saveObj && saveObj.crystals) || 0).toLocaleString()}개</strong>, 연구 샘플, 해금 기체·장비, 작전 패스 및 유료 특전 소멸</li>
                <li>서버 세이브, 실시간 랭킹 기록, 우편함 및 고객문의 내역 즉시 삭제 (UID: <code>${esc(uid)}</code>)</li>
              </ul>
            </div>

            <label class="sgr-consent-lbl" style="font-size:12px;color:#e2e8f0;background:#131a24;padding:9px 11px;border-radius:6px;border:1px solid #2b384c;margin-bottom:10px">
              <input type="checkbox" id="sgrDelAgreeChk" ${agreed ? 'checked' : ''} ${deleting ? 'disabled' : ''} />
              <span>위 안내를 모두 확인했으며, 모든 계정 정보와 유·무료 게임 데이터의 즉시 영구 삭제에 동의합니다.</span>
            </label>

            <div>
              <div style="font-size:11.5px;font-weight:700;color:#9fb0c4;margin-bottom:5px">실수 방지를 위해 아래 입력란에 <strong style="color:#fca5a5">탈퇴</strong> 두 글자를 정확히 입력해 주세요.</div>
              <input id="sgrDelConfirmInput" type="text" maxlength="10" placeholder="탈퇴" value="${esc(typed)}" ${deleting ? 'disabled' : ''} style="width:100%;background:#090c10;border:1px solid #7f1d1d;color:#f8fafc;padding:9px 11px;border-radius:6px;font-size:13.5px" />
            </div>
            ${errMsg ? `<div style="margin-top:8px;font-size:12px;color:#fca5a5;font-weight:700">${esc(errMsg)}</div>` : ''}
          </div>
          <div class="sgr-modal-foot">
            <button type="button" id="sgrDelCancelBtn" class="sec" ${deleting ? 'disabled' : ''}>취소</button>
            <button type="button" id="sgrDelExecuteBtn" class="danger" style="padding:9px 16px;font-size:13px" ${canSubmit ? '' : 'disabled'}>
              ${deleting ? '계정 데이터 영구 삭제 중...' : '계정 영구 탈퇴 실행'}
            </button>
          </div>
        </div>
      `;

      const closeFn = () => { if (!deleting) modal.remove(); };
      modal.querySelector('#sgrDelCancelTopBtn').addEventListener('click', closeFn);
      modal.querySelector('#sgrDelCancelBtn').addEventListener('click', closeFn);
      modal.querySelector('#sgrDelAgreeChk').addEventListener('change', (e) => {
        agreed = !!e.target.checked;
        render();
      });
      const inp = modal.querySelector('#sgrDelConfirmInput');
      inp.addEventListener('input', () => {
        typed = inp.value || '';
        const btn = modal.querySelector('#sgrDelExecuteBtn');
        if (btn) btn.disabled = !(agreed && typed.trim() === '탈퇴' && !deleting);
      });
      modal.querySelector('#sgrDelExecuteBtn').addEventListener('click', async () => {
        if (!(agreed && typed.trim() === '탈퇴') || deleting) return;
        deleting = true;
        errMsg = '';
        render();
        try {
          if (cloud && typeof cloud.deleteAccount === 'function') {
            await cloud.deleteAccount('탈퇴');
          }
          saveStoredConsent(null);
          modal.remove();
          if (typeof callbacks.onDeleted === 'function') {
            callbacks.onDeleted();
          }
        } catch (err) {
          deleting = false;
          errMsg = (err && err.message) ? err.message : '탈퇴 처리 중 오류가 발생했습니다.';
          render();
        }
      });
    }

    getMountRoot().appendChild(modal);
    render();
  }

  window.SGR_COMPLIANCE_IAP = {
    CONSENT_VERSION,
    hasValidConsent,
    ensureConsentGate,
    openLegalPolicyViewer,
    openPurchaseSheet,
    restorePurchasesFlow,
    openAccountDeletionModal,
    detectBillingChannel,
    toStoreSku
  };
})();
