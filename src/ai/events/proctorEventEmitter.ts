import { ProctorEvent } from "./proctorEvents";

const STORAGE_KEY = "proctor_events";
const MAX_EVENTS = 200;

// ⏱ cooldown per event type (ms)
const EVENT_COOLDOWNS: Record<string, number> = {
  face_missing: 5000,
  look_away: 5000,
  multiple_hands: 6000,
  tab_switch: 3000,
  fullscreen_exit: 3000,
};

const lastEmittedAt: Record<string, number> = {};

export function emitProctorEvent(event: ProctorEvent) {
  const now = Date.now();

  // ---------------- DEDUP / THROTTLE ----------------
  const cooldown = EVENT_COOLDOWNS[event.type] ?? 4000;
  const last = lastEmittedAt[event.type] ?? 0;

  if (now - last < cooldown) {
    return; // silently ignore spam
  }

  lastEmittedAt[event.type] = now;

  // ---------------- LOCAL STORAGE (CAPPED) ----------------
  let existing: ProctorEvent[] = [];
  try {
    existing = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
  } catch {
    existing = [];
  }

  existing.push(event);

  if (existing.length > MAX_EVENTS) {
    existing = existing.slice(existing.length - MAX_EVENTS);
  }

  localStorage.setItem(STORAGE_KEY, JSON.stringify(existing));

  // ---------------- BACKEND LOG ----------------
  fetch("http://localhost:8000/log_event", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      ...event,
      clientTimestamp: now,
    }),
  }).catch(() => {
    // backend optional — fail silently
  });
}
