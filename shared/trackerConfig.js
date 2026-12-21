/**
 * Validated Activity Tracker configuration module (no magic numbers).
 * Supports env overrides for testing (e.g. MOUSE_IDLE_LIMIT_MS=10000, OFFLINE_GRACE_MS=20000).
 */

const DEFAULTS = Object.freeze({
  IDLE_LIMIT_MS: 4 * 60 * 1000,        // 4 min
  POLL_INTERVAL_MS: 1000,              // 1 s
  MOVE_THRESHOLD_PX: 3,                // 3 px
  WARNING_BEFORE_MS: 30 * 1000,        // 30 s (0 disables)
  IDLE_SOURCE: "mouse",                // 'mouse' | 'system'
  OFFLINE_GRACE_MS: 3 * 60 * 1000,     // 3 min
  HEARTBEAT_INTERVAL_MS: 30 * 1000,    // 30 s (+/- 10% jitter)
  CONNECTION_LOSS_GRACE_MS: 3 * 60 * 1000,
});

function parsePositiveInt(raw, fallback, name, logger) {
  if (raw === undefined || raw === null || raw === "") return fallback;
  const num = Number(raw);
  if (!Number.isFinite(num) || num < 0) {
    logger?.warn?.(`[TrackerConfig] Invalid ${name}="${raw}", falling back to default ${fallback}`);
    return fallback;
  }
  return Math.floor(num);
}

function loadTrackerConfig(env = process.env, logger = console) {
  const IDLE_LIMIT_MS = parsePositiveInt(env.MOUSE_IDLE_LIMIT_MS, DEFAULTS.IDLE_LIMIT_MS, "MOUSE_IDLE_LIMIT_MS", logger) || DEFAULTS.IDLE_LIMIT_MS;
  const POLL_INTERVAL_MS = parsePositiveInt(env.POLL_INTERVAL_MS, DEFAULTS.POLL_INTERVAL_MS, "POLL_INTERVAL_MS", logger) || DEFAULTS.POLL_INTERVAL_MS;
  const MOVE_THRESHOLD_PX = parsePositiveInt(env.MOVE_THRESHOLD_PX, DEFAULTS.MOVE_THRESHOLD_PX, "MOVE_THRESHOLD_PX", logger);
  let WARNING_BEFORE_MS = parsePositiveInt(env.WARNING_BEFORE_MS, DEFAULTS.WARNING_BEFORE_MS, "WARNING_BEFORE_MS", logger);
  const OFFLINE_GRACE_MS = parsePositiveInt(env.OFFLINE_GRACE_MS, DEFAULTS.OFFLINE_GRACE_MS, "OFFLINE_GRACE_MS", logger) || DEFAULTS.OFFLINE_GRACE_MS;
  const HEARTBEAT_INTERVAL_MS = parsePositiveInt(env.HEARTBEAT_INTERVAL_MS, DEFAULTS.HEARTBEAT_INTERVAL_MS, "HEARTBEAT_INTERVAL_MS", logger) || DEFAULTS.HEARTBEAT_INTERVAL_MS;
  const CONNECTION_LOSS_GRACE_MS = parsePositiveInt(env.CONNECTION_LOSS_GRACE_MS, OFFLINE_GRACE_MS, "CONNECTION_LOSS_GRACE_MS", logger) || OFFLINE_GRACE_MS;

  const rawSource = env.IDLE_SOURCE || DEFAULTS.IDLE_SOURCE;
  const IDLE_SOURCE = rawSource === "system" || rawSource === "mouse" ? rawSource : DEFAULTS.IDLE_SOURCE;

  if (WARNING_BEFORE_MS >= IDLE_LIMIT_MS) {
    logger?.warn?.(`[TrackerConfig] WARNING_BEFORE_MS (${WARNING_BEFORE_MS}) >= IDLE_LIMIT_MS (${IDLE_LIMIT_MS}), resetting to 0`);
    WARNING_BEFORE_MS = 0;
  }

  return Object.freeze({
    IDLE_LIMIT_MS,
    POLL_INTERVAL_MS,
    MOVE_THRESHOLD_PX,
    WARNING_BEFORE_MS,
    IDLE_SOURCE,
    OFFLINE_GRACE_MS,
    HEARTBEAT_INTERVAL_MS,
    CONNECTION_LOSS_GRACE_MS,
  });
}

module.exports = { DEFAULTS, loadTrackerConfig };
