/**
 * Shared session query helpers.
 *
 * Used by /api/daily/[date] (stats) and /api/daily/[date]/analyze (AI) routes.
 */

import { query } from "@/lib/d1";
import { getDateBoundsEpoch } from "@/lib/timezone";
import type { SessionRow } from "@/services/daily-stats";

const LONG_SESSION_WINDOW_SECONDS = 172800;

/**
 * Fetch sessions for a specific date from D1, using the user's timezone for day boundaries.
 *
 * Splits the day-window predicate into three disjoint indexed UNION ALL branches:
 * 1. Sessions starting within `[dayStart, dayEnd)` (idx_sessions_user_time)
 * 2. Cross-midnight sessions with duration <= 48h starting within `[dayStart - 48h, dayStart)` (idx_sessions_user_time)
 * 3. Unbounded long sessions with duration > 48h starting before `dayStart` (partial idx_sessions_user_long;
 *    keep `172800` as a SQL literal because bound `?` fails partial-index matching in D1)
 *
 * Cross-midnight sessions are clipped to [dayStart, dayEnd).
 */
export async function fetchSessionsForDate(
  userId: string,
  date: string,
  tz: string,
): Promise<SessionRow[]> {
  const { start: dayStart, end: dayEnd } = getDateBoundsEpoch(date, tz);
  const windowStart = dayStart - LONG_SESSION_WINDOW_SECONDS;

  const rows = await query<SessionRow>(
    `SELECT id, app_name, bundle_id, window_title, url, start_time, duration
     FROM focus_sessions
     WHERE user_id = ?
       AND start_time >= ?
       AND start_time < ?
     UNION ALL
     SELECT id, app_name, bundle_id, window_title, url, start_time, duration
     FROM focus_sessions
     WHERE user_id = ?
       AND start_time >= ?
       AND start_time < ?
       AND duration <= ?
       AND start_time + duration > ?
     UNION ALL
     SELECT id, app_name, bundle_id, window_title, url, start_time, duration
     FROM focus_sessions
     WHERE user_id = ?
       AND duration > 172800
       AND start_time < ?
       AND start_time + duration > ?
     ORDER BY start_time ASC`,
    [
      userId,
      dayStart,
      dayEnd,
      userId,
      windowStart,
      dayStart,
      LONG_SESSION_WINDOW_SECONDS,
      dayStart,
      userId,
      dayStart,
      dayStart,
    ],
  );

  // Clip sessions to [dayStart, dayEnd) boundaries
  return rows
    .map((row) => {
      const origStart = row.start_time;
      const origEnd = origStart + row.duration;
      const clippedStart = Math.max(origStart, dayStart);
      const clippedEnd = Math.min(origEnd, dayEnd);
      const clippedDuration = Math.max(0, clippedEnd - clippedStart);

      if (clippedStart === origStart && clippedDuration === row.duration) {
        return row; // no clipping needed
      }
      return { ...row, start_time: clippedStart, duration: clippedDuration };
    })
    .filter((row) => row.duration > 0);
}

/** Check whether at least one positive-duration session overlaps `[dayStart, dayEnd)`. */
export async function hasSessionsForDate(
  userId: string,
  date: string,
  tz: string,
): Promise<boolean> {
  const { start: dayStart, end: dayEnd } = getDateBoundsEpoch(date, tz);
  const windowStart = dayStart - LONG_SESSION_WINDOW_SECONDS;

  const rows = await query<{ found: number }>(
    `SELECT 1 AS found FROM (
       SELECT 1 FROM focus_sessions
       WHERE user_id = ?
         AND start_time >= ?
         AND start_time < ?
         AND duration > 0
       UNION ALL
       SELECT 1 FROM focus_sessions
       WHERE user_id = ?
         AND start_time >= ?
         AND start_time < ?
         AND duration <= ?
         AND start_time + duration > ?
       UNION ALL
       SELECT 1 FROM focus_sessions
       WHERE user_id = ?
         AND duration > 172800
         AND start_time < ?
         AND start_time + duration > ?
     ) LIMIT 1`,
    [
      userId,
      dayStart,
      dayEnd,
      userId,
      windowStart,
      dayStart,
      LONG_SESSION_WINDOW_SECONDS,
      dayStart,
      userId,
      dayStart,
      dayStart,
    ],
  );
  return rows.length > 0;
}
