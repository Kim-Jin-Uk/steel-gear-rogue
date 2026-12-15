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
import urllib.parse
import uuid
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

REPO_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
DATA_DIR = os.path.join(os.path.dirname(__file__), 'data')
os.makedirs(DATA_DIR, exist_ok=True)
DB_PATH = os.path.join(DATA_DIR, 'sgr_server.sqlite3')
ADMIN_KEY = os.environ.get('SGR_ADMIN_KEY', 'sgr-admin-2026')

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
    return out


def has_any_reward(rw: dict) -> bool:
    return any(int(v or 0) > 0 for v in (rw or {}).values())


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


# Safe AST Evaluator for Admin Conditional Reward Expressions
ALLOWED_CONDITION_VARS = {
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
            'battlePassPaid': False, 'banned': False, 'True': True, 'False': False,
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
        key = self.headers.get('X-Admin-Key') or (qs.get('adminKey', [''])[0])
        if key != ADMIN_KEY:
            self._send_json({'ok': False, 'error': '관리자 인증 키가 올바르지 않습니다.'}, 401)
            return False
        return True

    def do_GET(self):
        parsed = urllib.parse.urlparse(self.path)
        path = parsed.path
        qs = urllib.parse.parse_qs(parsed.query)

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
            return self._send_json({
                'ok': True,
                'stats': stats,
                'users': profiles,
                'inquiries': inquiries,
                'broadcasts': broadcasts,
                'allowedVars': sorted([v for v in ALLOWED_CONDITION_VARS if v not in ('True', 'False')]),
            })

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
            reason = str(data.get('reason', '운영 정책 위반')).strip()[:200] or '운영 정책 위반'
            duration_hours = float(data.get('durationHours', 0) or 0)

            if not target_uid:
                return self._send_json({'ok': False, 'error': '대상 유저 UID가 필요합니다.'}, 400)

            conn = get_db()
            exists = conn.execute('SELECT 1 FROM users WHERE uid = ?', (target_uid,)).fetchone()
            if not exists:
                # Create stub user row if banning a UID before save push
                ts = now_ms()
                with conn:
                    conn.execute(
                        'INSERT INTO users (uid, commander_name, save_json, updated_at, created_at) VALUES (?, ?, ?, ?, ?)',
                        (target_uid, '지휘관', '{}', ts, ts),
                    )

            if action == 'unban':
                with conn:
                    conn.execute(
                        "UPDATE users SET banned = 0, ban_reason = '', ban_until = 0 WHERE uid = ?",
                        (target_uid,),
                    )
                conn.close()
                return self._send_json({'ok': True, 'uid': target_uid, 'banned': False})

            ban_until = int(now_ms() + duration_hours * 3600000) if duration_hours > 0 else 0
            with conn:
                conn.execute(
                    'UPDATE users SET banned = 1, ban_reason = ?, ban_until = ? WHERE uid = ?',
                    (reason, ban_until, target_uid),
                )
            conn.close()
            return self._send_json({
                'ok': True,
                'uid': target_uid,
                'banned': True,
                'banReason': reason,
                'banUntil': ban_until,
                'permanent': (ban_until == 0),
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
