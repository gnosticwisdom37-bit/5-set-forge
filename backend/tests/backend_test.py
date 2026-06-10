"""5-Set Forge backend pytest suite.

Covers: settings, sessions, achievement engine (first/PR/perfect/level_up/streaks),
streak reset on imperfect, milestone idempotency, sessions list/filter/delete,
stats, CSV export.
"""
import os
import csv
import io
from datetime import datetime, timezone, timedelta

import pytest
import requests

BASE_URL = os.environ["REACT_APP_BACKEND_URL"].rstrip("/") if os.environ.get("REACT_APP_BACKEND_URL") else None
if not BASE_URL:
    # fallback to frontend/.env
    from pathlib import Path
    for line in Path("/app/frontend/.env").read_text().splitlines():
        if line.startswith("REACT_APP_BACKEND_URL"):
            BASE_URL = line.split("=", 1)[1].strip().rstrip("/")

API = f"{BASE_URL}/api"


@pytest.fixture
def client():
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})
    return s


@pytest.fixture(autouse=True)
def _reset_state(client):
    """Reset sessions + achievements before each test; restore default settings."""
    client.post(f"{API}/reset", timeout=10)
    # reset settings to defaults
    client.put(
        f"{API}/settings",
        json={
            "chins_base": 5,
            "pushups_base": 10,
            "squats_base": 20,
            "chins_jump": 1,
            "pushups_jump": 2,
            "squats_jump": 2,
            "required_streak": 1,
            "default_rest": 90,
            "cycle_map": ["chins", "pushups", "squats", "chins", "pushups", "squats", "rest"],
            "theme": "royal_forge",
        },
        timeout=10,
    )
    # Also need to manually zero out streak counters by setting via direct PUT (not exposed)
    # We can leave streak counters from previous tests in DB; required_streak=1 makes them effectively reset on imperfect
    yield


def today():
    return datetime.now(timezone.utc).date().isoformat()


# ---------- Settings --------------------------------------------------------

class TestSettings:
    def test_get_defaults(self, client):
        # Use direct fresh defaults: reset DB settings doc first by manually inserting defaults
        r = client.get(f"{API}/settings")
        assert r.status_code == 200
        d = r.json()
        # required defaults from spec
        assert d["chins_base"] == 5
        assert d["pushups_base"] == 10
        assert d["squats_base"] == 20
        assert d["theme"] in ("royal_forge", "ironwood")
        assert len(d["cycle_map"]) == 7
        assert "id" in d

    def test_update_subset(self, client):
        r = client.put(f"{API}/settings", json={"theme": "ironwood", "chins_base": 7})
        assert r.status_code == 200
        d = r.json()
        assert d["theme"] == "ironwood"
        assert d["chins_base"] == 7
        # verify persistence
        d2 = client.get(f"{API}/settings").json()
        assert d2["theme"] == "ironwood"
        assert d2["chins_base"] == 7

    def test_update_cycle_map(self, client):
        new_map = ["rest", "chins", "pushups", "squats", "rest", "chins", "pushups"]
        r = client.put(f"{API}/settings", json={"cycle_map": new_map})
        assert r.status_code == 200
        assert r.json()["cycle_map"] == new_map


# ---------- Sessions + Achievement engine ------------------------------------

class TestSessions:
    def test_create_rest_session(self, client):
        r = client.post(f"{API}/sessions", json={"date": today(), "exercise": "rest", "sets": []})
        assert r.status_code == 200
        body = r.json()
        assert body["session"]["exercise"] == "rest"
        assert body["session"]["total"] == 0
        assert body["session"]["target"] == 0
        # rest does NOT trigger first_workout
        assert body["unlocked"] == []

    def test_first_workout_achievement(self, client):
        r = client.post(f"{API}/sessions", json={"date": today(), "exercise": "chins", "sets": [3, 3, 3, 3, 3]})
        assert r.status_code == 200
        types = {a["type"] for a in r.json()["unlocked"]}
        assert "first_workout" in types

    def test_personal_record_triggers(self, client):
        # First session: total 15
        client.post(f"{API}/sessions", json={"date": today(), "exercise": "chins", "sets": [3, 3, 3, 3, 3]})
        # Second: higher total 20
        r = client.post(f"{API}/sessions", json={"date": today(), "exercise": "chins", "sets": [4, 4, 4, 4, 4]})
        types = {a["type"] for a in r.json()["unlocked"]}
        assert "personal_record" in types

    def test_perfect_session_and_levelup(self, client):
        # Set required_streak=1, chins_base=1 so perfect triggers level_up
        client.put(f"{API}/settings", json={"chins_base": 1, "required_streak": 1, "chins_jump": 1})
        r = client.post(f"{API}/sessions", json={"date": today(), "exercise": "chins", "sets": [1, 1, 1, 1, 1]})
        assert r.status_code == 200
        types = {a["type"] for a in r.json()["unlocked"]}
        assert "perfect_session" in types
        assert "level_up" in types
        # base bumped
        s = client.get(f"{API}/settings").json()
        assert s["chins_base"] == 2

    def test_imperfect_resets_streak(self, client):
        # required_streak=2 so a perfect session bumps counter to 1 (no level_up yet)
        client.put(f"{API}/settings", json={"chins_base": 1, "required_streak": 2, "chins_jump": 1})
        # perfect session: counter -> 1
        client.post(f"{API}/sessions", json={"date": today(), "exercise": "chins", "sets": [1, 1, 1, 1, 1]})
        s1 = client.get(f"{API}/settings").json()
        assert s1["chins_streak"] == 1
        assert s1["chins_base"] == 1  # no level up yet
        # imperfect session: should reset streak to 0
        client.post(f"{API}/sessions", json={"date": today(), "exercise": "chins", "sets": [1, 1, 1, 0, 1]})
        s2 = client.get(f"{API}/settings").json()
        assert s2["chins_streak"] == 0
        assert s2["chins_base"] == 1

    def test_streak_milestone_idempotent(self, client):
        # Create 3 sessions on 3 consecutive days ending today
        d0 = datetime.now(timezone.utc).date()
        for i in (2, 1, 0):
            day = (d0 - timedelta(days=i)).isoformat()
            client.post(f"{API}/sessions", json={"date": day, "exercise": "chins", "sets": [3, 3, 3, 3, 3]})
        # The 3rd session (today) should produce streak_milestone=3
        ach = client.get(f"{API}/achievements").json()
        sm = [a for a in ach if a["type"] == "streak_milestone" and a["value"] == 3]
        assert len(sm) == 1, f"Expected exactly 1 3-day milestone, found {len(sm)}"

        # Add another session on today (still streak=3) -> should NOT add second milestone
        client.post(f"{API}/sessions", json={"date": d0.isoformat(), "exercise": "pushups", "sets": [5, 5, 5, 5, 5]})
        ach2 = client.get(f"{API}/achievements").json()
        sm2 = [a for a in ach2 if a["type"] == "streak_milestone" and a["value"] == 3]
        assert len(sm2) == 1, "Streak milestone should be idempotent"

    def test_list_sorted_desc_and_filter(self, client):
        d0 = datetime.now(timezone.utc).date()
        client.post(f"{API}/sessions", json={"date": (d0 - timedelta(days=2)).isoformat(), "exercise": "chins", "sets": [3, 3, 3, 3, 3]})
        client.post(f"{API}/sessions", json={"date": (d0 - timedelta(days=1)).isoformat(), "exercise": "pushups", "sets": [5, 5, 5, 5, 5]})
        client.post(f"{API}/sessions", json={"date": d0.isoformat(), "exercise": "chins", "sets": [4, 4, 4, 4, 4]})
        r = client.get(f"{API}/sessions")
        assert r.status_code == 200
        items = r.json()
        dates = [i["date"] for i in items]
        assert dates == sorted(dates, reverse=True)
        # filter
        r2 = client.get(f"{API}/sessions", params={"exercise": "chins"})
        assert all(i["exercise"] == "chins" for i in r2.json())
        assert len(r2.json()) == 2

    def test_delete_session(self, client):
        r = client.post(f"{API}/sessions", json={"date": today(), "exercise": "chins", "sets": [3, 3, 3, 3, 3]})
        sid = r.json()["session"]["id"]
        d = client.delete(f"{API}/sessions/{sid}")
        assert d.status_code == 200
        assert d.json()["deleted"] == sid
        # 404 on second delete
        d2 = client.delete(f"{API}/sessions/{sid}")
        assert d2.status_code == 404


# ---------- Stats / export ----------------------------------------------------

class TestStatsExport:
    def test_stats_shape(self, client):
        client.post(f"{API}/sessions", json={"date": today(), "exercise": "chins", "sets": [3, 3, 3, 3, 3]})
        r = client.get(f"{API}/stats")
        assert r.status_code == 200
        d = r.json()
        assert "per_exercise" in d
        assert "workout_streak" in d
        assert "total_sessions" in d
        for ex in ("chins", "pushups", "squats"):
            assert ex in d["per_exercise"]
            assert "sessions_count" in d["per_exercise"][ex]
            assert "best_total" in d["per_exercise"][ex]
            assert "current_target" in d["per_exercise"][ex]
            assert "current_streak" in d["per_exercise"][ex]
        assert d["per_exercise"]["chins"]["sessions_count"] == 1
        assert d["per_exercise"]["chins"]["best_total"] == 15
        assert d["total_sessions"] == 1
        assert d["workout_streak"] == 1

    def test_export_csv(self, client):
        client.post(f"{API}/sessions", json={"date": today(), "exercise": "chins", "sets": [3, 4, 3, 3, 3], "notes": "good"})
        r = client.get(f"{API}/export.csv")
        assert r.status_code == 200
        text = r.text
        reader = csv.reader(io.StringIO(text))
        rows = list(reader)
        assert rows[0] == ["date", "exercise", "target", "set1", "set2", "set3", "set4", "set5", "total", "notes"]
        assert len(rows) >= 2
        # find chins row
        chin_rows = [r for r in rows[1:] if r[1] == "chins"]
        assert chin_rows
        assert chin_rows[0][8] == "16"  # total



# ---------- New feature tests: PUT session + sound/vibration --------

class TestUpdateSession:
    def test_update_sets_recomputes_total(self, client):
        r = client.post(f"{API}/sessions", json={"date": today(), "exercise": "chins", "sets": [3, 3, 3, 3, 3]})
        sid = r.json()["session"]["id"]
        original_target = r.json()["session"]["target"]
        # Update sets
        upd = client.put(f"{API}/sessions/{sid}", json={"sets": [4, 4, 4, 4, 4], "notes": "edited"})
        assert upd.status_code == 200
        body = upd.json()
        assert body["sets"] == [4, 4, 4, 4, 4]
        assert body["total"] == 20  # recomputed
        assert body["notes"] == "edited"
        # untouched fields preserved
        assert body["exercise"] == "chins"
        assert body["target"] == original_target

        # GET to verify persistence
        listed = client.get(f"{API}/sessions").json()
        match = [s for s in listed if s["id"] == sid][0]
        assert match["sets"] == [4, 4, 4, 4, 4]
        assert match["total"] == 20
        assert match["notes"] == "edited"

    def test_update_date_only(self, client):
        r = client.post(f"{API}/sessions", json={"date": today(), "exercise": "pushups", "sets": [5, 5, 5, 5, 5]})
        sid = r.json()["session"]["id"]
        new_date = (datetime.now(timezone.utc).date() - timedelta(days=3)).isoformat()
        upd = client.put(f"{API}/sessions/{sid}", json={"date": new_date})
        assert upd.status_code == 200
        body = upd.json()
        assert body["date"] == new_date
        # total unchanged
        assert body["total"] == 25
        assert body["sets"] == [5, 5, 5, 5, 5]

    def test_update_404(self, client):
        r = client.put(f"{API}/sessions/nonexistent-id-xyz", json={"notes": "x"})
        assert r.status_code == 404


class TestSoundVibrationSettings:
    def test_defaults_present(self, client):
        # POST /reset preserves settings; ensure fields exist with bool type
        d = client.get(f"{API}/settings").json()
        assert "sound_enabled" in d
        assert "vibration_enabled" in d
        assert isinstance(d["sound_enabled"], bool)
        assert isinstance(d["vibration_enabled"], bool)

    def test_toggle_sound_only(self, client):
        # set to False
        r = client.put(f"{API}/settings", json={"sound_enabled": False})
        assert r.status_code == 200
        d = r.json()
        assert d["sound_enabled"] is False
        # vibration untouched
        d2 = client.get(f"{API}/settings").json()
        assert d2["sound_enabled"] is False
        # round-trip back
        r3 = client.put(f"{API}/settings", json={"sound_enabled": True})
        assert r3.json()["sound_enabled"] is True

    def test_toggle_vibration_only(self, client):
        r = client.put(f"{API}/settings", json={"vibration_enabled": False})
        assert r.status_code == 200
        assert r.json()["vibration_enabled"] is False
        d2 = client.get(f"{API}/settings").json()
        assert d2["vibration_enabled"] is False
        # sound_enabled should be unaffected
        assert "sound_enabled" in d2

    def test_reset_preserves_settings(self, client):
        client.put(f"{API}/settings", json={"sound_enabled": False, "vibration_enabled": False, "chins_base": 9})
        client.post(f"{API}/reset")
        d = client.get(f"{API}/settings").json()
        assert d["sound_enabled"] is False
        assert d["vibration_enabled"] is False
        assert d["chins_base"] == 9
