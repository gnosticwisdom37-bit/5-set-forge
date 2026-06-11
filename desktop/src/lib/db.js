// IndexedDB schema + Dexie instance for 5-Set Forge desktop.
import Dexie from "dexie";

export const db = new Dexie("forge");

// Single table per logical collection. Keep schema as flat as the old MongoDB docs.
db.version(1).stores({
  // settings: a single row keyed by id="singleton"
  settings: "id",
  // sessions: uuid id (from app); also indexed by date for fast sort/filter
  sessions: "id, date, exercise",
  // achievements: uuid id; indexed by type for grouping
  achievements: "id, type, unlocked_at",
  // meta: bookkeeping (e.g., seeded=true once initial import is done)
  meta: "key",
});
