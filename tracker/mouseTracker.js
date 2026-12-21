/**
 * Trigger A: Local-only Mouse Idle Tracker state machine.
 *
 * PRIVACY STATEMENT:
 * Raw cursor coordinates (x, y) stay strictly in memory on this device.
 * They are NEVER sent over the network, persisted to disk, or written to logs.
 * Logs only record "moved: true/false" and state transitions.
 *
 * States: DISABLED -> MONITORING -> WARNING -> TRIGGERING -> DISABLED
 */

const { getTrackingEligibility } = require("../shared/trackingEligibility");

class MouseIdleTracker {
  constructor({
    config,
    clock = () => Date.now(),
    getCursorPos,
    getState,
    applyAutoBioBreak,
    onWarning = () => {},
    onWarningClear = () => {},
    onStateChange = () => {},
    onApplied = () => {},
    onRejected = () => {},
    onError = () => {},
    logger = console,
    setIntervalFn = setInterval,
    clearIntervalFn = clearInterval,
    setTimeoutFn = setTimeout,
    clearTimeoutFn = clearTimeout,
  }) {
    this.config = config;
    this.clock = clock;
    this.getCursorPos = getCursorPos;
    this.getState = getState;
    this.applyAutoBioBreak = applyAutoBioBreak;
    this.onWarning = onWarning;
    this.onWarningClear = onWarningClear;
    this.onStateChange = onStateChange;
    this.onApplied = onApplied;
    this.onRejected = onRejected;
    this.onError = onError;
    this.logger = logger;
    this.setIntervalFn = setIntervalFn;
    this.clearIntervalFn = clearIntervalFn;
    this.setTimeoutFn = setTimeoutFn;
    this.clearTimeoutFn = clearTimeoutFn;

    this.state = "DISABLED";
    this.pollTimer = null;
    this.retryTimer = null;
    this.anchor = null;      // Kept strictly in memory — never logged/sent
    this.idleSince = null;
    this.warningShown = false;
    this.triggering = false;
    this.started = false;
  }

  _setState(next) {
    if (this.state === next) return;
    const prev = this.state;
    this.state = next;
    this.logger.info?.(`[MouseTracker] ${prev} -> ${next}`);
    this.onStateChange({ prev, state: next, idleMs: this.getIdleMs() });
  }

  getIdleMs() {
    if (!this.idleSince) return 0;
    return Math.max(0, this.clock() - this.idleSince);
  }

  start() {
    if (this.started) return; // Single-instance guard
    this.started = true;
    this.syncEligibility();
  }

  stop() {
    this.started = false;
    this._stopTimers();
    this.anchor = null;
    this.idleSince = null;
    this.warningShown = false;
    this.triggering = false;
    this._setState("DISABLED");
  }

  resetIdleTimer(reason = "reset") {
    if (this.state === "DISABLED" || this.state === "TRIGGERING") return;
    const now = this.clock();
    this.anchor = this.getCursorPos ? this.getCursorPos() : this.anchor;
    this.idleSince = now;
    if (this.warningShown) {
      this.warningShown = false;
      this.onWarningClear();
    }
    this.logger.info?.(`[MouseTracker] Idle timer reset (${reason})`);
    this._setState("MONITORING");
  }

  syncEligibility() {
    const elig = getTrackingEligibility(this.getState());
    if (!elig.eligible) {
      this._stopTimers();
      this.anchor = null;
      this.idleSince = null;
      if (this.warningShown) {
        this.warningShown = false;
        this.onWarningClear();
      }
      this.triggering = false;
      this._setState("DISABLED");
      return elig;
    }

    // false -> true transition: start fresh from zero
    if (this.state === "DISABLED" && this.started) {
      this.anchor = this.getCursorPos ? this.getCursorPos() : { x: 0, y: 0 };
      this.idleSince = this.clock();
      this.warningShown = false;
      this.triggering = false;
      this._setState("MONITORING");
      this._startPolling();
    }
    return elig;
  }

  _startPolling() {
    this._stopPollTimer();
    this.pollTimer = this.setIntervalFn(() => this.tick(), this.config.POLL_INTERVAL_MS);
    if (typeof this.pollTimer?.unref === "function") {
      this.pollTimer.unref();
    }
  }

  _stopPollTimer() {
    if (this.pollTimer) {
      this.clearIntervalFn(this.pollTimer);
      this.pollTimer = null;
    }
  }

  _stopTimers() {
    this._stopPollTimer();
    if (this.retryTimer) {
      this.clearTimeoutFn(this.retryTimer);
      this.retryTimer = null;
    }
  }

  tick() {
    if (this.state !== "MONITORING" && this.state !== "WARNING") return;

    const elig = getTrackingEligibility(this.getState());
    if (!elig.eligible) {
      this.syncEligibility();
      return;
    }

    const pos = this.getCursorPos();
    const dx = Math.abs(pos.x - this.anchor.x);
    const dy = Math.abs(pos.y - this.anchor.y);
    const moved = dx > this.config.MOVE_THRESHOLD_PX || dy > this.config.MOVE_THRESHOLD_PX;

    if (moved) {
      // Never log raw coordinates
      this.logger.info?.("[MouseTracker] moved: true");
      this.anchor = pos;
      this.idleSince = this.clock();
      if (this.warningShown) {
        this.warningShown = false;
        this.onWarningClear();
      }
      this._setState("MONITORING");
      return;
    }

    const idleMs = this.clock() - this.idleSince;
    const warningAt = this.config.IDLE_LIMIT_MS - this.config.WARNING_BEFORE_MS;

    if (this.config.WARNING_BEFORE_MS > 0 && idleMs >= warningAt && idleMs < this.config.IDLE_LIMIT_MS) {
      const remainingSec = Math.max(1, Math.ceil((this.config.IDLE_LIMIT_MS - idleMs) / 1000));
      this.warningShown = true;
      this._setState("WARNING");
      this.onWarning({ remainingSec, idleMs });
      return;
    }

    if (idleMs >= this.config.IDLE_LIMIT_MS) {
      this._trigger();
    }
  }

  async _trigger(isRetry = false) {
    if (this.triggering && !isRetry) return;

    // Re-evaluate eligibility right before acting
    const elig = getTrackingEligibility(this.getState());
    if (!elig.eligible) {
      this.syncEligibility();
      return;
    }

    this.triggering = true;
    this._stopPollTimer();
    if (this.warningShown) {
      this.warningShown = false;
      this.onWarningClear();
    }
    this._setState("TRIGGERING");

    const idleSinceIso = new Date(this.idleSince).toISOString();
    const payload = {
      auto: true,
      reason: "mouse-idle",
      idleSince: idleSinceIso,
    };

    try {
      const res = await this.applyAutoBioBreak(payload);
      this.triggering = false;
      if (res?.status === "rejected") {
        this.onRejected(res);
        this._setState("DISABLED");
        return;
      }
      // created OR already-applied treated as success
      this.onApplied(res);
      this._setState("DISABLED");
    } catch (err) {
      const status = err?.status || 0;
      // Never retry on 4xx
      if (status >= 400 && status < 500) {
        this.triggering = false;
        this.onRejected({ status, reason: err?.message || "rejected" });
        this._setState("DISABLED");
        return;
      }

      if (!isRetry) {
        this.logger.warn?.("[MouseTracker] Network/5xx error, retrying once in 5s");
        this.onError({ willRetry: true, message: err?.message || "Network error" });
        this.retryTimer = this.setTimeoutFn(() => this._trigger(true), 5000);
        if (typeof this.retryTimer?.unref === "function") {
          this.retryTimer.unref();
        }
        return;
      }

      // Retry exhausted: give up, reset idle timer, return to MONITORING
      this.logger.error?.("[MouseTracker] Retry failed, resetting idle timer");
      this.onError({ willRetry: false, message: err?.message || "Network error" });
      this.triggering = false;
      this.anchor = this.getCursorPos ? this.getCursorPos() : this.anchor;
      this.idleSince = this.clock();
      this._setState("MONITORING");
      this._startPolling();
    }
  }
}

module.exports = { MouseIdleTracker };
