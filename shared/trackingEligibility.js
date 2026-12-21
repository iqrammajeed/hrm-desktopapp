/**
 * Shared single-source-of-truth eligibility rules for Activity Tracker.
 * Pure function: no side effects, no network calls, no I/O.
 */

/**
 * @typedef {Object} TrackingState
 * @property {boolean} isLoggedIn
 * @property {boolean} hasCheckedIn
 * @property {boolean} hasCheckedOut
 * @property {boolean} onBioBreak
 * @property {boolean} onBreakOne
 * @property {boolean} onBreakTwo
 * @property {boolean} inMeeting
 */

/**
 * @param {TrackingState} state
 * @returns {{ eligible: boolean, reason: 'not-logged-in'|'not-checked-in'|'checked-out'|'on-bio-break'|'on-break-one'|'on-break-two'|'in-meeting'|'ok' }}
 */
function getTrackingEligibility(state = {}) {
  if (!state.isLoggedIn) {
    return { eligible: false, reason: "not-logged-in" };
  }
  if (!state.hasCheckedIn) {
    return { eligible: false, reason: "not-checked-in" };
  }
  if (state.hasCheckedOut) {
    return { eligible: false, reason: "checked-out" };
  }
  if (state.onBioBreak) {
    return { eligible: false, reason: "on-bio-break" };
  }
  if (state.onBreakOne) {
    return { eligible: false, reason: "on-break-one" };
  }
  if (state.onBreakTwo) {
    return { eligible: false, reason: "on-break-two" };
  }
  if (state.inMeeting) {
    return { eligible: false, reason: "in-meeting" };
  }
  return { eligible: true, reason: "ok" };
}

module.exports = { getTrackingEligibility };
