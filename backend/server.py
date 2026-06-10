"""5-Set Forge backend.

Single-user fitness tracker that implements the 5x5 / 5x10 progression program.
All data lives in MongoDB; no auth, single document for settings.
"""
from fastapi import FastAPI, APIRouter, HTTPException
from fastapi.responses import PlainTextResponse
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict
from typing import List, Optional, Literal
import uuid
import io
import csv
from datetime import datetime, timezone, timedelta


ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / ".env")

mongo_url = os.environ["MONGO_URL"]
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ["DB_NAME"]]

app = FastAPI(title="5-Set Forge")
api_router = APIRouter(prefix="/api")

logging.basicConfig(level=logging.INFO, format="%(asctime)s - %(levelname)s - %(message)s")
logger = logging.getLogger(__name__)


# ---------- Models -----------------------------------------------------------

EXERCISES = ("chins", "pushups", "squats")
ExerciseType = Literal["chins", "pushups", "squats", "rest"]


class Settings(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = "singleton"
    chins_base: int = 5
    pushups_base: int = 10
    squats_base: int = 20
    chins_jump: int = 1
    pushups_jump: int = 2
    squats_jump: int = 2
    required_streak: int = 1  # consecutive perfect sessions before level-up
    default_rest: int = 90
    cycle_start_date: str = Field(default_factory=lambda: datetime.now(timezone.utc).date().isoformat())
    # 7-day map: e.g. ["chins","pushups","squats","chins","pushups","squats","rest"]
    cycle_map: List[ExerciseType] = Field(
        default_factory=lambda: ["chins", "pushups", "squats", "chins", "pushups", "squats", "rest"]
    )
    theme: Literal["royal_forge", "ironwood"] = "royal_forge"
    sound_enabled: bool = True
    vibration_enabled: bool = True
    # current consecutive perfect-session counters per exercise
    chins_streak: int = 0
    pushups_streak: int = 0
    squats_streak: int = 0


class SettingsUpdate(BaseModel):
    chins_base: Optional[int] = None
    pushups_base: Optional[int] = None
    squats_base: Optional[int] = None
    chins_jump: Optional[int] = None
    pushups_jump: Optional[int] = None
    squats_jump: Optional[int] = None
    required_streak: Optional[int] = None
    default_rest: Optional[int] = None
    cycle_start_date: Optional[str] = None
    cycle_map: Optional[List[ExerciseType]] = None
    theme: Optional[Literal["royal_forge", "ironwood"]] = None
    sound_enabled: Optional[bool] = None
    vibration_enabled: Optional[bool] = None


class Session(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    date: str  # ISO date YYYY-MM-DD
    exercise: ExerciseType
    sets: List[int] = Field(default_factory=list)  # length 5 for non-rest
    total: int = 0
    target: int = 0  # the base/target at the time of this session
    notes: Optional[str] = ""
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())


class SessionCreate(BaseModel):
    date: str
    exercise: ExerciseType
    sets: List[int] = Field(default_factory=list)
    notes: Optional[str] = ""
    target: Optional[int] = None  # explicit override for backfilling past sessions


class SessionUpdate(BaseModel):
    date: Optional[str] = None
    sets: Optional[List[int]] = None
    notes: Optional[str] = None


class Achievement(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    type: Literal["level_up", "personal_record", "streak_milestone", "first_workout", "perfect_session"]
    exercise: Optional[ExerciseType] = None
    title: str
    description: str
    value: int = 0  # contextual: new target, rep count, streak length, etc.
    unlocked_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())


# ---------- Helpers ----------------------------------------------------------


async def get_settings_doc() -> Settings:
    doc = await db.settings.find_one({"id": "singleton"}, {"_id": 0})
    if not doc:
        s = Settings()
        await db.settings.insert_one(s.model_dump())
        return s
    return Settings(**doc)


def base_for(settings: Settings, exercise: str) -> int:
    return getattr(settings, f"{exercise}_base")


def jump_for(settings: Settings, exercise: str) -> int:
    return getattr(settings, f"{exercise}_jump")


def streak_for(settings: Settings, exercise: str) -> int:
    return getattr(settings, f"{exercise}_streak")


def is_perfect(sets: List[int], target: int) -> bool:
    return len(sets) == 5 and all(s >= target for s in sets) and target > 0


async def add_achievement(ach: Achievement):
    await db.achievements.insert_one(ach.model_dump())
    return ach


async def compute_workout_streak() -> int:
    """Consecutive days (ending today or yesterday) with a non-rest workout."""
    cursor = db.sessions.find({"exercise": {"$ne": "rest"}}, {"_id": 0, "date": 1}).sort("date", -1)
    dates = set()
    async for d in cursor:
        dates.add(d["date"])
    if not dates:
        return 0
    today = datetime.now(timezone.utc).date()
    # streak starts from today or yesterday
    start = today if today.isoformat() in dates else (today - timedelta(days=1))
    streak = 0
    cur = start
    while cur.isoformat() in dates:
        streak += 1
        cur -= timedelta(days=1)
    return streak


# ---------- Routes -----------------------------------------------------------


@api_router.get("/")
async def root():
    return {"app": "5-Set Forge", "status": "ok"}


@api_router.get("/settings", response_model=Settings)
async def read_settings():
    return await get_settings_doc()


@api_router.put("/settings", response_model=Settings)
async def update_settings(patch: SettingsUpdate):
    settings = await get_settings_doc()
    updates = {k: v for k, v in patch.model_dump().items() if v is not None}
    if updates:
        for k, v in updates.items():
            setattr(settings, k, v)
        await db.settings.update_one({"id": "singleton"}, {"$set": settings.model_dump()}, upsert=True)
    return settings


@api_router.get("/sessions", response_model=List[Session])
async def list_sessions(exercise: Optional[str] = None, limit: int = 500):
    q = {}
    if exercise:
        q["exercise"] = exercise
    docs = await db.sessions.find(q, {"_id": 0}).sort("date", -1).to_list(limit)
    return [Session(**d) for d in docs]


@api_router.post("/sessions")
async def create_session(payload: SessionCreate):
    settings = await get_settings_doc()
    exercise = payload.exercise
    if payload.target is not None and exercise in EXERCISES:
        target = payload.target
    else:
        target = base_for(settings, exercise) if exercise in EXERCISES else 0
    sets = payload.sets if exercise in EXERCISES else []
    total = sum(sets)

    session = Session(
        date=payload.date,
        exercise=exercise,
        sets=sets,
        total=total,
        target=target,
        notes=payload.notes or "",
    )
    await db.sessions.insert_one(session.model_dump())

    unlocked: List[Achievement] = []

    # First workout achievement
    count = await db.sessions.count_documents({})
    if count == 1 and exercise != "rest":
        unlocked.append(
            await add_achievement(
                Achievement(
                    type="first_workout",
                    exercise=exercise,
                    title="First Strike",
                    description="The forge is lit. You logged your very first session.",
                    value=total,
                )
            )
        )

    if exercise in EXERCISES:
        # Personal Record (highest total for this exercise at this target)
        best_doc = await db.sessions.find(
            {"exercise": exercise, "id": {"$ne": session.id}},
            {"_id": 0, "total": 1},
        ).sort("total", -1).limit(1).to_list(1)
        prev_best = best_doc[0]["total"] if best_doc else 0
        if total > prev_best and total > 0:
            unlocked.append(
                await add_achievement(
                    Achievement(
                        type="personal_record",
                        exercise=exercise,
                        title=f"New PR — {exercise.title()}",
                        description=f"You smashed your previous best of {prev_best} reps with {total} total reps.",
                        value=total,
                    )
                )
            )

        # Perfect session + progression
        if is_perfect(sets, target):
            # Bump streak counter
            new_streak = streak_for(settings, exercise) + 1
            setattr(settings, f"{exercise}_streak", new_streak)

            unlocked.append(
                await add_achievement(
                    Achievement(
                        type="perfect_session",
                        exercise=exercise,
                        title=f"Perfect {target}×5 — {exercise.title()}",
                        description=f"Five clean sets at {target} reps. Iron discipline.",
                        value=target,
                    )
                )
            )

            if new_streak >= settings.required_streak:
                new_target = target + jump_for(settings, exercise)
                setattr(settings, f"{exercise}_base", new_target)
                setattr(settings, f"{exercise}_streak", 0)
                unlocked.append(
                    await add_achievement(
                        Achievement(
                            type="level_up",
                            exercise=exercise,
                            title=f"Level Up — {exercise.title()} → {new_target}×5",
                            description=f"Target raised from {target} to {new_target} reps per set. Welcome to the new tier.",
                            value=new_target,
                        )
                    )
                )
            await db.settings.update_one({"id": "singleton"}, {"$set": settings.model_dump()}, upsert=True)
        else:
            # imperfect session resets the streak counter
            if streak_for(settings, exercise) > 0:
                setattr(settings, f"{exercise}_streak", 0)
                await db.settings.update_one({"id": "singleton"}, {"$set": settings.model_dump()}, upsert=True)

    # Streak milestone (workout day streak)
    if exercise != "rest":
        streak = await compute_workout_streak()
        for milestone in (3, 7, 14, 30, 60, 100):
            if streak == milestone:
                # ensure idempotency
                existing = await db.achievements.find_one(
                    {"type": "streak_milestone", "value": milestone}, {"_id": 0}
                )
                if not existing:
                    unlocked.append(
                        await add_achievement(
                            Achievement(
                                type="streak_milestone",
                                title=f"{milestone}-Day Streak",
                                description=f"{milestone} consecutive workout days. Consistency is the iron.",
                                value=milestone,
                            )
                        )
                    )
                break

    return {"session": session.model_dump(), "unlocked": [a.model_dump() for a in unlocked]}


@api_router.put("/sessions/{session_id}", response_model=Session)
async def update_session(session_id: str, patch: SessionUpdate):
    existing = await db.sessions.find_one({"id": session_id}, {"_id": 0})
    if not existing:
        raise HTTPException(404, "Session not found")
    updates = {k: v for k, v in patch.model_dump().items() if v is not None}
    if "sets" in updates:
        updates["total"] = sum(updates["sets"])
    if updates:
        await db.sessions.update_one({"id": session_id}, {"$set": updates})
        existing.update(updates)
    return Session(**existing)


@api_router.delete("/sessions/{session_id}")
async def delete_session(session_id: str):
    r = await db.sessions.delete_one({"id": session_id})
    if r.deleted_count == 0:
        raise HTTPException(404, "Session not found")
    return {"deleted": session_id}


@api_router.get("/achievements", response_model=List[Achievement])
async def list_achievements():
    docs = await db.achievements.find({}, {"_id": 0}).sort("unlocked_at", -1).to_list(1000)
    return [Achievement(**d) for d in docs]


@api_router.get("/stats")
async def stats():
    settings = await get_settings_doc()
    per_exercise = {}
    for ex in EXERCISES:
        docs = await db.sessions.find({"exercise": ex}, {"_id": 0}).sort("date", 1).to_list(1000)
        totals = [d["total"] for d in docs]
        per_exercise[ex] = {
            "sessions_count": len(docs),
            "best_total": max(totals) if totals else 0,
            "last_session": docs[-1] if docs else None,
            "current_target": base_for(settings, ex),
            "current_streak": streak_for(settings, ex),
        }
    workout_streak = await compute_workout_streak()
    total_sessions = await db.sessions.count_documents({"exercise": {"$ne": "rest"}})
    return {
        "per_exercise": per_exercise,
        "workout_streak": workout_streak,
        "total_sessions": total_sessions,
    }


@api_router.get("/export.csv", response_class=PlainTextResponse)
async def export_csv():
    docs = await db.sessions.find({}, {"_id": 0}).sort("date", 1).to_list(5000)
    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(["date", "exercise", "target", "set1", "set2", "set3", "set4", "set5", "total", "notes"])
    for d in docs:
        sets = (d.get("sets") or []) + [""] * 5
        writer.writerow(
            [
                d.get("date", ""),
                d.get("exercise", ""),
                d.get("target", ""),
                sets[0],
                sets[1],
                sets[2],
                sets[3],
                sets[4],
                d.get("total", ""),
                d.get("notes", ""),
            ]
        )
    return buf.getvalue()


@api_router.post("/reset")
async def reset_all():
    """Dev convenience: wipe sessions + achievements (settings preserved)."""
    await db.sessions.delete_many({})
    await db.achievements.delete_many({})
    return {"ok": True}


app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get("CORS_ORIGINS", "*").split(","),
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
