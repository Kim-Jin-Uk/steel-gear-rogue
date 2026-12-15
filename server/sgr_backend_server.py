#!/usr/bin/env python3
"""
Steel Gear Rogue — Live Game & Admin Backend Server (REST API + SQLite + Static Host)
-------------------------------------------------------------------------------------
Player Endpoints:
  - GET  /api/health                : Server status & DB stats
  - GET  /api/config                : Live game balance config (Lv.30 cap, XP curve, shop packs)
  - GET  /api/bootstrap?uid=<uid>   : Combined config + save + rankings + server mail + auth + ban status
  - GET  /api/save?uid=<uid>        : Load player cloud save + ban status
  - POST /api/save                  : Persist player cloud save + optional ranking snapshot (rejects if banned)
  - GET  /api/rankings              : Live global rankings (power, endless, progress, raid)
  - POST /api/rankings              : Upsert player ranking entry
  - GET  /api/mailbox?uid=<uid>     : Fetch unclaimed server mail rewards (materializes global broadcasts)
  - POST /api/mailbox/claim         : Mark server mail IDs claimed
  - POST /api/auth/login            : Google Email / Apple Login, guest account linking, or account switch
  - POST /api/auth/logout           : Sign out notice (client rotates to new guest UID)
  - GET  /api/inquiries?uid=<uid>   : List player's submitted customer inquiries & admin replies
  - POST /api/inquiries             : Submit bug report, suggestion, account/payment inquiry, or ban appeal

Admin Console & Endpoints (/admin -> admin.html):
  - GET  /api/admin/overview        : Dashboard KPIs, users list, inquiries list, reward history
  - GET  /api/admin/inquiries       : Filtered inquiries list
  - POST /api/admin/inquiries/reply : Reply to inquiry + optional compensation mail attachment
  - GET  /api/admin/users           : Enriched user directory & search
  - POST /api/admin/users/ban       : Ban (timed or permanent) or unban a specific user
  - POST /api/admin/rewards/preview : Preview matched recipients for individual / all / conditional expression
  - POST /api/admin/rewards/send    : Dispatch server mail rewards (individual / all / conditional expression)
"""
import ast
import base64
import datetime
import json
import os
import re
import sqlite3
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
import uuid
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

REPO_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
DATA_DIR = os.path.join(os.path.dirname(__file__), 'data')
os.makedirs(DATA_DIR, exist_ok=True)
SGR_ENV = os.environ.get('SGR_ENV', 'development').strip().lower()
IS_PRODUCTION = SGR_ENV == 'production'
DB_PATH = os.environ.get('SGR_DB_PATH', os.path.join(DATA_DIR, 'sgr_server.sqlite3'))
os.makedirs(os.path.dirname(os.path.abspath(DB_PATH)), exist_ok=True)
DEFAULT_DEV_ADMIN_KEY = 'sgr-admin-2026'
ADMIN_KEY = os.environ.get('SGR_ADMIN_KEY', DEFAULT_DEV_ADMIN_KEY).strip()
ALLOWED_ORIGINS = [
    o.strip().rstrip('/')
    for o in os.environ.get('SGR_ALLOWED_ORIGINS', '').split(',')
    if o.strip()
]
ALLOW_SANDBOX_IAP = os.environ.get('SGR_ALLOW_SANDBOX_IAP', '0' if IS_PRODUCTION else '1').strip() in ('1', 'true', 'yes')
APPLE_BUNDLE_ID = os.environ.get('APPLE_BUNDLE_ID', 'com.steelgear.rogue').strip()
GOOGLE_PLAY_PACKAGE_NAME = os.environ.get('GOOGLE_PLAY_PACKAGE_NAME', 'com.steelgear.rogue').strip()
GOOGLE_PLAY_ACCESS_TOKEN = os.environ.get('GOOGLE_PLAY_ACCESS_TOKEN', '').strip()

LIVE_GAME_CONFIG = {
    'version': '2026.5-live',
    'maxIngameLevel': 30,
    'xpCurve': {
        'base': 52,
        'linear': 28,
        'powExp': 1.55,
        'powMult': 8.5,
    },
    'bgmDefaultVolume': 0.85,
    'firstBuyPacks': [
        {
            'id': 'fb_starter',
            'title': '신임 지휘관 출격 패키지',
            'badge': '초회 400% 효율',
            'priceWon': 1500,
            'crystals': 1800,
            'samples': 2000,
            'blueprints': 25,
            'tickets': 0,
            'bonusSPlusWeapon': True,
            'desc': '크리스탈 1,800 + S+ 전용 주무기 즉시 지급 + 샘플 2,000 + 설계도 25',
        },
        {
            'id': 'fb_supply',
            'title': '전술 보급 돌파 패키지',
            'badge': '초회 350% 효율',
            'priceWon': 5900,
            'crystals': 6800,
            'samples': 8000,
            'blueprints': 90,
            'tickets': 1,
            'desc': '크리스탈 6,800 + S+ 장비 선택권 1매 + 샘플 8,000 + 설계도 90',
        },
        {
            'id': 'fb_booster',
            'title': '영구 사령부 증폭 패키지',
            'badge': '영구 특전 + 보석',
            'priceWon': 9900,
            'crystals': 11000,
            'samples': 12000,
            'blueprints': 120,
            'tickets': 1,
            'booster': True,
            'desc': '영구 출격 샘플·계정XP +30% + 크리스탈 11,000 + S+ 선택권 1매',
        },
        {
            'id': 'fb_arsenal',
            'title': '결전 병기창 마스터 팩',
            'badge': '초회 330% 효율',
            'priceWon': 29000,
            'crystals': 36000,
            'samples': 35000,
            'blueprints': 320,
            'tickets': 2,
            'desc': '크리스탈 36,000 + S+ 장비 선택권 2매 + 샘플 35,000 + 설계도 320',
        },
    ],
    'regularCrystalPacks': [
        {'id': 'gem_3300', 'title': '소형 크리스탈 보급함', 'priceWon': 3300, 'crystals': 1800, 'bonusText': '상시 표준 보급'},
        {'id': 'gem_11000', 'title': '전술 크리스탈 컨테이너', 'priceWon': 11000, 'crystals': 6500, 'bonusText': '+8% 보너스 포함'},
        {'id': 'gem_33000', 'title': '군단 크리스탈 금고', 'priceWon': 33000, 'crystals': 21000, 'bonusText': '+16% 보너스 포함'},
        {'id': 'gem_99000', 'title': '사령부 전략 크리스탈 트럭', 'priceWon': 99000, 'crystals': 68000, 'bonusText': '+26% 보너스 포함'},
    ],
}

NPC_COMMANDERS = [
    ('npc_valkyrie', '발키리_01', '오메가 세라핌', 9420, 60, 1490, 98400, 1485000),
    ('npc_kaiser', '강철의카이저', '크로노스 타이탄', 8860, 60, 1340, 86200, 1290000),
    ('npc_bluewyrm', '청룡사령관', '아스트랄 드래곤', 8390, 58, 1255, 79500, 1142000),
    ('npc_nemesis', '네메시스헌터', '네메시스 프라임', 7240, 55, 1120, 68400, 938000),
    ('npc_aegis', '이지스수호자', '이지스 팔라딘', 6580, 51, 985, 57100, 785000),
    ('npc_phantom', '팬텀제로', '스텔스 팬텀', 5940, 47, 910, 51200, 664000),
    ('npc_crimson', '크림슨샤크', '크림슨 샤크', 5280, 42, 825, 43900, 542000),
    ('npc_goliath', '골리앗함장', '골리앗 캐리어', 4690, 38, 740, 37800, 438000),
    ('npc_rhino', '라이노선봉대', '라이노 배스천', 3850, 31, 615, 29400, 315000),
    ('npc_vanguard', '선봉기갑병', 'SGR-00 뱅가드', 2640, 22, 430, 18200, 174000),
]


def now_ms() -> int:
    return int(time.time() * 1000)


def now_str() -> str:
    return datetime.datetime.now().strftime('%Y-%m-%d %H:%M')


def get_db() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH, timeout=10)
    conn.row_factory = sqlite3.Row
    conn.execute('PRAGMA journal_mode=WAL;')
    conn.execute('PRAGMA synchronous=NORMAL;')
    conn.execute('PRAGMA foreign_keys=ON;')
    conn.execute('PRAGMA busy_timeout=5000;')
    return conn


def init_db() -> None:
    conn = get_db()
    with conn:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS users (
                uid TEXT PRIMARY KEY,
                commander_name TEXT,
                save_json TEXT NOT NULL,
                updated_at INTEGER NOT NULL,
                auth_provider TEXT NOT NULL DEFAULT 'guest',
                email TEXT NOT NULL DEFAULT '',
                oauth_sub TEXT NOT NULL DEFAULT '',
                banned INTEGER NOT NULL DEFAULT 0,
                ban_reason TEXT NOT NULL DEFAULT '',
                ban_until INTEGER NOT NULL DEFAULT 0,
                created_at INTEGER NOT NULL DEFAULT 0,
                last_login_at INTEGER NOT NULL DEFAULT 0
            );
            CREATE TABLE IF NOT EXISTS rankings (
                uid TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                ch TEXT NOT NULL,
                power INTEGER NOT NULL DEFAULT 0,
                stars INTEGER NOT NULL DEFAULT 0,
                endless_sec INTEGER NOT NULL DEFAULT 0,
                endless_score INTEGER NOT NULL DEFAULT 0,
                raid_damage INTEGER NOT NULL DEFAULT 0,
                updated_at INTEGER NOT NULL
            );
            CREATE TABLE IF NOT EXISTS server_mail (
                mail_id TEXT PRIMARY KEY,
                uid TEXT NOT NULL,
                title TEXT NOT NULL,
                body TEXT NOT NULL,
                sent_at TEXT NOT NULL,
                rewards_json TEXT NOT NULL,
                claimed INTEGER NOT NULL DEFAULT 0
            );
            CREATE INDEX IF NOT EXISTS idx_mail_uid ON server_mail(uid, claimed);

            CREATE TABLE IF NOT EXISTS auth_accounts (
                account_key TEXT PRIMARY KEY,
                provider TEXT NOT NULL,
                email TEXT NOT NULL,
                display_name TEXT NOT NULL DEFAULT '',
                oauth_sub TEXT NOT NULL DEFAULT '',
                uid TEXT NOT NULL,
                created_at INTEGER NOT NULL,
                last_login_at INTEGER NOT NULL
            );
            CREATE INDEX IF NOT EXISTS idx_auth_uid ON auth_accounts(uid);

            CREATE TABLE IF NOT EXISTS inquiries (
                inquiry_id TEXT PRIMARY KEY,
                uid TEXT NOT NULL,
                commander_name TEXT NOT NULL,
                email TEXT NOT NULL DEFAULT '',
                provider TEXT NOT NULL DEFAULT 'guest',
                category TEXT NOT NULL,
                title TEXT NOT NULL,
                content TEXT NOT NULL,
                client_meta TEXT NOT NULL DEFAULT '',
                status TEXT NOT NULL DEFAULT 'pending',
                admin_reply TEXT NOT NULL DEFAULT '',
                replied_at TEXT NOT NULL DEFAULT '',
                reward_json TEXT NOT NULL DEFAULT '{}',
                created_at TEXT NOT NULL,
                created_ms INTEGER NOT NULL
            );
            CREATE INDEX IF NOT EXISTS idx_inquiries_uid ON inquiries(uid, created_ms DESC);
            CREATE INDEX IF NOT EXISTS idx_inquiries_status ON inquiries(status, created_ms DESC);

            CREATE TABLE IF NOT EXISTS reward_broadcasts (
                broadcast_id TEXT PRIMARY KEY,
                mode TEXT NOT NULL,
                target_summary TEXT NOT NULL DEFAULT '',
                condition_expr TEXT NOT NULL DEFAULT '',
                title TEXT NOT NULL,
                body TEXT NOT NULL,
                sent_at TEXT NOT NULL,
                rewards_json TEXT NOT NULL,
                recipient_count INTEGER NOT NULL DEFAULT 0,
                created_ms INTEGER NOT NULL
            );

            CREATE TABLE IF NOT EXISTS user_consents (
                uid TEXT PRIMARY KEY,
                consent_version TEXT NOT NULL,
                terms_agreed INTEGER NOT NULL DEFAULT 1,
                privacy_agreed INTEGER NOT NULL DEFAULT 1,
                age14_agreed INTEGER NOT NULL DEFAULT 1,
                marketing_agreed INTEGER NOT NULL DEFAULT 0,
                agreed_at TEXT NOT NULL,
                updated_ms INTEGER NOT NULL
            );

            CREATE TABLE IF NOT EXISTS billing_receipts (
                tx_id TEXT PRIMARY KEY,
                uid TEXT NOT NULL,
                product_id TEXT NOT NULL,
                sku TEXT NOT NULL DEFAULT '',
                title TEXT NOT NULL DEFAULT '',
                price_won INTEGER NOT NULL DEFAULT 0,
                platform TEXT NOT NULL DEFAULT 'web',
                receipt_token TEXT NOT NULL DEFAULT '',
                status TEXT NOT NULL DEFAULT 'verified',
                created_at TEXT NOT NULL,
                created_ms INTEGER NOT NULL
            );
            CREATE INDEX IF NOT EXISTS idx_billing_uid ON billing_receipts(uid, created_ms DESC);

            CREATE TABLE IF NOT EXISTS sanction_logs (
                log_id TEXT PRIMARY KEY,
                uid TEXT NOT NULL,
                commander_name TEXT NOT NULL DEFAULT '',
                policy_code TEXT NOT NULL DEFAULT 'CUSTOM',
                action TEXT NOT NULL,
                duration_hours REAL NOT NULL DEFAULT 0,
                reason TEXT NOT NULL DEFAULT '',
                remove_ranking INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL,
                created_ms INTEGER NOT NULL
            );
            CREATE INDEX IF NOT EXISTS idx_sanction_uid ON sanction_logs(uid, created_ms DESC);
            """
        )
        # Auto-migrate existing users table if created by an older version
        existing_cols = {r['name'] for r in conn.execute('PRAGMA table_info(users)').fetchall()}
        migrations = [
            ('auth_provider', "TEXT NOT NULL DEFAULT 'guest'"),
            ('email', "TEXT NOT NULL DEFAULT ''"),
            ('oauth_sub', "TEXT NOT NULL DEFAULT ''"),
            ('banned', 'INTEGER NOT NULL DEFAULT 0'),
            ('ban_reason', "TEXT NOT NULL DEFAULT ''"),
            ('ban_until', 'INTEGER NOT NULL DEFAULT 0'),
            ('created_at', 'INTEGER NOT NULL DEFAULT 0'),
            ('last_login_at', 'INTEGER NOT NULL DEFAULT 0'),
        ]
        for col_name, col_def in migrations:
            if col_name not in existing_cols:
                conn.execute(f'ALTER TABLE users ADD COLUMN {col_name} {col_def}')

        ts = now_ms()
        for uid, name, ch, power, stars, esec, escore, rscore in NPC_COMMANDERS:
            conn.execute(
                """
                INSERT OR IGNORE INTO rankings (uid, name, ch, power, stars, endless_sec, endless_score, raid_damage, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (uid, name, ch, power, stars, esec, escore, rscore, ts),
            )
    conn.close()


SANCTION_POLICIES = [
    {
        'code': 'POL_01_WARN',
        'level': '1단계 · 경고',
        'title': '비매너 닉네임 및 경미한 운영정책 위반',
        'action': 'warn',
        'durationHours': 0,
        'removeRanking': False,
        'defaultReason': '운영정책 제11조 위반(불건전 닉네임/비매너 행위) 1차 경고 조치 — 재발 시 이용 제한이 적용됩니다.',
        'desc': '계정 접속은 유지하되 인게임 우편으로 공식 경고장을 즉시 발송하고 제재 이력을 기록합니다.',
    },
    {
        'code': 'POL_02_RANK_STRIP',
        'level': '2단계 · 랭킹 박탈',
        'title': '비정상 전투 기록 · 버그성 웨이브/레이드 악용(초범)',
        'action': 'rank_strip',
        'durationHours': 0,
        'removeRanking': True,
        'defaultReason': '비정상 전투 기록 탐지에 따른 주간 서버 랭킹·레이드 기록 말소 조치',
        'desc': '게임 플레이는 허용하되 서버 랭킹 및 레이드 순위판에서 해당 캐릭터 기록을 즉시 말소합니다.',
    },
    {
        'code': 'POL_03_ABUSE_3D',
        'level': '3단계 · 단기 정지(3일)',
        'title': '버그 반복 악용 · 비인가 자동화(매크로) 프로그램 사용',
        'action': 'ban',
        'durationHours': 72,
        'removeRanking': True,
        'defaultReason': '버그 악용 및 비인가 자동화 프로그램 탐지 (72시간 접속 제한 및 랭킹 제외)',
        'desc': '72시간(3일) 동안 게임 접속을 차단하고 랭킹 기록을 삭제합니다. 기간 만료 시 자동 해제됩니다.',
    },
    {
        'code': 'POL_04_REFUND_30D',
        'level': '4단계 · 장기 정지(30일)',
        'title': '마켓 결제·청약철회 악용 (재화 소모 후 비정상 환불)',
        'action': 'ban',
        'durationHours': 720,
        'removeRanking': True,
        'defaultReason': '유료 재화 사용 후 비정상 스토어 환불 악용 (부당 이득 회수 전까지 30일 이용 제한)',
        'desc': '30일간 계정 접속 및 상점 이용을 정지하며 고객센터 소명·회수 완료 시 해제할 수 있습니다.',
    },
    {
        'code': 'POL_05_HACK_PERM',
        'level': '5단계 · 영구 정지',
        'title': '클라이언트·메모리·세이브 데이터 변조 및 결제 영수증 위조',
        'action': 'ban',
        'durationHours': 0,
        'removeRanking': True,
        'defaultReason': '클라이언트 데이터/재화 수치 불법 변조 및 운영정책 중대 위반 (영구 이용 제한)',
        'desc': '계정 접속을 영구 차단하고 모든 서버 랭킹에서 영구 제외합니다.',
    },
]


def sanitize_rewards(raw: dict) -> dict:
    if not isinstance(raw, dict):
        return {}
    out = {}
    for k in ('crystals', 'samples', 'blueprints', 'tickets', 'raidCores', 'urppWeapon'):
        try:
            v = int(raw.get(k, 0) or 0)
        except (ValueError, TypeError):
            v = 0
        if v > 0:
            out[k] = min(v, 99999999)
    for bk in ('speedBoost', 'battlePass'):
        if bool(raw.get(bk)):
            out[bk] = True
    return out


def has_any_reward(rw: dict) -> bool:
    if not rw:
        return False
    for k, v in rw.items():
        if k in ('speedBoost', 'battlePass') and bool(v):
            return True
        try:
            if int(v or 0) > 0:
                return True
        except (ValueError, TypeError):
            pass
    return False


def evaluate_ban_state(conn: sqlite3.Connection, uid: str) -> dict:
    if not uid:
        return {'banned': False, 'reason': '', 'banUntil': 0, 'permanent': False}
    row = conn.execute(
        'SELECT banned, ban_reason, ban_until FROM users WHERE uid = ?',
        (uid,),
    ).fetchone()
    if not row or not int(row['banned'] or 0):
        return {'banned': False, 'reason': '', 'banUntil': 0, 'permanent': False}
    ban_until = int(row['ban_until'] or 0)
    cur = now_ms()
    if ban_until > 0 and cur >= ban_until:
        with conn:
            conn.execute(
                "UPDATE users SET banned = 0, ban_reason = '', ban_until = 0 WHERE uid = ?",
                (uid,),
            )
        return {'banned': False, 'reason': '', 'banUntil': 0, 'permanent': False}
    return {
        'banned': True,
        'reason': row['ban_reason'] or '운영 정책 위반',
        'banUntil': ban_until,
        'permanent': (ban_until == 0),
    }


def get_user_auth_info(conn: sqlite3.Connection, uid: str) -> dict:
    if not uid:
        return {'provider': 'guest', 'email': '', 'displayName': ''}
    acc = conn.execute(
        'SELECT provider, email, display_name FROM auth_accounts WHERE uid = ? ORDER BY last_login_at DESC LIMIT 1',
        (uid,),
    ).fetchone()
    if acc:
        return {
            'provider': acc['provider'],
            'email': acc['email'],
            'displayName': acc['display_name'] or '',
        }
    u = conn.execute('SELECT auth_provider, email, commander_name FROM users WHERE uid = ?', (uid,)).fetchone()
    if u:
        return {
            'provider': u['auth_provider'] or 'guest',
            'email': u['email'] or '',
            'displayName': u['commander_name'] or '',
        }
    return {'provider': 'guest', 'email': '', 'displayName': ''}


def ensure_global_broadcast_mail(conn: sqlite3.Connection, uid: str) -> None:
    if not uid or uid.startswith('npc_'):
        return
    u = conn.execute('SELECT created_at FROM users WHERE uid = ?', (uid,)).fetchone()
    user_created = int(u['created_at'] or 0) if u else 0
    bcasts = conn.execute(
        "SELECT broadcast_id, title, body, sent_at, rewards_json, created_ms FROM reward_broadcasts WHERE mode = 'all' ORDER BY created_ms ASC"
    ).fetchall()
    if not bcasts:
        return
    with conn:
        for b in bcasts:
            # Materialize global reward broadcasts for all active & newly joining accounts
            if user_created > 0 and int(b['created_ms']) < (user_created - 86400000 * 30):
                continue
            mail_id = f"bcast_{b['broadcast_id']}_{uid}"
            conn.execute(
                """
                INSERT OR IGNORE INTO server_mail (mail_id, uid, title, body, sent_at, rewards_json, claimed)
                VALUES (?, ?, ?, ?, ?, ?, 0)
                """,
                (mail_id, uid, b['title'], b['body'], b['sent_at'], b['rewards_json']),
            )


def ensure_welcome_mail(conn: sqlite3.Connection, uid: str) -> None:
    mail_id = f'srv_welcome_{uid}'
    cur = conn.execute('SELECT 1 FROM server_mail WHERE mail_id = ?', (mail_id,))
    if cur.fetchone() is None:
        rewards = {'crystals': 1200, 'samples': 1500, 'blueprints': 15}
        with conn:
            conn.execute(
                """
                INSERT INTO server_mail (mail_id, uid, title, body, sent_at, rewards_json, claimed)
                VALUES (?, ?, ?, ?, ?, ?, 0)
                """,
                (
                    mail_id,
                    uid,
                    '[사령부 서버 연동 기념] 실시간 클라우드 보급품',
                    '사령부 백엔드 서버와 실시간 데이터 연동이 완료되었습니다. 환영 보급품을 수령하세요.',
                    '서버 실시간 발송',
                    json.dumps(rewards, ensure_ascii=False),
                ),
            )
    ensure_global_broadcast_mail(conn, uid)


def fetch_unclaimed_mail(conn: sqlite3.Connection, uid: str) -> list:
    mail_rows = conn.execute(
        'SELECT mail_id, title, body, sent_at, rewards_json FROM server_mail WHERE uid = ? AND claimed = 0 ORDER BY rowid DESC',
        (uid,),
    ).fetchall()
    return [
        {
            'id': m['mail_id'],
            'title': m['title'],
            'body': m['body'],
            'sentAt': m['sent_at'],
            'rewards': json.loads(m['rewards_json']),
            'claimed': False,
            'fromServer': True,
        }
        for m in mail_rows
    ]


def upsert_ranking_row(conn: sqlite3.Connection, uid: str, rk: dict, ts: int) -> None:
    if not isinstance(rk, dict) or not uid:
        return
    conn.execute(
        """
        INSERT INTO rankings (uid, name, ch, power, stars, endless_sec, endless_score, raid_damage, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(uid) DO UPDATE SET
            name = excluded.name,
            ch = excluded.ch,
            power = MAX(rankings.power, excluded.power),
            stars = MAX(rankings.stars, excluded.stars),
            endless_sec = MAX(rankings.endless_sec, excluded.endless_sec),
            endless_score = MAX(rankings.endless_score, excluded.endless_score),
            raid_damage = MAX(rankings.raid_damage, excluded.raid_damage),
            updated_at = excluded.updated_at
        """,
        (
            uid,
            str(rk.get('name', '지휘관'))[:20],
            str(rk.get('ch', 'SGR-00 뱅가드'))[:30],
            int(rk.get('power', 0) or 0),
            int(rk.get('stars', 0) or 0),
            int(rk.get('endlessSec', 0) or 0),
            int(rk.get('endlessScore', 0) or 0),
            int(rk.get('raidDamage', 0) or 0),
            ts,
        ),
    )


def decode_jwt_payload_unverified(id_token: str) -> dict:
    if not id_token or '.' not in id_token:
        return {}
    try:
        parts = id_token.split('.')
        if len(parts) < 2:
            return {}
        b64 = parts[1].replace('-', '+').replace('_', '/')
        b64 += '=' * ((4 - len(b64) % 4) % 4)
        raw = base64.b64decode(b64).decode('utf-8')
        data = json.loads(raw)
        return data if isinstance(data, dict) else {}
    except Exception:
        return {}


def build_enriched_user_profiles(conn: sqlite3.Connection) -> list:
    rk_map = {
        r['uid']: dict(r)
        for r in conn.execute('SELECT * FROM rankings').fetchall()
    }
    spend_map = {}
    for br in conn.execute("SELECT uid, COUNT(*) AS cnt, COALESCE(SUM(price_won), 0) AS spent FROM billing_receipts WHERE status = 'verified' GROUP BY uid").fetchall():
        spend_map[br['uid']] = {'txCount': int(br['cnt'] or 0), 'totalSpentWon': int(br['spent'] or 0)}
    rows = conn.execute('SELECT * FROM users ORDER BY updated_at DESC').fetchall()
    cur_ms = now_ms()
    profiles = []
    for r in rows:
        uid = r['uid']
        try:
            sv = json.loads(r['save_json'] or '{}')
            if not isinstance(sv, dict):
                sv = {}
        except Exception:
            sv = {}
        rk = rk_map.get(uid, {})
        cleared = sv.get('cleared') if isinstance(sv.get('cleared'), dict) else {}
        stars_from_save = sum(1 for v in cleared.values() if v)
        max_cleared_stage = 0
        for st_idx in range(10):
            if any(bool(cleared.get(f'{st_idx}_{df_idx}')) for df_idx in (0, 1, 2)):
                max_cleared_stage = st_idx + 1
        sp_info = spend_map.get(uid, {'txCount': 0, 'totalSpentWon': 0})
        unlocked_ch = sv.get('unlockedChassis') if isinstance(sv.get('unlockedChassis'), list) else ['vanguard']
        ban_until = int(r['ban_until'] or 0)
        is_banned = bool(int(r['banned'] or 0))
        if is_banned and ban_until > 0 and cur_ms >= ban_until:
            is_banned = False
        updated_at = int(r['updated_at'] or 0)
        inactive_hours = round(max(0.0, (cur_ms - updated_at) / 3600000.0), 2) if updated_at > 0 else 0.0

        profiles.append({
            'uid': uid,
            'commanderName': str(sv.get('commanderName') or r['commander_name'] or rk.get('name') or '지휘관'),
            'provider': str(r['auth_provider'] or 'guest'),
            'email': str(r['email'] or ''),
            'accountLv': int(sv.get('accountLv', 1) or 1),
            'crystals': int(sv.get('crystals', 0) or 0),
            'samples': int(sv.get('samples', 0) or 0),
            'blueprints': int(sv.get('blueprints', 0) or 0),
            'tickets': int(sv.get('sPlusTickets', 0) or 0),
            'raidCores': int(sv.get('raidCores', 0) or 0),
            'selChassis': str(sv.get('selChassis') or 'vanguard'),
            'unlockedChassisCount': len(unlocked_ch),
            'battlePassPaid': bool(sv.get('battlePassPaid', False)),
            'speedBoostOwned': bool(sv.get('speedBoostOwned', False)),
            'maxClearedStage': max_cleared_stage,
            'totalSpentWon': sp_info['totalSpentWon'],
            'txCount': sp_info['txCount'],
            'clearedMap': {k: bool(v) for k, v in cleared.items() if v},
            'gearGrades': [
                int(it.get('grade', 0) or 0)
                for it in (list((sv.get('equipped') or {}).values()) if isinstance(sv.get('equipped'), dict) else [])
                + (sv.get('inventory') if isinstance(sv.get('inventory'), list) else [])
                if isinstance(it, dict)
            ],
            'power': int(rk.get('power', 0) or 0),
            'stars': max(int(rk.get('stars', 0) or 0), stars_from_save),
            'endlessSec': max(int(rk.get('endless_sec', 0) or 0), int(sv.get('endlessBestSec', 0) or 0)),
            'endlessScore': max(int(rk.get('endless_score', 0) or 0), int(sv.get('endlessBestScore', 0) or 0)),
            'raidDamage': max(int(rk.get('raid_damage', 0) or 0), int(sv.get('raidBestDamage', 0) or 0)),
            'banned': is_banned,
            'banReason': str(r['ban_reason'] or '') if is_banned else '',
            'banUntil': ban_until if is_banned else 0,
            'updatedAt': updated_at,
            'lastLoginAt': int(r['last_login_at'] or updated_at),
            'inactiveHours': inactive_hours,
        })
    return profiles



IAP_CATALOG = {
    'fb3900': {'sku': 'com.steelgear.rogue.fb3900', 'priceWon': 3900, 'title': '초회 선봉 보급 패키지'},
    'fb9900': {'sku': 'com.steelgear.rogue.fb9900', 'priceWon': 9900, 'title': '초회 전술 기동 패키지'},
    'fb39000': {'sku': 'com.steelgear.rogue.fb39000', 'priceWon': 39000, 'title': '초회 기갑 사단장 패키지'},
    'fb99000': {'sku': 'com.steelgear.rogue.fb99000', 'priceWon': 99000, 'title': '초회 최고사령부 결전 패키지'},
    'fb_starter': {'sku': 'com.steelgear.rogue.fb_starter', 'priceWon': 1500, 'title': '신임 지휘관 출격 패키지'},
    'fb_supply': {'sku': 'com.steelgear.rogue.fb_supply', 'priceWon': 5900, 'title': '전술 보급 돌파 패키지'},
    'fb_booster': {'sku': 'com.steelgear.rogue.fb_booster', 'priceWon': 9900, 'title': '영구 사령부 증폭 패키지'},
    'fb_arsenal': {'sku': 'com.steelgear.rogue.fb_arsenal', 'priceWon': 29000, 'title': '결전 병기창 마스터 팩'},
    'battlepass_s1': {'sku': 'com.steelgear.rogue.battlepass_s1', 'priceWon': 19000, 'title': '프리미엄 작전 패스'},
    'reg5k': {'sku': 'com.steelgear.rogue.reg5k', 'priceWon': 5500, 'title': '5,000 크리스탈 보급'},
    'reg25k': {'sku': 'com.steelgear.rogue.reg25k', 'priceWon': 27500, 'title': '25,000 크리스탈 보급'},
    'reg50k': {'sku': 'com.steelgear.rogue.reg50k', 'priceWon': 55000, 'title': '50,000 크리스탈 보급'},
    'reg100k': {'sku': 'com.steelgear.rogue.reg100k', 'priceWon': 109000, 'title': '100,000 크리스탈 보급'},
    'gem_3300': {'sku': 'com.steelgear.rogue.gem_3300', 'priceWon': 3300, 'title': '소형 크리스탈 보급함'},
    'gem_11000': {'sku': 'com.steelgear.rogue.gem_11000', 'priceWon': 11000, 'title': '전술 크리스탈 컨테이너'},
    'gem_33000': {'sku': 'com.steelgear.rogue.gem_33000', 'priceWon': 33000, 'title': '군단 크리스탈 금고'},
    'gem_99000': {'sku': 'com.steelgear.rogue.gem_99000', 'priceWon': 99000, 'title': '사령부 전략 크리스탈 트럭'},
    'perm_speed_boost': {'sku': 'com.steelgear.rogue.perm_speed_boost', 'priceWon': 3300, 'title': '전술 가속 모듈·배속권'},
}

PRODUCT_TITLE_MAP = {
    **{k: f"{v['title']} (₩{v['priceWon']:,})" for k, v in IAP_CATALOG.items()},
    **{v['sku']: f"{v['title']} (₩{v['priceWon']:,})" for v in IAP_CATALOG.values()},
}


def verify_iap_receipt(platform: str, product_id: str, sku: str, receipt_token: str) -> tuple:
    """Verify Apple StoreKit 2 JWS, Google Play Billing token, or sandbox receipt."""
    short_id = product_id.replace('com.steelgear.rogue.', '')
    catalog_item = IAP_CATALOG.get(short_id)
    if not catalog_item:
        return False, '등록되지 않은 상품 ID입니다.', {'mode': 'rejected'}

    expected_sku = catalog_item['sku']
    if sku and sku != expected_sku and sku != short_id:
        return False, '상품 SKU가 서버 카탈로그와 일치하지 않습니다.', {'mode': 'rejected'}

    plat = (platform or 'web').lower()
    if plat == 'ios_storekit2':
        claims = decode_jwt_payload_unverified(receipt_token)
        if not claims:
            return False, 'StoreKit 2 JWS 영수증 형식이 올바르지 않습니다.', {'mode': 'apple_jws'}
        if claims.get('bundleId') and claims.get('bundleId') != APPLE_BUNDLE_ID:
            return False, 'Apple 번들 ID가 일치하지 않습니다.', {'mode': 'apple_jws'}
        if claims.get('productId') and claims.get('productId') != expected_sku:
            return False, 'Apple 영수증 상품 ID가 일치하지 않습니다.', {'mode': 'apple_jws'}
        env = str(claims.get('environment', 'Production'))
        if env.lower() == 'sandbox' and not ALLOW_SANDBOX_IAP:
            return False, '운영 환경에서는 샌드박스 영수증이 허용되지 않습니다.', {'mode': 'apple_jws_sandbox'}
        return True, '', {'mode': f'apple_jws_{env.lower()}', 'canonical': catalog_item}

    if plat in ('google_play', 'android_play'):
        if not receipt_token:
            return False, 'Google Play 구매 토큰이 비어 있습니다.', {'mode': 'google_play'}
        if GOOGLE_PLAY_ACCESS_TOKEN:
            url = (
                f'https://androidpublisher.googleapis.com/androidpublisher/v3/applications/'
                f'{urllib.parse.quote(GOOGLE_PLAY_PACKAGE_NAME)}/purchases/products/'
                f'{urllib.parse.quote(expected_sku)}/tokens/{urllib.parse.quote(receipt_token)}'
            )
            req = urllib.request.Request(url, headers={'Authorization': f'Bearer {GOOGLE_PLAY_ACCESS_TOKEN}'})
            try:
                with urllib.request.urlopen(req, timeout=8) as resp:
                    gp = json.loads(resp.read().decode('utf-8'))
                if int(gp.get('purchaseState', -1)) != 0:
                    return False, 'Google Play 결제 완료 상태가 아닙니다.', {'mode': 'google_play_api'}
                return True, '', {'mode': 'google_play_api', 'canonical': catalog_item}
            except urllib.error.HTTPError as exc:
                return False, f'Google Play API 검증 실패 (HTTP {exc.code})', {'mode': 'google_play_api'}
            except Exception as exc:
                return False, f'Google Play API 통신 오류: {exc}', {'mode': 'google_play_api'}
        if not ALLOW_SANDBOX_IAP:
            return False, '운영 환경에서는 GOOGLE_PLAY_ACCESS_TOKEN 설정이 필요합니다.', {'mode': 'google_play'}
        return True, '', {'mode': 'google_play_unverified_dev', 'canonical': catalog_item}

    if not ALLOW_SANDBOX_IAP:
        return False, '운영 환경에서는 샌드박스/웹 테스트 결제가 차단됩니다.', {'mode': 'sandbox_blocked'}
    return True, '', {'mode': 'sandbox', 'canonical': catalog_item}


def build_admin_analytics(conn: sqlite3.Connection, profiles: list) -> dict:
    real_users = [p for p in profiles if not str(p['uid']).startswith('npc_')]
    total_u = len(real_users)

    lv_defs = [
        ('Lv.1~4', 1, 4),
        ('Lv.5~9', 5, 9),
        ('Lv.10~19', 10, 19),
        ('Lv.20~29', 20, 29),
        ('Lv.30~49', 30, 49),
        ('Lv.50+', 50, 99999),
    ]
    lv_buckets = [
        {'label': lbl, 'count': sum(1 for p in real_users if lo <= p['accountLv'] <= hi)}
        for lbl, lo, hi in lv_defs
    ]

    pw_defs = [
        ('1천 미만', 0, 999),
        ('1천~3천', 1000, 2999),
        ('3천~6천', 3000, 5999),
        ('6천~1만', 6000, 9999),
        ('1만~2만', 10000, 19999),
        ('2만+', 20000, 999999999),
    ]
    pw_buckets = [
        {'label': lbl, 'count': sum(1 for p in real_users if lo <= p['power'] <= hi)}
        for lbl, lo, hi in pw_defs
    ]

    chassis_counts = {}
    gear_bins = {'C~B 일반': 0, 'A 고급': 0, 'S 희귀': 0, 'SS 영웅': 0, 'UR~UR++ 신화': 0}
    for p in real_users:
        ch = p.get('selChassis') or 'vanguard'
        chassis_counts[ch] = chassis_counts.get(ch, 0) + 1
        for g in p.get('gearGrades') or []:
            if g <= 1:
                gear_bins['C~B 일반'] += 1
            elif g == 2:
                gear_bins['A 고급'] += 1
            elif g <= 5:
                gear_bins['S 희귀'] += 1
            elif g <= 9:
                gear_bins['SS 영웅'] += 1
            else:
                gear_bins['UR~UR++ 신화'] += 1

    chassis_usage = [
        {'chassis': k, 'count': v}
        for k, v in sorted(chassis_counts.items(), key=lambda x: x[1], reverse=True)[:8]
    ]
    gear_grade_buckets = [{'label': k, 'count': v} for k, v in gear_bins.items()]

    stage_funnel = []
    diff_totals = {'easy': 0, 'normal': 0, 'hard': 0}
    for s_idx in range(10):
        e_cnt = sum(1 for p in real_users if (p.get('clearedMap') or {}).get(f'{s_idx}_0'))
        n_cnt = sum(1 for p in real_users if (p.get('clearedMap') or {}).get(f'{s_idx}_1'))
        h_cnt = sum(1 for p in real_users if (p.get('clearedMap') or {}).get(f'{s_idx}_2'))
        any_cnt = sum(
            1 for p in real_users
            if any((p.get('clearedMap') or {}).get(f'{s_idx}_{d}') for d in (0, 1, 2))
        )
        diff_totals['easy'] += e_cnt
        diff_totals['normal'] += n_cnt
        diff_totals['hard'] += h_cnt
        stage_funnel.append({
            'stage': f'S{s_idx + 1}',
            'stageNum': s_idx + 1,
            'anyClear': any_cnt,
            'easyClear': e_cnt,
            'normalClear': n_cnt,
            'hardClear': h_cnt,
            'clearRatePct': round((any_cnt / total_u * 100.0), 1) if total_u > 0 else 0.0,
        })

    highest_stage_defs = [
        ('미클리어 (S1 도전중)', 0, 0),
        ('초반 전선 (S1~S2)', 1, 2),
        ('중반 전선 (S3~S5)', 3, 5),
        ('후반 전선 (S6~S8)', 6, 8),
        ('결전 완주 (S9~S10)', 9, 10),
    ]
    highest_stage_dist = [
        {'label': lbl, 'count': sum(1 for p in real_users if lo <= p.get('maxClearedStage', 0) <= hi)}
        for lbl, lo, hi in highest_stage_defs
    ]

    receipts = conn.execute(
        "SELECT uid, product_id, sku, title, price_won, platform, created_at, created_ms FROM billing_receipts WHERE status = 'verified' ORDER BY created_ms DESC"
    ).fetchall()
    total_rev = sum(int(r['price_won'] or 0) for r in receipts)
    total_tx = len(receipts)
    paying_uids = {r['uid'] for r in receipts if r['uid'] and r['uid'] != 'deleted_account'}
    pu_count = len(paying_uids)
    pur_pct = round((pu_count / total_u * 100.0), 1) if total_u > 0 else 0.0
    arppu = round(total_rev / pu_count) if pu_count > 0 else 0
    arpu = round(total_rev / total_u) if total_u > 0 else 0

    prod_agg = {}
    daily_agg = {}
    user_top_prod = {}
    for r in receipts:
        pid = str(r['product_id'] or r['sku'] or 'unknown')
        short_id = pid.replace('com.steelgear.rogue.', '')
        title = str(r['title'] or PRODUCT_TITLE_MAP.get(pid) or PRODUCT_TITLE_MAP.get(short_id) or short_id)
        amt = int(r['price_won'] or 0)
        if short_id not in prod_agg:
            prod_agg[short_id] = {'productId': short_id, 'title': title, 'count': 0, 'revenueWon': 0}
        prod_agg[short_id]['count'] += 1
        prod_agg[short_id]['revenueWon'] += amt

        day_key = str(r['created_at'] or '')[:10]
        if len(day_key) == 10:
            if day_key not in daily_agg:
                daily_agg[day_key] = {'date': day_key[5:], 'fullDate': day_key, 'revenueWon': 0, 'txCount': 0}
            daily_agg[day_key]['revenueWon'] += amt
            daily_agg[day_key]['txCount'] += 1

        u = r['uid']
        if u not in user_top_prod:
            user_top_prod[u] = title

    product_breakdown = []
    for item in sorted(prod_agg.values(), key=lambda x: (x['revenueWon'], x['count']), reverse=True):
        item['sharePct'] = round((item['revenueWon'] / total_rev * 100.0), 1) if total_rev > 0 else 0.0
        product_breakdown.append(item)

    today_dt = datetime.date.today()
    daily_revenue = []
    for offset in range(9, -1, -1):
        d = today_dt - datetime.timedelta(days=offset)
        dk = d.strftime('%Y-%m-%d')
        row = daily_agg.get(dk)
        daily_revenue.append({
            'date': d.strftime('%m-%d'),
            'revenueWon': row['revenueWon'] if row else 0,
            'txCount': row['txCount'] if row else 0,
        })

    spender_defs = [
        ('무과금 (₩0)', 0, 0),
        ('소과금 (1만 미만)', 1, 9999),
        ('중과금 (1~5만)', 10000, 49999),
        ('고과금 (5~15만)', 50000, 149999),
        ('핵과금 (15만+)', 150000, 999999999),
    ]
    spender_tiers = [
        {'label': lbl, 'count': sum(1 for p in real_users if lo <= p.get('totalSpentWon', 0) <= hi)}
        for lbl, lo, hi in spender_defs
    ]

    top_spenders = [
        {
            'uid': p['uid'],
            'commanderName': p['commanderName'],
            'provider': p['provider'],
            'accountLv': p['accountLv'],
            'maxClearedStage': p.get('maxClearedStage', 0),
            'power': p['power'],
            'txCount': p.get('txCount', 0),
            'totalSpentWon': p.get('totalSpentWon', 0),
            'topProduct': user_top_prod.get(p['uid'], '-'),
        }
        for p in sorted(real_users, key=lambda x: x.get('totalSpentWon', 0), reverse=True)
        if p.get('totalSpentWon', 0) > 0
    ][:10]

    return {
        'growth': {
            'totalUsers': total_u,
            'avgAccountLv': round(sum(p['accountLv'] for p in real_users) / total_u, 1) if total_u > 0 else 0,
            'maxAccountLv': max((p['accountLv'] for p in real_users), default=0),
            'avgPower': round(sum(p['power'] for p in real_users) / total_u) if total_u > 0 else 0,
            'maxPower': max((p['power'] for p in real_users), default=0),
            'battlePassOwners': sum(1 for p in real_users if p.get('battlePassPaid')),
            'speedBoostOwners': sum(1 for p in real_users if p.get('speedBoostOwned')),
            'levelBuckets': lv_buckets,
            'powerBuckets': pw_buckets,
            'chassisUsage': chassis_usage,
            'gearGradeBuckets': gear_grade_buckets,
        },
        'progression': {
            'stageFunnel': stage_funnel,
            'difficultyTotals': diff_totals,
            'highestStageDist': highest_stage_dist,
            'endlessParticipants': sum(1 for p in real_users if p.get('endlessScore', 0) > 0),
            'raidParticipants': sum(1 for p in real_users if p.get('raidDamage', 0) > 0),
        },
        'monetization': {
            'totalRevenueWon': total_rev,
            'totalTransactions': total_tx,
            'payingUsers': pu_count,
            'conversionRatePct': pur_pct,
            'arppuWon': arppu,
            'arpuWon': arpu,
            'productBreakdown': product_breakdown,
            'dailyRevenue': daily_revenue,
            'spenderTiers': spender_tiers,
            'topSpenders': top_spenders,
        },
    }

# Safe AST Evaluator for Admin Conditional Reward Expressions
ALLOWED_CONDITION_VARS = {
    'maxClearedStage',
    'totalSpentWon',
    'txCount',
    'speedBoostOwned',
    'accountLv',
    'power',
    'stars',
    'crystals',
    'samples',
    'blueprints',
    'tickets',
    'raidCores',
    'provider',
    'email',
    'commanderName',
    'selChassis',
    'unlockedChassisCount',
    'battlePassPaid',
    'endlessSec',
    'endlessScore',
    'raidDamage',
    'banned',
    'inactiveHours',
    'True',
    'False',
}


def eval_condition_node(node: ast.AST, env: dict):
    if isinstance(node, ast.Expression):
        return eval_condition_node(node.body, env)
    if isinstance(node, ast.Constant):
        return node.value
    if isinstance(node, ast.Name):
        if node.id == 'true':
            return True
        if node.id == 'false':
            return False
        if node.id not in ALLOWED_CONDITION_VARS:
            raise ValueError(f"허용되지 않은 변수명입니다: '{node.id}'")
        return env.get(node.id)
    if isinstance(node, (ast.Tuple, ast.List, ast.Set)):
        return [eval_condition_node(elt, env) for elt in node.elts]
    if isinstance(node, ast.BoolOp):
        if isinstance(node.op, ast.And):
            return all(bool(eval_condition_node(v, env)) for v in node.values)
        if isinstance(node.op, ast.Or):
            return any(bool(eval_condition_node(v, env)) for v in node.values)
        raise ValueError('지원되지 않는 논리 연산자입니다.')
    if isinstance(node, ast.UnaryOp):
        val = eval_condition_node(node.operand, env)
        if isinstance(node.op, ast.Not):
            return not bool(val)
        if isinstance(node.op, ast.USub):
            return -val
        if isinstance(node.op, ast.UAdd):
            return +val
        raise ValueError('지원되지 않는 단항 연산자입니다.')
    if isinstance(node, ast.BinOp):
        left = eval_condition_node(node.left, env)
        right = eval_condition_node(node.right, env)
        if isinstance(node.op, ast.Add):
            return left + right
        if isinstance(node.op, ast.Sub):
            return left - right
        if isinstance(node.op, ast.Mult):
            return left * right
        if isinstance(node.op, ast.Div):
            return left / right if right else 0
        if isinstance(node.op, ast.Mod):
            return left % right if right else 0
        raise ValueError('지원되지 않는 산술 연산자입니다.')
    if isinstance(node, ast.Compare):
        left = eval_condition_node(node.left, env)
        for op, comp in zip(node.ops, node.comparators):
            right = eval_condition_node(comp, env)
            if isinstance(op, ast.Eq):
                ok = left == right
            elif isinstance(op, ast.NotEq):
                ok = left != right
            elif isinstance(op, ast.Gt):
                ok = left > right
            elif isinstance(op, ast.GtE):
                ok = left >= right
            elif isinstance(op, ast.Lt):
                ok = left < right
            elif isinstance(op, ast.LtE):
                ok = left <= right
            elif isinstance(op, ast.In):
                ok = str(left) in right if isinstance(right, str) else left in right
            elif isinstance(op, ast.NotIn):
                ok = (str(left) not in right) if isinstance(right, str) else (left not in right)
            else:
                raise ValueError('지원되지 않는 비교 연산자입니다.')
            if not ok:
                return False
            left = right
        return True
    raise ValueError(f'지원되지 않는 조건식 구문입니다: {type(node).__name__}')


def normalize_condition_expr(expr: str) -> str:
    s = (expr or '').strip()
    if not s:
        raise ValueError('조건식을 입력해 주세요.')
    # Support &&, ||, ! convenience operators alongside Python and/or/not
    s = re.sub(r'&&', ' and ', s)
    s = re.sub(r'\|\|', ' or ', s)
    return s


def filter_users_by_reward_target(profiles: list, mode: str, target_query: str, condition_expr: str) -> tuple:
    if mode == 'all':
        return profiles, '전체 유저'
    if mode == 'individual':
        q = (target_query or '').strip()
        if not q:
            raise ValueError('개인 지급 대상(UID, 이메일, 또는 지휘관 닉네임)을 입력해 주세요.')
        tokens = [t.strip().lower() for t in re.split(r'[,\n;]+', q) if t.strip()]
        matched = []
        for p in profiles:
            uid_l = p['uid'].lower()
            em_l = p['email'].lower()
            nm_l = p['commanderName'].lower()
            if any(t == uid_l or (em_l and t == em_l) or t == nm_l for t in tokens):
                matched.append(p)
        return matched, f'개인 지정 ({q})'
    if mode == 'conditional':
        norm = normalize_condition_expr(condition_expr)
        try:
            tree = ast.parse(norm, mode='eval')
        except SyntaxError as exc:
            raise ValueError(f'조건식 문법 오류: {exc.msg}') from exc
        # Dry-run validate on dummy profile so variable typos fail immediately even if 0 users exist
        dummy = {k: 0 for k in ALLOWED_CONDITION_VARS}
        dummy.update({
            'provider': 'guest', 'email': '', 'commanderName': '', 'selChassis': 'vanguard',
            'battlePassPaid': False, 'speedBoostOwned': False, 'banned': False, 'True': True, 'False': False,
        })
        eval_condition_node(tree, dummy)
        matched = []
        for p in profiles:
            env = dict(p)
            env['True'] = True
            env['False'] = False
            if bool(eval_condition_node(tree, env)):
                matched.append(p)
        return matched, f'조건식 ({norm})'
    raise ValueError(f'알 수 없는 지급 모드입니다: {mode}')


class SgrRequestHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=REPO_ROOT, **kwargs)

    def translate_path(self, path):
        resolved = super().translate_path(path)
        if not os.path.exists(resolved):
            clean_rel = os.path.relpath(resolved, REPO_ROOT)
            if not clean_rel.startswith('..') and not clean_rel.startswith('public' + os.sep):
                alt = os.path.join(REPO_ROOT, 'public', clean_rel)
                if os.path.exists(alt):
                    return alt
        return resolved

    def end_headers(self):
        origin = (self.headers.get('Origin') or '').strip().rstrip('/')
        if ALLOWED_ORIGINS:
            if origin and origin in ALLOWED_ORIGINS:
                self.send_header('Access-Control-Allow-Origin', origin)
                self.send_header('Vary', 'Origin')
        elif not IS_PRODUCTION:
            self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
        self.send_header('Access-Control-Allow-Headers', 'Content-Type, X-Admin-Key')
        req_path = (self.path or '').split('?')[0].lower()
        if req_path in ('/', '') or req_path.endswith(('.html', '.js', '.mjs', '.webmanifest', '.json')):
            self.send_header('Cache-Control', 'no-cache, must-revalidate')
        super().end_headers()

    def do_OPTIONS(self):
        self.send_response(204)
        self.end_headers()

    def _send_json(self, payload: dict, status: int = 200):
        body = json.dumps(payload, ensure_ascii=False).encode('utf-8')
        self.send_response(status)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Cache-Control', 'no-store')
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def _read_json_body(self) -> dict:
        length = int(self.headers.get('Content-Length', '0') or '0')
        if length <= 0:
            return {}
        raw = self.rfile.read(min(length, 4 * 1024 * 1024))
        return json.loads(raw.decode('utf-8'))

    def _check_admin(self, qs: dict) -> bool:
        if IS_PRODUCTION and (not ADMIN_KEY or ADMIN_KEY == DEFAULT_DEV_ADMIN_KEY):
            self._send_json({'ok': False, 'error': '운영 환경에서는 SGR_ADMIN_KEY 환경변수를 기본값 외 시크릿으로 설정해야 합니다.'}, 503)
            return False
        key = self.headers.get('X-Admin-Key') or (qs.get('adminKey', [''])[0])
        if key != ADMIN_KEY:
            self._send_json({'ok': False, 'error': '관리자 인증 키가 올바르지 않습니다.'}, 401)
            return False
        return True

    def do_GET(self):
        parsed = urllib.parse.urlparse(self.path)
        path = parsed.path
        qs = urllib.parse.parse_qs(parsed.query)

        if path in ('/privacy', '/privacy/', '/terms', '/terms/'):
            priv_file = os.path.join(REPO_ROOT, 'public', 'privacy.html')
            if os.path.isfile(priv_file):
                with open(priv_file, 'rb') as fp:
                    content = fp.read()
                self.send_response(200)
                self.send_header('Content-Type', 'text/html; charset=utf-8')
                self.send_header('Cache-Control', 'no-cache')
                self.send_header('Content-Length', str(len(content)))
                self.end_headers()
                self.wfile.write(content)
                return

        if path in ('/admin', '/admin/'):
            admin_file = os.path.join(REPO_ROOT, 'admin.html')
            if os.path.isfile(admin_file):
                with open(admin_file, 'rb') as fp:
                    content = fp.read()
                self.send_response(200)
                self.send_header('Content-Type', 'text/html; charset=utf-8')
                self.send_header('Cache-Control', 'no-store')
                self.send_header('Content-Length', str(len(content)))
                self.end_headers()
                self.wfile.write(content)
                return

        if path == '/api/health':
            conn = get_db()
            users_cnt = conn.execute('SELECT COUNT(*) FROM users').fetchone()[0]
            rank_cnt = conn.execute('SELECT COUNT(*) FROM rankings').fetchone()[0]
            inq_pending = conn.execute("SELECT COUNT(*) FROM inquiries WHERE status = 'pending'").fetchone()[0]
            conn.close()
            return self._send_json({
                'ok': True,
                'backend': 'sgr-sqlite-live',
                'env': SGR_ENV,
                'sandboxIapAllowed': ALLOW_SANDBOX_IAP,
                'corsRestricted': bool(ALLOWED_ORIGINS),
                'users': users_cnt,
                'rankings': rank_cnt,
                'pendingInquiries': inq_pending,
                'serverTime': now_ms(),
            })

        if path == '/api/config':
            return self._send_json({'ok': True, 'config': LIVE_GAME_CONFIG})

        if path == '/api/bootstrap':
            uid = (qs.get('uid', [''])[0] or '').strip()
            conn = get_db()
            save_obj = None
            updated_at = 0
            ban_info = {'banned': False, 'reason': '', 'banUntil': 0, 'permanent': False}
            auth_info = {'provider': 'guest', 'email': '', 'displayName': ''}
            server_mail = []
            my_inquiries_unread = 0
            if uid:
                ensure_welcome_mail(conn, uid)
                ban_info = evaluate_ban_state(conn, uid)
                auth_info = get_user_auth_info(conn, uid)
                row = conn.execute('SELECT save_json, updated_at FROM users WHERE uid = ?', (uid,)).fetchone()
                if row:
                    save_obj = json.loads(row['save_json'])
                    updated_at = row['updated_at']
                server_mail = fetch_unclaimed_mail(conn, uid)
                my_inquiries_unread = conn.execute(
                    "SELECT COUNT(*) FROM inquiries WHERE uid = ? AND status = 'answered'",
                    (uid,),
                ).fetchone()[0]

            rank_rows = conn.execute(
                'SELECT uid, name, ch, power, stars, endless_sec, endless_score, raid_damage FROM rankings'
            ).fetchall()
            rankings = [
                {
                    'uid': r['uid'],
                    'name': r['name'],
                    'ch': r['ch'],
                    'power': r['power'],
                    'stars': r['stars'],
                    'endlessSec': r['endless_sec'],
                    'endlessScore': r['endless_score'],
                    'raidDamage': r['raid_damage'],
                }
                for r in rank_rows
            ]
            conn.close()
            return self._send_json({
                'ok': True,
                'backend': 'sgr-sqlite-live',
                'config': LIVE_GAME_CONFIG,
                'save': save_obj,
                'saveUpdatedAt': updated_at,
                'rankings': rankings,
                'serverMail': server_mail,
                'banInfo': ban_info,
                'authInfo': auth_info,
                'answeredInquiries': my_inquiries_unread,
                'serverTime': now_ms(),
            })

        if path == '/api/save':
            uid = (qs.get('uid', [''])[0] or '').strip()
            if not uid:
                return self._send_json({'ok': False, 'error': 'missing uid'}, 400)
            conn = get_db()
            ban_info = evaluate_ban_state(conn, uid)
            row = conn.execute('SELECT save_json, updated_at FROM users WHERE uid = ?', (uid,)).fetchone()
            conn.close()
            if not row:
                return self._send_json({'ok': True, 'save': None, 'updatedAt': 0, 'banInfo': ban_info})
            return self._send_json({
                'ok': True,
                'save': json.loads(row['save_json']),
                'updatedAt': row['updated_at'],
                'banInfo': ban_info,
            })

        if path == '/api/rankings':
            conn = get_db()
            rows = conn.execute(
                'SELECT uid, name, ch, power, stars, endless_sec, endless_score, raid_damage FROM rankings'
            ).fetchall()
            conn.close()
            return self._send_json({
                'ok': True,
                'rankings': [
                    {
                        'uid': r['uid'],
                        'name': r['name'],
                        'ch': r['ch'],
                        'power': r['power'],
                        'stars': r['stars'],
                        'endlessSec': r['endless_sec'],
                        'endlessScore': r['endless_score'],
                        'raidDamage': r['raid_damage'],
                    }
                    for r in rows
                ],
            })

        if path == '/api/mailbox':
            uid = (qs.get('uid', [''])[0] or '').strip()
            if not uid:
                return self._send_json({'ok': False, 'error': 'missing uid'}, 400)
            conn = get_db()
            ensure_welcome_mail(conn, uid)
            items = fetch_unclaimed_mail(conn, uid)
            conn.close()
            return self._send_json({'ok': True, 'serverMail': items})

        if path == '/api/billing/restore':
            uid = (qs.get('uid', [''])[0] or '').strip()
            if not uid:
                return self._send_json({'ok': False, 'error': 'missing uid'}, 400)
            conn = get_db()
            rows = conn.execute(
                "SELECT tx_id, product_id, sku, title, price_won, platform, created_at, created_ms FROM billing_receipts WHERE uid = ? AND status = 'verified' ORDER BY created_ms DESC",
                (uid,),
            ).fetchall()
            conn.close()
            product_ids = sorted({r['product_id'] for r in rows if r['product_id']})
            return self._send_json({
                'ok': True,
                'uid': uid,
                'purchasedProductIds': product_ids,
                'receipts': [
                    {
                        'txId': r['tx_id'],
                        'productId': r['product_id'],
                        'sku': r['sku'],
                        'title': r['title'],
                        'priceWon': r['price_won'],
                        'platform': r['platform'],
                        'createdAt': r['created_at'],
                        'createdMs': r['created_ms'],
                    }
                    for r in rows
                ],
            })

        if path == '/api/inquiries':
            uid = (qs.get('uid', [''])[0] or '').strip()
            if not uid:
                return self._send_json({'ok': False, 'error': 'missing uid'}, 400)
            conn = get_db()
            rows = conn.execute(
                """
                SELECT inquiry_id, uid, commander_name, email, provider, category, title, content,
                       status, admin_reply, replied_at, reward_json, created_at, created_ms
                FROM inquiries
                WHERE uid = ?
                ORDER BY created_ms DESC
                LIMIT 50
                """,
                (uid,),
            ).fetchall()
            conn.close()
            return self._send_json({
                'ok': True,
                'inquiries': [
                    {
                        'id': r['inquiry_id'],
                        'uid': r['uid'],
                        'commanderName': r['commander_name'],
                        'email': r['email'],
                        'provider': r['provider'],
                        'category': r['category'],
                        'title': r['title'],
                        'content': r['content'],
                        'status': r['status'],
                        'adminReply': r['admin_reply'],
                        'repliedAt': r['replied_at'],
                        'rewards': json.loads(r['reward_json'] or '{}'),
                        'createdAt': r['created_at'],
                        'createdMs': r['created_ms'],
                    }
                    for r in rows
                ],
            })

        # ---------------- ADMIN GET ENDPOINTS ----------------
        if path == '/api/admin/overview':
            if not self._check_admin(qs):
                return
            conn = get_db()
            profiles = build_enriched_user_profiles(conn)
            inq_rows = conn.execute(
                'SELECT * FROM inquiries ORDER BY CASE WHEN status = \'pending\' THEN 0 ELSE 1 END, created_ms DESC LIMIT 200'
            ).fetchall()
            bcast_rows = conn.execute(
                'SELECT * FROM reward_broadcasts ORDER BY created_ms DESC LIMIT 100'
            ).fetchall()
            sanction_rows = conn.execute(
                'SELECT * FROM sanction_logs ORDER BY created_ms DESC LIMIT 100'
            ).fetchall()
            analytics_data = build_admin_analytics(conn, profiles)
            conn.close()

            inquiries = [
                {
                    'id': r['inquiry_id'],
                    'uid': r['uid'],
                    'commanderName': r['commander_name'],
                    'email': r['email'],
                    'provider': r['provider'],
                    'category': r['category'],
                    'title': r['title'],
                    'content': r['content'],
                    'clientMeta': r['client_meta'],
                    'status': r['status'],
                    'adminReply': r['admin_reply'],
                    'repliedAt': r['replied_at'],
                    'rewards': json.loads(r['reward_json'] or '{}'),
                    'createdAt': r['created_at'],
                    'createdMs': r['created_ms'],
                }
                for r in inq_rows
            ]
            broadcasts = [
                {
                    'id': b['broadcast_id'],
                    'mode': b['mode'],
                    'targetSummary': b['target_summary'],
                    'conditionExpr': b['condition_expr'],
                    'title': b['title'],
                    'body': b['body'],
                    'sentAt': b['sent_at'],
                    'rewards': json.loads(b['rewards_json'] or '{}'),
                    'recipientCount': b['recipient_count'],
                    'createdMs': b['created_ms'],
                }
                for b in bcast_rows
            ]
            stats = {
                'totalUsers': len(profiles),
                'oauthUsers': sum(1 for p in profiles if p['provider'] in ('google', 'apple')),
                'bannedUsers': sum(1 for p in profiles if p['banned']),
                'pendingInquiries': sum(1 for i in inquiries if i['status'] == 'pending'),
                'answeredInquiries': sum(1 for i in inquiries if i['status'] == 'answered'),
                'totalBroadcasts': len(broadcasts),
            }
            sanction_logs = [
                {
                    'id': s['log_id'],
                    'uid': s['uid'],
                    'commanderName': s['commander_name'],
                    'policyCode': s['policy_code'],
                    'action': s['action'],
                    'durationHours': s['duration_hours'],
                    'reason': s['reason'],
                    'removeRanking': bool(s['remove_ranking']),
                    'createdAt': s['created_at'],
                    'createdMs': s['created_ms'],
                }
                for s in sanction_rows
            ]
            slim_profiles = []
            for p in profiles:
                sp = dict(p)
                sp.pop('gearGrades', None)
                sp.pop('clearedMap', None)
                slim_profiles.append(sp)
            stats['totalRevenueWon'] = analytics_data['monetization']['totalRevenueWon']
            stats['payingUsers'] = analytics_data['monetization']['payingUsers']
            return self._send_json({
                'ok': True,
                'stats': stats,
                'analytics': analytics_data,
                'sanctionPolicies': SANCTION_POLICIES,
                'sanctionLogs': sanction_logs,
                'users': slim_profiles,
                'inquiries': inquiries,
                'broadcasts': broadcasts,
                'allowedVars': sorted([v for v in ALLOWED_CONDITION_VARS if v not in ('True', 'False')]),
            })

        if path == '/api/admin/analytics':
            if not self._check_admin(qs):
                return
            conn = get_db()
            profiles = build_enriched_user_profiles(conn)
            analytics_data = build_admin_analytics(conn, profiles)
            conn.close()
            return self._send_json({'ok': True, 'analytics': analytics_data, 'sanctionPolicies': SANCTION_POLICIES})

        if path == '/api/admin/users':
            if not self._check_admin(qs):
                return
            q = (qs.get('q', [''])[0] or '').strip().lower()
            conn = get_db()
            profiles = build_enriched_user_profiles(conn)
            conn.close()
            if q:
                profiles = [
                    p for p in profiles
                    if q in p['uid'].lower() or q in p['commanderName'].lower() or q in p['email'].lower() or q in p['provider'].lower()
                ]
            return self._send_json({'ok': True, 'users': profiles})

        if path == '/api/admin/inquiries':
            if not self._check_admin(qs):
                return
            status_f = (qs.get('status', ['all'])[0] or 'all').strip()
            cat_f = (qs.get('category', ['all'])[0] or 'all').strip()
            conn = get_db()
            rows = conn.execute(
                'SELECT * FROM inquiries ORDER BY CASE WHEN status = \'pending\' THEN 0 ELSE 1 END, created_ms DESC LIMIT 250'
            ).fetchall()
            conn.close()
            out = []
            for r in rows:
                if status_f != 'all' and r['status'] != status_f:
                    continue
                if cat_f != 'all' and r['category'] != cat_f:
                    continue
                out.append({
                    'id': r['inquiry_id'],
                    'uid': r['uid'],
                    'commanderName': r['commander_name'],
                    'email': r['email'],
                    'provider': r['provider'],
                    'category': r['category'],
                    'title': r['title'],
                    'content': r['content'],
                    'clientMeta': r['client_meta'],
                    'status': r['status'],
                    'adminReply': r['admin_reply'],
                    'repliedAt': r['replied_at'],
                    'rewards': json.loads(r['reward_json'] or '{}'),
                    'createdAt': r['created_at'],
                    'createdMs': r['created_ms'],
                })
            return self._send_json({'ok': True, 'inquiries': out})

        return super().do_GET()

    def do_POST(self):
        parsed = urllib.parse.urlparse(self.path)
        path = parsed.path
        qs = urllib.parse.parse_qs(parsed.query)
        try:
            data = self._read_json_body()
        except Exception as exc:
            return self._send_json({'ok': False, 'error': f'invalid json: {exc}'}, 400)

        if path == '/api/save':
            uid = str(data.get('uid', '')).strip()
            save_obj = data.get('save')
            if not uid or not isinstance(save_obj, dict):
                return self._send_json({'ok': False, 'error': 'uid and save object required'}, 400)
            conn = get_db()
            ban_info = evaluate_ban_state(conn, uid)
            if ban_info['banned']:
                conn.close()
                return self._send_json({'ok': False, 'banned': True, 'banInfo': ban_info, 'error': '계정 이용이 제한되었습니다.'}, 403)
            ts = now_ms()
            save_obj['_updatedAt'] = ts
            cmd_name = str(save_obj.get('commanderName', '지휘관'))[:20]
            with conn:
                conn.execute(
                    """
                    INSERT INTO users (uid, commander_name, save_json, updated_at, created_at, last_login_at)
                    VALUES (?, ?, ?, ?, ?, ?)
                    ON CONFLICT(uid) DO UPDATE SET
                        commander_name = excluded.commander_name,
                        save_json = excluded.save_json,
                        updated_at = excluded.updated_at,
                        last_login_at = excluded.last_login_at
                    """,
                    (uid, cmd_name, json.dumps(save_obj, ensure_ascii=False), ts, ts, ts),
                )
                upsert_ranking_row(conn, uid, data.get('ranking'), ts)
            server_mail = fetch_unclaimed_mail(conn, uid)
            conn.close()
            return self._send_json({'ok': True, 'updatedAt': ts, 'banInfo': ban_info, 'serverMail': server_mail})

        if path == '/api/rankings':
            uid = str(data.get('uid', '')).strip()
            if not uid:
                return self._send_json({'ok': False, 'error': 'missing uid'}, 400)
            ts = now_ms()
            conn = get_db()
            ban_info = evaluate_ban_state(conn, uid)
            if ban_info['banned']:
                conn.close()
                return self._send_json({'ok': False, 'banned': True, 'banInfo': ban_info}, 403)
            with conn:
                upsert_ranking_row(conn, uid, data, ts)
            conn.close()
            return self._send_json({'ok': True, 'updatedAt': ts})

        if path == '/api/mailbox/claim':
            uid = str(data.get('uid', '')).strip()
            mail_ids = data.get('mailIds', [])
            if not uid or not isinstance(mail_ids, list):
                return self._send_json({'ok': False, 'error': 'uid and mailIds required'}, 400)
            conn = get_db()
            with conn:
                for mid in mail_ids:
                    conn.execute(
                        'UPDATE server_mail SET claimed = 1 WHERE uid = ? AND mail_id = ?',
                        (uid, str(mid)),
                    )
            conn.close()
            return self._send_json({'ok': True, 'claimed': len(mail_ids)})

        # ---------------- GOOGLE EMAIL & APPLE OAUTH LOGIN / LINKING ----------------
        if path == '/api/auth/login':
            provider = str(data.get('provider', '')).strip().lower()
            if provider not in ('google', 'apple'):
                return self._send_json({'ok': False, 'error': '지원되는 로그인 제공자는 google 또는 apple 입니다.'}, 400)

            id_token = str(data.get('idToken', '')).strip()
            jwt_claims = decode_jwt_payload_unverified(id_token)
            email = str(data.get('email') or jwt_claims.get('email') or '').strip().lower()
            oauth_sub = str(data.get('oauthSub') or jwt_claims.get('sub') or '').strip()
            display_name = str(data.get('displayName') or jwt_claims.get('name') or '').strip()[:20]

            if not email or '@' not in email or '.' not in email.split('@')[-1]:
                return self._send_json({'ok': False, 'error': '올바른 이메일 주소를 입력해 주세요.'}, 400)

            current_uid = str(data.get('currentUid', '')).strip()
            link_guest = bool(data.get('linkGuest', True))
            incoming_save = data.get('save') if isinstance(data.get('save'), dict) else None
            incoming_ranking = data.get('ranking') if isinstance(data.get('ranking'), dict) else None

            account_key = f'{provider}:{email}'
            ts = now_ms()
            conn = get_db()
            existing_acc = conn.execute(
                'SELECT uid, display_name FROM auth_accounts WHERE account_key = ?',
                (account_key,),
            ).fetchone()

            switched_account = False
            linked_guest = False

            if existing_acc:
                target_uid = existing_acc['uid']
                switched_account = bool(current_uid and current_uid != target_uid)
                with conn:
                    conn.execute(
                        'UPDATE auth_accounts SET last_login_at = ?, display_name = COALESCE(NULLIF(?, \'\'), display_name) WHERE account_key = ?',
                        (ts, display_name, account_key),
                    )
                    conn.execute(
                        'UPDATE users SET auth_provider = ?, email = ?, last_login_at = ? WHERE uid = ?',
                        (provider, email, ts, target_uid),
                    )
            else:
                # Check if current_uid can be linked (not already bound to another OAuth account)
                can_reuse_current = False
                if link_guest and current_uid and not current_uid.startswith('npc_'):
                    already_bound = conn.execute(
                        'SELECT 1 FROM auth_accounts WHERE uid = ?',
                        (current_uid,),
                    ).fetchone()
                    if not already_bound:
                        can_reuse_current = True

                if can_reuse_current:
                    target_uid = current_uid
                    linked_guest = True
                else:
                    short_hash = uuid.uuid5(uuid.NAMESPACE_DNS, account_key).hex[:12]
                    target_uid = f'u_{provider}_{short_hash}'

                save_to_store = dict(incoming_save) if incoming_save else {'commanderName': display_name or email.split('@')[0][:12]}
                if display_name and (not save_to_store.get('commanderName') or save_to_store.get('commanderName', '').startswith('지휘관_')):
                    save_to_store['commanderName'] = display_name[:12]
                save_to_store['_updatedAt'] = ts
                cmd_name = str(save_to_store.get('commanderName') or display_name or '지휘관')[:20]

                with conn:
                    conn.execute(
                        """
                        INSERT INTO auth_accounts (account_key, provider, email, display_name, oauth_sub, uid, created_at, last_login_at)
                        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                        """,
                        (account_key, provider, email, cmd_name, oauth_sub, target_uid, ts, ts),
                    )
                    conn.execute(
                        """
                        INSERT INTO users (uid, commander_name, save_json, updated_at, auth_provider, email, oauth_sub, created_at, last_login_at)
                        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                        ON CONFLICT(uid) DO UPDATE SET
                            commander_name = excluded.commander_name,
                            save_json = CASE WHEN ? THEN excluded.save_json ELSE users.save_json END,
                            updated_at = excluded.updated_at,
                            auth_provider = excluded.auth_provider,
                            email = excluded.email,
                            oauth_sub = excluded.oauth_sub,
                            last_login_at = excluded.last_login_at
                        """,
                        (
                            target_uid,
                            cmd_name,
                            json.dumps(save_to_store, ensure_ascii=False),
                            ts,
                            provider,
                            email,
                            oauth_sub,
                            ts,
                            ts,
                            1 if incoming_save else 0,
                        ),
                    )
                    if incoming_ranking:
                        rk_copy = dict(incoming_ranking)
                        rk_copy['name'] = cmd_name
                        upsert_ranking_row(conn, target_uid, rk_copy, ts)

            ensure_welcome_mail(conn, target_uid)
            ban_info = evaluate_ban_state(conn, target_uid)
            u_row = conn.execute('SELECT save_json, updated_at, commander_name FROM users WHERE uid = ?', (target_uid,)).fetchone()
            stored_save = json.loads(u_row['save_json']) if u_row else None
            stored_ts = int(u_row['updated_at']) if u_row else ts
            server_mail = fetch_unclaimed_mail(conn, target_uid)
            conn.close()

            return self._send_json({
                'ok': True,
                'uid': target_uid,
                'account': {
                    'provider': provider,
                    'email': email,
                    'displayName': (u_row['commander_name'] if u_row else display_name) or email.split('@')[0],
                },
                'switchedAccount': switched_account,
                'linkedGuest': linked_guest,
                'save': stored_save,
                'saveUpdatedAt': stored_ts,
                'serverMail': server_mail,
                'banInfo': ban_info,
            })

        if path == '/api/auth/logout':
            return self._send_json({'ok': True})

        if path == '/api/auth/delete_account':
            uid = str(data.get('uid', '')).strip()
            confirm_text = str(data.get('confirm', '')).strip()
            if not uid or uid.startswith('npc_'):
                return self._send_json({'ok': False, 'error': '유효한 계정 UID가 필요합니다.'}, 400)
            if confirm_text not in ('DELETE', '탈퇴'):
                return self._send_json({'ok': False, 'error': '탈퇴 확인 문구가 일치하지 않습니다.'}, 400)
            conn = get_db()
            with conn:
                conn.execute('DELETE FROM auth_accounts WHERE uid = ?', (uid,))
                conn.execute('DELETE FROM users WHERE uid = ?', (uid,))
                conn.execute('DELETE FROM rankings WHERE uid = ?', (uid,))
                conn.execute('DELETE FROM server_mail WHERE uid = ?', (uid,))
                conn.execute('DELETE FROM inquiries WHERE uid = ?', (uid,))
                conn.execute('DELETE FROM user_consents WHERE uid = ?', (uid,))
                # Anonymize statutory e-commerce payment records without retaining personal UID
                conn.execute("UPDATE billing_receipts SET uid = 'deleted_account' WHERE uid = ?", (uid,))
            conn.close()
            return self._send_json({'ok': True, 'deleted': True, 'deletedUid': uid})

        if path == '/api/compliance/consent':
            uid = str(data.get('uid', '')).strip()
            if not uid:
                return self._send_json({'ok': False, 'error': 'missing uid'}, 400)
            ver = str(data.get('version', '2026.12')).strip()[:20]
            terms_ok = 1 if data.get('terms', True) else 0
            priv_ok = 1 if data.get('privacy', True) else 0
            age_ok = 1 if data.get('age14', True) else 0
            mkt_ok = 1 if data.get('marketing', False) else 0
            agreed_at = str(data.get('agreedAt') or now_str())[:32]
            ts = now_ms()
            conn = get_db()
            with conn:
                conn.execute(
                    """
                    INSERT INTO user_consents (uid, consent_version, terms_agreed, privacy_agreed, age14_agreed, marketing_agreed, agreed_at, updated_ms)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                    ON CONFLICT(uid) DO UPDATE SET
                        consent_version = excluded.consent_version,
                        terms_agreed = excluded.terms_agreed,
                        privacy_agreed = excluded.privacy_agreed,
                        age14_agreed = excluded.age14_agreed,
                        marketing_agreed = excluded.marketing_agreed,
                        agreed_at = excluded.agreed_at,
                        updated_ms = excluded.updated_ms
                    """,
                    (uid, ver, terms_ok, priv_ok, age_ok, mkt_ok, agreed_at, ts),
                )
            conn.close()
            return self._send_json({'ok': True, 'version': ver, 'agreedAt': agreed_at})

        if path == '/api/billing/verify':
            uid = str(data.get('uid', '')).strip()
            product_id = str(data.get('productId', '')).strip()[:64]
            sku = str(data.get('sku', '')).strip()[:80]
            platform = str(data.get('platform', 'web')).strip()[:24]
            receipt_token = str(data.get('receiptToken', '')).strip()[:4000]
            tx_id = str(data.get('txId', '')).strip()[:80] or f'tx_{int(time.time())}_{uuid.uuid4().hex[:8]}'
            if not uid or not product_id:
                return self._send_json({'ok': False, 'error': 'uid와 productId가 필요합니다.'}, 400)

            ok_iap, iap_err, iap_meta = verify_iap_receipt(platform, product_id, sku, receipt_token)
            if not ok_iap:
                return self._send_json({'ok': False, 'verified': False, 'error': iap_err, 'verificationMode': iap_meta.get('mode')}, 403)

            canon = iap_meta['canonical']
            canon_sku = canon['sku']
            canon_title = str(data.get('title') or canon['title'])[:80]
            canon_price = int(canon['priceWon'])

            conn = get_db()
            ban_info = evaluate_ban_state(conn, uid)
            if ban_info['banned']:
                conn.close()
                return self._send_json({'ok': False, 'error': '이용이 제한된 계정입니다.'}, 403)

            existing = conn.execute('SELECT tx_id, created_at FROM billing_receipts WHERE tx_id = ?', (tx_id,)).fetchone()
            if existing:
                conn.close()
                return self._send_json({
                    'ok': True,
                    'verified': True,
                    'alreadyProcessed': True,
                    'txId': tx_id,
                    'productId': product_id,
                    'verificationMode': iap_meta.get('mode'),
                    'createdAt': existing['created_at'],
                })

            created_at = now_str()
            created_ms = now_ms()
            with conn:
                conn.execute(
                    """
                    INSERT INTO billing_receipts (tx_id, uid, product_id, sku, title, price_won, platform, receipt_token, status, created_at, created_ms)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'verified', ?, ?)
                    """,
                    (tx_id, uid, product_id, canon_sku, canon_title, canon_price, platform, receipt_token[:2000], created_at, created_ms),
                )
            conn.close()
            return self._send_json({
                'ok': True,
                'verified': True,
                'alreadyProcessed': False,
                'txId': tx_id,
                'productId': product_id,
                'sku': canon_sku,
                'priceWon': canon_price,
                'platform': platform,
                'verificationMode': iap_meta.get('mode'),
                'createdAt': created_at,
            })

        # ---------------- PLAYER CUSTOMER INQUIRIES ----------------
        if path == '/api/inquiries':
            uid = str(data.get('uid', '')).strip()
            category = str(data.get('category', 'bug')).strip()
            title = str(data.get('title', '')).strip()[:80]
            content = str(data.get('content', '')).strip()[:2000]
            commander_name = str(data.get('commanderName', '지휘관')).strip()[:20]
            client_meta = str(data.get('clientMeta', '')).strip()[:300]

            if not uid:
                return self._send_json({'ok': False, 'error': 'UID가 필요합니다.'}, 400)
            if not title or not content:
                return self._send_json({'ok': False, 'error': '문의 제목과 내용을 모두 입력해 주세요.'}, 400)
            if category not in ('bug', 'suggest', 'account', 'payment', 'ban_appeal', 'other'):
                category = 'other'

            conn = get_db()
            auth_info = get_user_auth_info(conn, uid)
            inq_id = f'inq_{int(time.time())}_{uuid.uuid4().hex[:6]}'
            created_str = now_str()
            created_ms = now_ms()
            with conn:
                conn.execute(
                    """
                    INSERT INTO inquiries (
                        inquiry_id, uid, commander_name, email, provider,
                        category, title, content, client_meta, status, created_at, created_ms
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?)
                    """,
                    (
                        inq_id,
                        uid,
                        commander_name,
                        auth_info.get('email', ''),
                        auth_info.get('provider', 'guest'),
                        category,
                        title,
                        content,
                        client_meta,
                        created_str,
                        created_ms,
                    ),
                )
            conn.close()
            return self._send_json({
                'ok': True,
                'inquiry': {
                    'id': inq_id,
                    'uid': uid,
                    'commanderName': commander_name,
                    'category': category,
                    'title': title,
                    'content': content,
                    'status': 'pending',
                    'adminReply': '',
                    'repliedAt': '',
                    'createdAt': created_str,
                    'createdMs': created_ms,
                },
            })

        # ---------------- ADMIN POST ENDPOINTS ----------------
        if path == '/api/admin/inquiries/reply':
            if not self._check_admin(qs):
                return
            inq_id = str(data.get('inquiryId', '')).strip()
            reply_text = str(data.get('reply', '')).strip()[:2000]
            rewards = sanitize_rewards(data.get('rewards') or {})
            if not inq_id or not reply_text:
                return self._send_json({'ok': False, 'error': '문의 ID와 답변 내용을 입력해 주세요.'}, 400)

            conn = get_db()
            row = conn.execute('SELECT uid, title FROM inquiries WHERE inquiry_id = ?', (inq_id,)).fetchone()
            if not row:
                conn.close()
                return self._send_json({'ok': False, 'error': '해당 문의를 찾을 수 없습니다.'}, 404)

            replied_at = now_str()
            mail_sent = False
            with conn:
                conn.execute(
                    """
                    UPDATE inquiries
                    SET status = 'answered', admin_reply = ?, replied_at = ?, reward_json = ?
                    WHERE inquiry_id = ?
                    """,
                    (reply_text, replied_at, json.dumps(rewards, ensure_ascii=False), inq_id),
                )
                if has_any_reward(rewards):
                    mail_id = f'inq_rw_{inq_id}_{uuid.uuid4().hex[:4]}'
                    conn.execute(
                        """
                        INSERT INTO server_mail (mail_id, uid, title, body, sent_at, rewards_json, claimed)
                        VALUES (?, ?, ?, ?, ?, ?, 0)
                        """,
                        (
                            mail_id,
                            row['uid'],
                            f"[고객센터 답변 보상] {row['title'][:28]}",
                            f'문의하신 내용에 대한 답변과 함께 보상이 지급되었습니다: {reply_text[:90]}',
                            replied_at,
                            json.dumps(rewards, ensure_ascii=False),
                        ),
                    )
                    mail_sent = True
            conn.close()
            return self._send_json({'ok': True, 'repliedAt': replied_at, 'mailSent': mail_sent})

        if path == '/api/admin/users/ban':
            if not self._check_admin(qs):
                return
            target_uid = str(data.get('uid', '')).strip()
            action = str(data.get('action', 'ban')).strip().lower()
            policy_code = str(data.get('policyCode', 'CUSTOM')).strip()[:40] or 'CUSTOM'
            reason = str(data.get('reason', '운영 정책 위반')).strip()[:240] or '운영 정책 위반'
            duration_hours = float(data.get('durationHours', 0) or 0)
            remove_ranking = bool(data.get('removeRanking', False))

            if not target_uid:
                return self._send_json({'ok': False, 'error': '대상 유저 UID가 필요합니다.'}, 400)

            conn = get_db()
            u_row = conn.execute('SELECT commander_name FROM users WHERE uid = ?', (target_uid,)).fetchone()
            cmd_name = str(u_row['commander_name']) if u_row and u_row['commander_name'] else '지휘관'
            if not u_row:
                ts = now_ms()
                with conn:
                    conn.execute(
                        'INSERT INTO users (uid, commander_name, save_json, updated_at, created_at) VALUES (?, ?, ?, ?, ?)',
                        (target_uid, cmd_name, '{}', ts, ts),
                    )

            log_id = f'sanc_{int(time.time())}_{uuid.uuid4().hex[:6]}'
            c_str = now_str()
            c_ms = now_ms()
            ins_log_sql = (
                'INSERT INTO sanction_logs (log_id, uid, commander_name, policy_code, action, duration_hours, reason, remove_ranking, created_at, created_ms) '
                'VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
            )

            if action == 'unban':
                with conn:
                    conn.execute(
                        "UPDATE users SET banned = 0, ban_reason = '', ban_until = 0 WHERE uid = ?",
                        (target_uid,),
                    )
                    conn.execute(ins_log_sql, (log_id, target_uid, cmd_name, 'UNBAN', 'unban', 0, reason or '관리자 제재 해제', 0, c_str, c_ms))
                conn.close()
                return self._send_json({'ok': True, 'uid': target_uid, 'action': 'unban', 'banned': False})

            if action in ('warn', 'rank_strip'):
                with conn:
                    if remove_ranking or action == 'rank_strip':
                        conn.execute('DELETE FROM rankings WHERE uid = ?', (target_uid,))
                    mail_id = f'sanc_notice_{log_id}'
                    notice_title = '[사령부 운영정책 경고 안내]' if action == 'warn' else '[사령부 랭킹 기록 말소 통보]'
                    conn.execute(
                        'INSERT INTO server_mail (mail_id, uid, title, body, sent_at, rewards_json, claimed) VALUES (?, ?, ?, ?, ?, ?, 0)',
                        (mail_id, target_uid, notice_title, f'사유: {reason} (이의신청: 고객문의 > 제재 이의신청)', c_str, '{}'),
                    )
                    conn.execute(ins_log_sql, (log_id, target_uid, cmd_name, policy_code, action, 0, reason, 1 if (remove_ranking or action == 'rank_strip') else 0, c_str, c_ms))
                conn.close()
                return self._send_json({
                    'ok': True,
                    'uid': target_uid,
                    'action': action,
                    'banned': False,
                    'rankingRemoved': bool(remove_ranking or action == 'rank_strip'),
                })

            ban_until = int(c_ms + duration_hours * 3600000) if duration_hours > 0 else 0
            with conn:
                conn.execute(
                    'UPDATE users SET banned = 1, ban_reason = ?, ban_until = ? WHERE uid = ?',
                    (reason, ban_until, target_uid),
                )
                if remove_ranking:
                    conn.execute('DELETE FROM rankings WHERE uid = ?', (target_uid,))
                conn.execute(ins_log_sql, (log_id, target_uid, cmd_name, policy_code, 'ban', duration_hours, reason, 1 if remove_ranking else 0, c_str, c_ms))
            conn.close()
            return self._send_json({
                'ok': True,
                'uid': target_uid,
                'action': 'ban',
                'banned': True,
                'banReason': reason,
                'banUntil': ban_until,
                'permanent': (ban_until == 0),
                'rankingRemoved': remove_ranking,
            })

        if path == '/api/admin/rewards/preview':
            if not self._check_admin(qs):
                return
            mode = str(data.get('mode', 'individual')).strip().lower()
            target_query = str(data.get('targetQuery', '')).strip()
            condition_expr = str(data.get('conditionExpr', '')).strip()
            conn = get_db()
            profiles = build_enriched_user_profiles(conn)
            conn.close()
            try:
                matched, summary = filter_users_by_reward_target(profiles, mode, target_query, condition_expr)
            except ValueError as exc:
                return self._send_json({'ok': False, 'error': str(exc)}, 400)
            return self._send_json({
                'ok': True,
                'mode': mode,
                'summary': summary,
                'totalUsers': len(profiles),
                'matchedCount': len(matched),
                'matchedUsers': matched[:100],
            })

        if path == '/api/admin/rewards/send':
            if not self._check_admin(qs):
                return
            mode = str(data.get('mode', 'individual')).strip().lower()
            target_query = str(data.get('targetQuery', '')).strip()
            condition_expr = str(data.get('conditionExpr', '')).strip()
            title = str(data.get('title', '[사령부 운영팀 특별 보급]')).strip()[:80] or '[사령부 운영팀 특별 보급]'
            body_txt = str(data.get('body', '사령부 운영팀에서 지급한 보급품입니다. 우편함에서 수령해 주세요.')).strip()[:400]
            rewards = sanitize_rewards(data.get('rewards') or {})

            if not has_any_reward(rewards):
                return self._send_json({'ok': False, 'error': '최소 1개 이상의 보상 수량을 입력해 주세요.'}, 400)

            conn = get_db()
            profiles = build_enriched_user_profiles(conn)
            try:
                matched, summary = filter_users_by_reward_target(profiles, mode, target_query, condition_expr)
            except ValueError as exc:
                conn.close()
                return self._send_json({'ok': False, 'error': str(exc)}, 400)

            if mode != 'all' and len(matched) == 0:
                conn.close()
                return self._send_json({'ok': False, 'error': '조건에 일치하는 대상 유저가 0명입니다.'}, 400)

            bcast_id = f'rw_{int(time.time())}_{uuid.uuid4().hex[:6]}'
            sent_at = now_str()
            created_ms = now_ms()
            rewards_str = json.dumps(rewards, ensure_ascii=False)

            with conn:
                conn.execute(
                    """
                    INSERT INTO reward_broadcasts (
                        broadcast_id, mode, target_summary, condition_expr, title, body,
                        sent_at, rewards_json, recipient_count, created_ms
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        bcast_id,
                        mode,
                        summary,
                        condition_expr if mode == 'conditional' else target_query,
                        title,
                        body_txt,
                        sent_at,
                        rewards_str,
                        len(matched),
                        created_ms,
                    ),
                )
                for p in matched:
                    mail_id = f"bcast_{bcast_id}_{p['uid']}"
                    conn.execute(
                        """
                        INSERT OR IGNORE INTO server_mail (mail_id, uid, title, body, sent_at, rewards_json, claimed)
                        VALUES (?, ?, ?, ?, ?, ?, 0)
                        """,
                        (mail_id, p['uid'], title, body_txt, sent_at, rewards_str),
                    )
            conn.close()
            return self._send_json({
                'ok': True,
                'broadcastId': bcast_id,
                'mode': mode,
                'summary': summary,
                'recipientCount': len(matched),
                'sentAt': sent_at,
            })

        return self._send_json({'ok': False, 'error': 'unknown endpoint'}, 404)


def main():
    port = int(sys.argv[1]) if len(sys.argv) > 1 else int(os.environ.get('PORT', '8765'))
    init_db()
    server = ThreadingHTTPServer(('0.0.0.0', port), SgrRequestHandler)
    print(f'[Steel Gear Rogue Live Server] Listening on 0.0.0.0:{port} (Admin: /admin, DB: {DB_PATH})')
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print('\nShutting down server...')
        server.server_close()


if __name__ == '__main__':
    main()
