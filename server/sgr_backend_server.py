#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Steel Gear Rogue — Live Backend & Static PWA Server (Firebase-Compatible Schema)
================================================================================
Serves both the static web/PWA client AND real persistent REST API endpoints
backed by SQLite (`server/data/sgr_server.sqlite3`), matching the exact schema
used by Firebase Realtime Database (`public/cloud_backend.js`).
"""

import json
import os
import sqlite3
import sys
import time
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse

REPO_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
DATA_DIR = os.path.join(REPO_ROOT, 'server', 'data')
DB_PATH = os.path.join(DATA_DIR, 'sgr_server.sqlite3')

LIVE_GAME_CONFIG = {
    "configVersion": "2026.12.15-v6",
    "serverNotice": "LIVE SERVER 연동 활성화 — 인게임 만렙 Lv.30 개편 & 우측 시점 터치패드 적용",
    "maxIngameLevel": 30,
    "xpCurve": {"base": 68, "linear": 38, "powExp": 1.62, "powMult": 14.5},
    "raidComingSoon": True,
    "gachaRates": {
        "sPlusTicket": 0.005,
        "sPlusGear": 0.020,
        "sGear": 0.075,
        "aGear": 0.900
    },
    "firstBuyPacks": [
        {"id": "fb3900",  "priceWon": 3900,  "title": "초회 선봉 보급 패키지",       "tag": "1회 한정 · 초회 입문", "crystals": 12000,  "samples": 10000,  "blueprints": 0,    "tickets": 0, "bonusSPlusWeapon": True,  "booster": False, "desc": "12,000 크리스탈 + S+ 주무기(랜덤 속성) 1정 + 연구 샘플 10,000"},
        {"id": "fb9900",  "priceWon": 9900,  "title": "초회 전술 기동 패키지",       "tag": "1회 한정 · S+ 선택권", "crystals": 35000,  "samples": 0,      "blueprints": 150,  "tickets": 1, "bonusSPlusWeapon": False, "booster": False, "desc": "35,000 크리스탈 + S+ 장비 선택권 1매 + 장비 설계도 150"},
        {"id": "fb39000", "priceWon": 39000, "title": "초회 기갑 사단장 패키지",     "tag": "1회 한정 · 영구 보상 +30%", "crystals": 145000, "samples": 50000,  "blueprints": 350,  "tickets": 2, "bonusSPlusWeapon": False, "booster": True,  "desc": "145,000 크리스탈 + S+ 장비 선택권 2매 + 샘플 50,000 · 설계도 350 + 영구 전투보상 +30%"},
        {"id": "fb99000", "priceWon": 99000, "title": "초회 최고사령부 결전 패키지", "tag": "1회 한정 · 최고 효율", "crystals": 380000, "samples": 150000, "blueprints": 1000, "tickets": 5, "bonusSPlusWeapon": False, "booster": True,  "desc": "380,000 크리스탈 + S+ 장비 선택권 5매 + 샘플 150,000 · 설계도 1,000 + 영구 전투보상 +30%"}
    ],
    "regularCrystalPacks": [
        {"id": "reg5k",   "crystals": 5000,   "priceWon": 5500,   "title": "5,000 크리스탈 보급"},
        {"id": "reg25k",  "crystals": 25000,  "priceWon": 27500,  "title": "25,000 크리스탈 보급"},
        {"id": "reg50k",  "crystals": 50000,  "priceWon": 55000,  "title": "50,000 크리스탈 보급"},
        {"id": "reg100k", "crystals": 100000, "priceWon": 109000, "title": "100,000 크리스탈 보급"}
    ]
}

SEED_RANKINGS = [
    ("npc_01", "아스트랄황제",   "오메가 세라핌",       685000, 60, 2540, 964000, 0),
    ("npc_02", "크로노스사령관", "크로노스 아크 타이탄", 590000, 60, 2290, 842000, 0),
    ("npc_03", "청룡기갑사단",   "청룡 아스트랄 드래곤", 512000, 60, 2050, 731000, 0),
    ("npc_04", "발키리선봉장",   "네메시스 오버로드",   394000, 60, 1810, 615000, 0),
    ("npc_05", "강철의샤크",     "샤크탱크",           312000, 58, 1640, 528000, 0),
    ("npc_06", "레이스암살단",   "레이스 팬텀",        258000, 55, 1490, 451000, 0),
    ("npc_07", "사막의독침",     "데저트 스콜피온",    214000, 51, 1320, 389000, 0),
    ("npc_08", "성역의팔라딘",   "이지스 팔라딘",      175000, 47, 1180, 324000, 0),
    ("npc_09", "설원울프팩",     "펜리르 울프하운드",   138000, 43, 1020, 268000, 0),
    ("npc_10", "골리앗함대장",   "골리앗 드론모함",    106000, 38, 910,  215000, 0),
    ("npc_11", "용광로돌격병",   "이그니스 살라만더",   78000,  32, 780,  162000, 0),
    ("npc_12", "라이노공성대",   "라이노 바스티온",    52000,  24, 640,  118000, 0),
    ("npc_13", "전선지휘관K",    "샤크탱크",           35000,  17, 510,  84000,  0),
    ("npc_14", "스틸뱅가드",     "SGR-01 뱅가드",      21500,  10, 380,  49000,  0),
    ("npc_15", "신임기갑병77",   "SGR-01 뱅가드",      9800,   4,  210,  18000,  0),
]


def get_db():
    os.makedirs(DATA_DIR, exist_ok=True)
    conn = sqlite3.connect(DB_PATH, timeout=10)
    conn.row_factory = sqlite3.Row
    return conn


def init_db():
    with get_db() as conn:
        conn.executescript("""
            CREATE TABLE IF NOT EXISTS users (
                uid TEXT PRIMARY KEY,
                commander_name TEXT,
                save_json TEXT NOT NULL,
                updated_at INTEGER NOT NULL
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
        """)
        now_ms = int(time.time() * 1000)
        cur = conn.execute("SELECT COUNT(*) AS cnt FROM rankings")
        if cur.fetchone()["cnt"] == 0:
            for row in SEED_RANKINGS:
                conn.execute(
                    """INSERT OR IGNORE INTO rankings
                       (uid, name, ch, power, stars, endless_sec, endless_score, raid_damage, updated_at)
                       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                    (*row, now_ms),
                )
        conn.commit()


def ensure_welcome_server_mail(conn, uid):
    welcome_id = f"srv_welcome_{uid}"
    cur = conn.execute("SELECT mail_id FROM server_mail WHERE mail_id = ?", (welcome_id,))
    if cur.fetchone() is None:
        sent_str = time.strftime("%m/%d %H:%M")
        rewards = {"crystals": 1500, "samples": 2000, "blueprints": 20, "tickets": 0, "raidCores": 0, "urppWeapon": 0}
        conn.execute(
            """INSERT INTO server_mail (mail_id, uid, title, body, sent_at, rewards_json, claimed)
               VALUES (?, ?, ?, ?, ?, ?, 0)""",
            (
                welcome_id,
                uid,
                "[서버 연동 완료] 사령부 클라우드 동기화 보급품",
                "실시간 서버 데이터베이스 연동이 확인되어 초기 지원 물자가 지급되었습니다.",
                sent_str,
                json.dumps(rewards, ensure_ascii=False),
            ),
        )
        conn.commit()


def query_rankings_list(conn):
    rows = conn.execute(
        "SELECT uid, name, ch, power, stars, endless_sec, endless_score, raid_damage, updated_at FROM rankings"
    ).fetchall()
    return [
        {
            "uid": r["uid"],
            "name": r["name"],
            "ch": r["ch"],
            "power": r["power"],
            "stars": r["stars"],
            "endlessSec": r["endless_sec"],
            "endlessScore": r["endless_score"],
            "raidDamage": r["raid_damage"],
            "updatedAt": r["updated_at"],
        }
        for r in rows
    ]


def query_user_mail(conn, uid):
    ensure_welcome_server_mail(conn, uid)
    rows = conn.execute(
        "SELECT mail_id, title, body, sent_at, rewards_json, claimed FROM server_mail WHERE uid = ? ORDER BY rowid DESC",
        (uid,),
    ).fetchall()
    out = []
    for r in rows:
        out.append({
            "id": r["mail_id"],
            "title": r["title"],
            "body": r["body"],
            "sentAt": r["sent_at"],
            "rewards": json.loads(r["rewards_json"]),
            "claimed": bool(r["claimed"]),
            "fromServer": True,
        })
    return out


class SgrApiAndStaticHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=REPO_ROOT, **kwargs)

    def _send_json(self, payload, status=200):
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, PUT, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type, Authorization")
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def do_OPTIONS(self):
        self.send_response(204)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, PUT, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type, Authorization")
        self.end_headers()

    def do_GET(self):
        parsed = urlparse(self.path)
        path = parsed.path
        qs = parse_qs(parsed.query)

        if path == "/api/health":
            return self._send_json({"ok": True, "provider": "sgr-sqlite-cloud", "ts": int(time.time() * 1000)})

        if path == "/api/config":
            return self._send_json({"ok": True, "config": LIVE_GAME_CONFIG})

        if path == "/api/bootstrap":
            uid = (qs.get("uid", ["guest"])[0] or "guest")[:64]
            with get_db() as conn:
                u = conn.execute("SELECT save_json, updated_at FROM users WHERE uid = ?", (uid,)).fetchone()
                saved = json.loads(u["save_json"]) if u else None
                updated_at = u["updated_at"] if u else 0
                rankings = query_rankings_list(conn)
                server_mail = query_user_mail(conn, uid)
            return self._send_json({
                "ok": True,
                "provider": "sgr-sqlite-cloud",
                "uid": uid,
                "config": LIVE_GAME_CONFIG,
                "save": saved,
                "saveUpdatedAt": updated_at,
                "rankings": rankings,
                "serverMail": server_mail,
                "serverTimeMs": int(time.time() * 1000),
            })

        if path == "/api/save":
            uid = (qs.get("uid", ["guest"])[0] or "guest")[:64]
            with get_db() as conn:
                u = conn.execute("SELECT save_json, updated_at FROM users WHERE uid = ?", (uid,)).fetchone()
            return self._send_json({
                "ok": True,
                "uid": uid,
                "save": json.loads(u["save_json"]) if u else None,
                "updatedAt": u["updated_at"] if u else 0,
            })

        if path == "/api/rankings":
            with get_db() as conn:
                rankings = query_rankings_list(conn)
            return self._send_json({"ok": True, "rankings": rankings})

        if path == "/api/mailbox":
            uid = (qs.get("uid", ["guest"])[0] or "guest")[:64]
            with get_db() as conn:
                mail = query_user_mail(conn, uid)
            return self._send_json({"ok": True, "mail": mail})

        return super().do_GET()

    def do_POST(self):
        parsed = urlparse(self.path)
        path = parsed.path
        length = int(self.headers.get("Content-Length", "0") or "0")
        raw = self.rfile.read(length) if length > 0 else b"{}"
        try:
            data = json.loads(raw.decode("utf-8"))
        except Exception:
            return self._send_json({"ok": False, "error": "invalid_json"}, 400)

        now_ms = int(time.time() * 1000)

        if path == "/api/save":
            uid = str(data.get("uid") or "guest")[:64]
            save_obj = data.get("save")
            if not isinstance(save_obj, dict):
                return self._send_json({"ok": False, "error": "missing_save"}, 400)
            cmd_name = str(save_obj.get("commanderName") or "지휘관")[:24]
            with get_db() as conn:
                conn.execute(
                    """INSERT INTO users (uid, commander_name, save_json, updated_at)
                       VALUES (?, ?, ?, ?)
                       ON CONFLICT(uid) DO UPDATE SET
                         commander_name = excluded.commander_name,
                         save_json = excluded.save_json,
                         updated_at = excluded.updated_at""",
                    (uid, cmd_name, json.dumps(save_obj, ensure_ascii=False), now_ms),
                )
                ranking = data.get("ranking")
                if isinstance(ranking, dict):
                    conn.execute(
                        """INSERT INTO rankings (uid, name, ch, power, stars, endless_sec, endless_score, raid_damage, updated_at)
                           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                           ON CONFLICT(uid) DO UPDATE SET
                             name = excluded.name,
                             ch = excluded.ch,
                             power = excluded.power,
                             stars = excluded.stars,
                             endless_sec = MAX(rankings.endless_sec, excluded.endless_sec),
                             endless_score = MAX(rankings.endless_score, excluded.endless_score),
                             raid_damage = MAX(rankings.raid_damage, excluded.raid_damage),
                             updated_at = excluded.updated_at""",
                        (
                            uid,
                            str(ranking.get("name") or cmd_name)[:24],
                            str(ranking.get("ch") or "SGR-01 뱅가드")[:32],
                            int(ranking.get("power") or 0),
                            int(ranking.get("stars") or 0),
                            int(ranking.get("endlessSec") or 0),
                            int(ranking.get("endlessScore") or 0),
                            int(ranking.get("raidDamage") or 0),
                            now_ms,
                        ),
                    )
                conn.commit()
                rankings = query_rankings_list(conn)
            return self._send_json({"ok": True, "updatedAt": now_ms, "rankings": rankings})

        if path == "/api/rankings":
            uid = str(data.get("uid") or "guest")[:64]
            with get_db() as conn:
                conn.execute(
                    """INSERT INTO rankings (uid, name, ch, power, stars, endless_sec, endless_score, raid_damage, updated_at)
                       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                       ON CONFLICT(uid) DO UPDATE SET
                         name = excluded.name,
                         ch = excluded.ch,
                         power = excluded.power,
                         stars = excluded.stars,
                         endless_sec = MAX(rankings.endless_sec, excluded.endless_sec),
                         endless_score = MAX(rankings.endless_score, excluded.endless_score),
                         raid_damage = MAX(rankings.raid_damage, excluded.raid_damage),
                         updated_at = excluded.updated_at""",
                    (
                        uid,
                        str(data.get("name") or "지휘관")[:24],
                        str(data.get("ch") or "SGR-01 뱅가드")[:32],
                        int(data.get("power") or 0),
                        int(data.get("stars") or 0),
                        int(data.get("endlessSec") or 0),
                        int(data.get("endlessScore") or 0),
                        int(data.get("raidDamage") or 0),
                        now_ms,
                    ),
                )
                conn.commit()
                rankings = query_rankings_list(conn)
            return self._send_json({"ok": True, "rankings": rankings})

        if path == "/api/mailbox/claim":
            uid = str(data.get("uid") or "guest")[:64]
            mail_ids = data.get("mailIds") or []
            if isinstance(mail_ids, list) and mail_ids:
                with get_db() as conn:
                    for mid in mail_ids:
                        conn.execute("UPDATE server_mail SET claimed = 1 WHERE uid = ? AND mail_id = ?", (uid, str(mid)))
                    conn.commit()
            return self._send_json({"ok": True})

        return self._send_json({"ok": False, "error": "not_found"}, 404)


def main():
    port = int(sys.argv[1]) if len(sys.argv) > 1 else int(os.environ.get("PORT", "8080"))
    init_db()
    server = ThreadingHTTPServer(("0.0.0.0", port), SgrApiAndStaticHandler)
    print(f"[SGR-CLOUD-SERVER] Listening on port {port} (SQLite REST API + Static PWA)")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\n[SGR-CLOUD-SERVER] Shutting down.")
        server.server_close()


if __name__ == "__main__":
    main()
