/**
 * A published ear drama's sound (PLAYS-DESIGN §11.5a). The publisher's `sound`
 * block is rebuilt here field by field, so nothing it did not ask for can reach
 * the item: an own sound is refused, and so is its name. A source is a cue of
 * the published pack, with its source and license row, or a performed cue this
 * production holds as a take. The result is the item's sound.json.
 */

import { problem } from "./http.js";
import PACK from "./sound-pack.json";

export const SOUND_VERSION = 1;
export const MAX_SOUND_BYTES = 256 * 1024;
export const MAX_SLOTS = 1000;
export const MAX_SOUNDS_PER_SLOT = 12;
const PLACEMENTS = ["before", "under", "after", "bed"];
/** The pack's rights gate (B32 §5.2). */
const LICENSES = ["CC0-1.0", "PDM-1.0", "US-pre-1926"];
const ID = /^[A-Za-z0-9_-]{1,64}$/;

/** A performed cue's file: numbered by its line, so a player that knows no sound.json still hears it in place. */
export const cueFileName = (seq, takeId, ext) => `${String(seq).padStart(4, "0")}-sound-${String(takeId).replace(/[^A-Za-z0-9]/g, "").slice(0, 8).toLowerCase()}.${ext}`;
export const cueLineId = (takeId) => `cue:${takeId}`;

const num = (v, lo, hi, d) => (typeof v === "number" && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d);
const bad = (detail, code = "bad_sound") => ({ refusal: problem(422, code, detail) });
const text = (v, max) => (typeof v === "string" && v.length > 0 && v.length <= max ? v : null);
const url = (v) => (typeof v === "string" && v.length <= 500 && /^https?:\/\/[^\s]+$/i.test(v) ? v : null);

/** A manifest row kept to what says where a cue came from, or null when it does not pass the rights gate. */
function cueRow(c) {
  if (!c || typeof c !== "object" || !PACK.cues.includes(c.id)) return null;
  const s = c.source || {};
  const l = c.license || {};
  if (!text(c.title, 120) || !text(s.name, 80) || !url(s.page) || !LICENSES.includes(l.id) || !url(l.evidence)) return null;
  return {
    id: c.id,
    title: c.title,
    source: { name: s.name, page: s.page, ...(text(s.maker, 120) ? { maker: s.maker } : {}) },
    license: { id: l.id, evidence: l.evidence, ...(url(l.url) ? { url: l.url } : {}) },
  };
}

/**
 * `{ sound, takes }` for a publish: the item's sound.json without its files, and the take ids of the performed
 * cues it plays; `{}` when the block places nothing; `{ refusal }`. `cast` is the production's, `cueTakes` a
 * Set of the ids of its performed cues.
 */
export function readSound(block, cues, cast, cueTakes) {
  if (block === undefined || block === null) return {};
  if (typeof block !== "object" || Array.isArray(block) || block.v !== SOUND_VERSION || !Array.isArray(block.slots)) return bad("block");
  if (block.slots.length > MAX_SLOTS) return bad("too_many_slots");
  const lines = new Set(cast.map(([id]) => id));
  const rows = new Map((Array.isArray(cues) ? cues : []).map((c) => [c && c.id, c]));
  const used = new Map();
  const takes = new Set();
  const slots = [];
  for (const s of block.slots) {
    if (!s || s.silent || !Array.isArray(s.sounds) || !s.sounds.length) continue;
    if (!ID.test(s.id || "") || !lines.has(s.line) || s.sounds.length > MAX_SOUNDS_PER_SLOT) return bad("slot");
    const sounds = [];
    for (const x of s.sounds) {
      const src = (x && x.src) || {};
      if (src.own !== undefined && src.own !== null) return bad(undefined, "own_sound");
      if (!ID.test(x.id || "") || !PLACEMENTS.includes(x.at)) return bad("sound");
      let kept;
      if (typeof src.take === "string") {
        if (!cueTakes.has(src.take)) return bad(src.take, "sound_take_missing");
        takes.add(src.take);
        kept = { take: src.take };
      } else {
        const row = src.pack === PACK.pack ? cueRow(rows.get(src.cue)) : null;
        if (!row) return bad(String(src.cue || "").slice(0, 80), "not_a_pack_cue");
        used.set(row.id, row);
        kept = { pack: PACK.pack, cue: row.id };
      }
      sounds.push({
        id: x.id,
        src: kept,
        at: x.at,
        ...(x.at === "bed" && lines.has(x.until) ? { until: x.until } : {}),
        startMs: num(x.startMs, -2000, 600000, 0),
        gainDb: num(x.gainDb, -12, 6, 0),
        fadeInMs: num(x.fadeInMs, 0, 600000, 0),
        fadeOutMs: num(x.fadeOutMs, 0, 600000, 0),
        loop: x.loop === true,
        duckDb: typeof x.duckDb === "number" ? num(x.duckDb, -60, 0, 0) : null,
        ...(x.at === "bed" && x.establishMs > 0 ? { establishMs: num(x.establishMs, 0, 4000, 0) } : {}),
      });
    }
    const piece = Number.isInteger(s.piece) && s.piece >= 0 ? s.piece : null;
    slots.push({ id: s.id, line: s.line, piece, added: s.added === true, silent: false, sounds });
  }
  if (!slots.length) return {};
  const lanes = {};
  for (const lane of ["effects", "music"]) {
    const db = block.lanes?.[lane]?.duckDb;
    if (typeof db === "number") lanes[lane] = { duckDb: num(db, -60, 0, 0) };
  }
  const sound = { v: SOUND_VERSION, block: { v: SOUND_VERSION, lanes, slots }, cues: [...used.values()], performed: [] };
  if (JSON.stringify(sound).length > MAX_SOUND_BYTES) return bad("too_large");
  return { sound, takes: [...takes] };
}
