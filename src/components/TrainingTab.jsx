import { useState, useMemo } from 'react';
import { S } from '../lib/styles';
import { SPLIT as DEFAULT_SPLIT, WK as DEFAULT_WK } from '../data/workouts';
import Card from './shared/Card';
import Label from './shared/Label';
import SetLogger from './SetLogger';

/**
 * Find the most recent exercise logs for a given exercise key on the same day of the week.
 * Scans allExLogs (keyed by date) backward, looking for dates that fall on the same weekday.
 * Returns the sets object (e.g. {0: {w: "185", r: "8"}, 1: {w: "185", r: "6"}}) or {}.
 */
function findPrevLogs(allExLogs, exerciseKey, todayStr) {
  if (!allExLogs) return {};

  // Get all dates that have logs, sorted descending (most recent first)
  const dates = Object.keys(allExLogs)
    .filter((d) => d < todayStr) // Only past dates
    .sort((a, b) => b.localeCompare(a));

  for (const date of dates) {
    const dayLogs = allExLogs[date];
    if (dayLogs && dayLogs[exerciseKey]) {
      return dayLogs[exerciseKey];
    }
  }
  return {};
}

// The built-in week with each day in its own slot (no reordering).
const DEFAULT_DAYS = DEFAULT_SPLIT.map((s, i) => ({ ...s, slot: i }));

export default function TrainingTab({ si: dsi, pk, ph, cw, exLogs, logEx, allExLogs, todayStr, DAYS = DEFAULT_DAYS, WK = DEFAULT_WK, onSwapDays }) {
  const [vd, setVd] = useState(dsi);
  const [reorder, setReorder] = useState(false);
  const [dragIdx, setDragIdx] = useState(null);
  const [overIdx, setOverIdx] = useState(null);
  const sp = DAYS[vd];
  // Exercises and logs are keyed by the workout's slot, not the weekday it
  // currently sits on, so history follows a workout when it is moved.
  const slot = sp.slot;
  const exs = WK[slot] || [];

  // Drag a day's handle onto another day to swap their workouts.
  const rowAt = (e) => {
    const el = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('[data-day-idx]');
    return el ? Number(el.dataset.dayIdx) : null;
  };
  const startDrag = (i) => (e) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    setDragIdx(i);
    setOverIdx(i);
  };
  const moveDrag = (e) => {
    if (dragIdx == null) return;
    const i = rowAt(e);
    if (i != null) setOverIdx(i);
  };
  const endDrag = () => {
    if (dragIdx != null && overIdx != null && overIdx !== dragIdx && onSwapDays) {
      onSwapDays(dragIdx, overIdx);
    }
    setDragIdx(null);
    setOverIdx(null);
  };
  const has = exs.length > 0;
  const pN = ["Foundation & Volume", "Intensity & Density", "Peak Performance"];

  // Pre-compute previous logs for all exercises on the viewed day
  const prevLogsMap = useMemo(() => {
    const map = {};
    if (!has) return map;
    for (const ex of exs) {
      if (ex.wu) continue;
      const key = `${slot}-${ex.id}`;
      map[key] = findPrevLogs(allExLogs, key, todayStr);
    }
    return map;
  }, [allExLogs, slot, todayStr, has]);

  return (
    <>
      <Card glow>
        <Label>PHASE {ph} — {pN[ph - 1].toUpperCase()}</Label>
        <div style={{ fontSize: 12, color: "#c8c4bb" }}>Week {cw}</div>
      </Card>

      <Card>
        <div style={{ fontFamily: "'Barlow Condensed'", fontSize: 18, fontWeight: 800, color: "#fff" }}>
          {sp.icon} {sp.session}
        </div>
        <div style={{ fontSize: 11, color: S.dm, marginTop: 2 }}>{sp.sub}</div>
        <div style={{ marginTop: 6, fontSize: 11, color: S.gr, fontWeight: 600 }}>🫀 {sp.cardio}</div>
      </Card>

      {!has && (
        <Card>
          <Label color={S.gr}>RECOVERY DAY</Label>
          <div style={{ fontSize: 12, color: "#c8c4bb", lineHeight: 1.6 }}>
            {slot === 3
              ? "Foam rolling • Couch stretch • Pigeon 3 min/side • PNF achilles/calf • Jefferson curl • Breathing 5 min • Sauna"
              : "Full rest. Optional walk."}
          </div>
        </Card>
      )}

      {has && exs.map((ex) => {
        if (ex.wu) {
          return (
            <Card key={ex.id} style={{ background: "rgba(56,145,255,0.04)" }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: S.bl, marginBottom: 4 }}>{ex.nm}</div>
              <div style={{ fontSize: 11, color: S.dm, lineHeight: 1.5 }}>{ex.note}</div>
            </Card>
          );
        }
        const rps = typeof ex.rp === "object" ? ex.rp[pk] : ex.rp;
        const sts = typeof ex.st === "object" ? ex.st[pk] : ex.st;
        const nS = parseInt(sts) || 4;
        const exerciseKey = `${slot}-${ex.id}`;
        const logs = exLogs[exerciseKey] || {};
        const prevSets = prevLogsMap[exerciseKey] || {};

        return (
          <Card key={ex.id} style={ex.ach ? { border: "1px solid rgba(245,166,35,0.25)", background: "rgba(245,166,35,0.04)" } : {}}>
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
              <div style={{ fontFamily: "'Barlow Condensed'", fontSize: 14, fontWeight: 700, color: ex.ach ? S.am : "#fff" }}>{ex.nm}</div>
              <div style={{ fontSize: 10, color: S.dm }}>{ex.rs}</div>
            </div>
            <div style={{ fontSize: 11, color: S.gr, fontWeight: 600, marginBottom: 4 }}>{sts} × {rps}</div>
            {ex.note && <div style={{ fontSize: 10, color: S.dm, marginBottom: 4, lineHeight: 1.4 }}>{ex.note}</div>}
            {ex.prog && <div style={{ fontSize: 10, color: S.bl, marginBottom: 4 }}>↗ {ex.prog}</div>}
            <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
              {Array.from({ length: nS }, (_, i) => (
                <SetLogger
                  key={i}
                  idx={i}
                  log={logs[i]}
                  prevLog={prevSets[i]}
                  onSave={(data) => logEx(slot, ex.id, i, data)}
                />
              ))}
            </div>
          </Card>
        );
      })}

      {/* Weekly Split Selector / Reorder */}
      <Card>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <Label>{reorder ? "REORDER DAYS" : "WEEKLY SPLIT — TAP TO VIEW"}</Label>
          {onSwapDays && (
            <button
              onClick={() => { setReorder(!reorder); setDragIdx(null); setOverIdx(null); }}
              style={{ background: reorder ? S.gr : "transparent", color: reorder ? "#04121e" : S.bl, border: reorder ? "none" : "1px solid rgba(56,145,255,0.25)", borderRadius: 6, padding: "4px 10px", fontSize: 10, fontWeight: 700, cursor: "pointer", marginBottom: 6 }}
            >
              {reorder ? "DONE" : "↕ REORDER"}
            </button>
          )}
        </div>
        {reorder && (
          <div style={{ fontSize: 10, color: S.dm, marginBottom: 8, lineHeight: 1.5 }}>
            Drag ☰ onto another day to swap the two workouts, or use the arrows. Changes save automatically.
          </div>
        )}
        {DAYS.map((s, i) => {
          const ic = i === vd;
          if (reorder) {
            const isDrag = dragIdx === i;
            const isOver = dragIdx != null && overIdx === i && !isDrag;
            const arrow = { background: "transparent", border: `1px solid ${S.bd}`, borderRadius: 6, color: "#c8c4bb", fontSize: 11, padding: "6px 9px", cursor: "pointer", lineHeight: 1 };
            return (
              <div
                key={s.day}
                data-day-idx={i}
                style={{
                  display: "flex", alignItems: "center", gap: 8, width: "100%", padding: "6px 8px", marginBottom: 3, borderRadius: 6, boxSizing: "border-box",
                  background: isOver ? "rgba(0,212,170,0.12)" : isDrag ? "rgba(56,145,255,0.12)" : "rgba(255,255,255,0.03)",
                  border: isOver ? "1px dashed rgba(0,212,170,0.6)" : isDrag ? "1px solid rgba(56,145,255,0.4)" : "1px solid transparent",
                  opacity: isDrag ? 0.7 : 1,
                }}
              >
                <span
                  onPointerDown={startDrag(i)}
                  onPointerMove={moveDrag}
                  onPointerUp={endDrag}
                  onPointerCancel={endDrag}
                  aria-label={`Drag ${s.day}`}
                  style={{ fontSize: 18, color: S.dm, cursor: "grab", touchAction: "none", userSelect: "none", WebkitUserSelect: "none", padding: "4px 6px" }}
                >
                  ☰
                </span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 11, fontWeight: 700, color: "#c8c4bb" }}>{s.day}</div>
                  <div style={{ fontSize: 10, color: S.dm, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{s.icon} {s.session}</div>
                </div>
                <button aria-label={`Move ${s.day} workout up`} disabled={i === 0} onClick={() => onSwapDays(i, i - 1)} style={{ ...arrow, opacity: i === 0 ? 0.3 : 1 }}>▲</button>
                <button aria-label={`Move ${s.day} workout down`} disabled={i === DAYS.length - 1} onClick={() => onSwapDays(i, i + 1)} style={{ ...arrow, opacity: i === DAYS.length - 1 ? 0.3 : 1 }}>▼</button>
              </div>
            );
          }
          return (
            <button
              key={s.day}
              onClick={() => setVd(i)}
              style={{
                display: "flex", alignItems: "center", gap: 10, width: "100%", padding: "6px 8px", marginBottom: 3, borderRadius: 6,
                background: ic ? "rgba(56,145,255,0.1)" : "transparent",
                border: ic ? "1px solid rgba(56,145,255,0.2)" : "1px solid transparent",
                cursor: "pointer", textAlign: "left",
              }}
            >
              <span style={{ fontSize: 16 }}>{s.icon}</span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 11, fontWeight: 700, color: ic ? S.bl : "#c8c4bb" }}>{s.day}</div>
                <div style={{ fontSize: 10, color: S.dm }}>{s.session}</div>
              </div>
              {i === dsi && <span style={{ fontSize: 8, color: S.gr, fontWeight: 700, letterSpacing: 1 }}>TODAY</span>}
            </button>
          );
        })}
      </Card>
    </>
  );
}
