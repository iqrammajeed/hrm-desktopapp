# Activity Tracker

Two independent triggers can automatically start a **Bio Break**:
- **Trigger A (Mouse Idle — Local Only):** OS cursor steady for `IDLE_LIMIT_MS` (default **4 min**). No polling or heartbeat sent to the backend while tracking; only one API call fires when applying the break.
- **Trigger B (App Closed / Offline — Server-Enforced):** When the app is fully quit or goes offline for more than `OFFLINE_GRACE_MS` (default **3 min**), the backend applies the Bio Break using server timestamps.

## Configuration Reference
| Variable | Default | Description |
| --- | --- | --- |
| `MOUSE_IDLE_LIMIT_MS` | `240000` (4 min) | Idle duration before auto Bio Break |
| `POLL_INTERVAL_MS` | `1000` (1 s) | Local cursor poll interval |
| `MOVE_THRESHOLD_PX` | `3` | Minimum cursor delta to count as movement |
| `WARNING_BEFORE_MS` | `30000` (30 s) | Warning countdown before trigger (`0` disables) |
| `IDLE_SOURCE` | `'mouse'` | `'mouse'` or `'system'` |
| `OFFLINE_GRACE_MS` | `180000` (3 min) | Grace buffer after app close |
| `HEARTBEAT_INTERVAL_MS` | `30000` (30 s) | Heartbeat interval (`+/- 10%` jitter) |
| `CONNECTION_LOSS_GRACE_MS` | `OFFLINE_GRACE_MS` | Grace buffer on crash / network drop |

## Testing with Shortened Timers
```bash
MOUSE_IDLE_LIMIT_MS=10000 WARNING_BEFORE_MS=3000 OFFLINE_GRACE_MS=20000 npm start
```

Run automated unit tests:
```bash
node --test tests/activityTracker.test.js
```

## Privacy Statement
Raw cursor coordinates (`x`, `y`) remain strictly in memory on the user's device. They are **never** sent over the network, stored on disk, or written to logs. Logs only record `moved: true/false` and state transitions.

## Manual QA Checklist
| Scenario | Expected Result |
| --- | --- |
| Not logged in / Not checked in / Checked out | Tracking OFF, no timers running |
| On Bio Break / Break One / Break Two / In Meeting | Tracking OFF, no timers running |
| Mouse moves before 4 min | Idle timer resets, warning cancelled |
| Warning appears at 3m 30s | Accessible toast countdown shown |
| Idle reaches 4 min | Single Bio Break call fires; never double-fires |
| Close window button | Hides to system tray, keeps tracking |
| Quit while eligible | Shows 3-minute confirmation dialog |
| Reopen within 3 min | Heartbeat cancels pending grace |
| Force-kill / network drop > 3 min | Server job applies Bio Break atomically |
| Server deploy / restart during grace | Recovery hold prevents mass-applying breaks |
