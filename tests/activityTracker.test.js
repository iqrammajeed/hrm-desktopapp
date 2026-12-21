const test = require("node:test");
const assert = require("node:assert/strict");
const { getTrackingEligibility } = require("../shared/trackingEligibility");
const { loadTrackerConfig } = require("../shared/trackerConfig");
const { MouseIdleTracker } = require("../tracker/mouseTracker");

const BASE_ELIGIBLE = {
  isLoggedIn: true,
  hasCheckedIn: true,
  hasCheckedOut: false,
  onBioBreak: false,
  onBreakOne: false,
  onBreakTwo: false,
  inMeeting: false,
};

// 1. Table-driven eligibility tests
const ELIGIBILITY_CASES = [
  ["eligible when all rules pass", BASE_ELIGIBLE, { eligible: true, reason: "ok" }],
  ["not logged in", { ...BASE_ELIGIBLE, isLoggedIn: false }, { eligible: false, reason: "not-logged-in" }],
  ["not checked in", { ...BASE_ELIGIBLE, hasCheckedIn: false }, { eligible: false, reason: "not-checked-in" }],
  ["checked out", { ...BASE_ELIGIBLE, hasCheckedOut: true }, { eligible: false, reason: "checked-out" }],
  ["on bio break", { ...BASE_ELIGIBLE, onBioBreak: true }, { eligible: false, reason: "on-bio-break" }],
  ["on break one", { ...BASE_ELIGIBLE, onBreakOne: true }, { eligible: false, reason: "on-break-one" }],
  ["on break two", { ...BASE_ELIGIBLE, onBreakTwo: true }, { eligible: false, reason: "on-break-two" }],
  ["in meeting", { ...BASE_ELIGIBLE, inMeeting: true }, { eligible: false, reason: "in-meeting" }],
  ["combination priority: not-logged-in wins", { isLoggedIn: false, onBioBreak: true, inMeeting: true }, { eligible: false, reason: "not-logged-in" }],
];

for (const [name, input, expected] of ELIGIBILITY_CASES) {
  test(`eligibility: ${name}`, () => {
    assert.deepEqual(getTrackingEligibility(input), expected);
  });
}

// 2. Config validation tests
test("config: falls back on negative or invalid values and warning >= limit", () => {
  const warnings = [];
  const cfg = loadTrackerConfig(
    {
      MOUSE_IDLE_LIMIT_MS: "10000",
      WARNING_BEFORE_MS: "15000",
      OFFLINE_GRACE_MS: "-500",
    },
    { warn: (m) => warnings.push(m) }
  );
  assert.equal(cfg.IDLE_LIMIT_MS, 10000);
  assert.equal(cfg.WARNING_BEFORE_MS, 0);
  assert.equal(cfg.OFFLINE_GRACE_MS, 3 * 60 * 1000);
  assert.ok(warnings.length >= 2);
});

// 3. MouseIdleTracker state machine tests with fake clock/cursor
test("tracker: MONITORING -> WARNING -> cancel on mouse move -> TRIGGERING once", async () => {
  let now = 1000;
  let cursor = { x: 100, y: 100 };
  let appliedCalls = 0;
  const warnings = [];
  const state = { ...BASE_ELIGIBLE };

  const tracker = new MouseIdleTracker({
    config: { IDLE_LIMIT_MS: 10000, POLL_INTERVAL_MS: 1000, MOVE_THRESHOLD_PX: 3, WARNING_BEFORE_MS: 3000 },
    clock: () => now,
    getCursorPos: () => cursor,
    getState: () => state,
    applyAutoBioBreak: async () => {
      appliedCalls += 1;
      state.onBioBreak = true;
      return { status: "created" };
    },
    onWarning: (w) => warnings.push(w),
    setIntervalFn: () => ({ unref() {} }),
    clearIntervalFn: () => {},
    setTimeoutFn: () => ({ unref() {} }),
    clearTimeoutFn: () => {},
    logger: { info() {}, warn() {}, error() {} },
  });

  tracker.start();
  assert.equal(tracker.state, "MONITORING");

  now = 8000; // 7s idle -> enters WARNING
  tracker.tick();
  assert.equal(tracker.state, "WARNING");
  assert.equal(warnings.length, 1);

  cursor = { x: 120, y: 100 }; // moved > 3px -> cancel warning
  tracker.tick();
  assert.equal(tracker.state, "MONITORING");

  now = 19000; // 11s idle -> triggers once
  tracker.tick();
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(appliedCalls, 1);
  assert.equal(tracker.state, "DISABLED");
});

test("tracker: sleep/resume resets idle timer", () => {
  let now = 0;
  const tracker = new MouseIdleTracker({
    config: { IDLE_LIMIT_MS: 10000, POLL_INTERVAL_MS: 1000, MOVE_THRESHOLD_PX: 3, WARNING_BEFORE_MS: 3000 },
    clock: () => now,
    getCursorPos: () => ({ x: 10, y: 10 }),
    getState: () => ({ ...BASE_ELIGIBLE }),
    applyAutoBioBreak: async () => ({ status: "created" }),
    setIntervalFn: () => ({ unref() {} }),
    clearIntervalFn: () => {},
    setTimeoutFn: () => ({ unref() {} }),
    clearTimeoutFn: () => {},
    logger: { info() {}, warn() {}, error() {} },
  });

  tracker.start();
  now = 8500;
  tracker.resetIdleTimer("resume");
  assert.equal(tracker.getIdleMs(), 0);
  assert.equal(tracker.state, "MONITORING");
});

test("tracker: never retries on 4xx rejection", async () => {
  let now = 0;
  let calls = 0;
  let rejected = false;
  const tracker = new MouseIdleTracker({
    config: { IDLE_LIMIT_MS: 10000, POLL_INTERVAL_MS: 1000, MOVE_THRESHOLD_PX: 3, WARNING_BEFORE_MS: 0 },
    clock: () => now,
    getCursorPos: () => ({ x: 0, y: 0 }),
    getState: () => ({ ...BASE_ELIGIBLE }),
    applyAutoBioBreak: async () => {
      calls += 1;
      throw { status: 400, message: "already on break" };
    },
    onRejected: () => { rejected = true; },
    setIntervalFn: () => ({ unref() {} }),
    clearIntervalFn: () => {},
    setTimeoutFn: () => ({ unref() {} }),
    clearTimeoutFn: () => {},
    logger: { info() {}, warn() {}, error() {} },
  });

  tracker.start();
  now = 11000;
  tracker.tick();
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(calls, 1);
  assert.equal(rejected, true);
  assert.equal(tracker.state, "DISABLED");
});
