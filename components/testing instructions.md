# SkipAlerts AI - Testing Instructions

## Objective
- Validate routine-failure detection, not surveillance events.
- Confirm the app stays calm when routines are healthy.
- Confirm alerts are raised only when routine rules are violated.

## Scope for Hackathon Testing
- Package alerts are disabled for this hackathon scope.
- Person-only unknown presence is suppressed unless there is perimeter breach evidence.
- Kids late alerts are suppressed after 60 minutes (assumed previously escalated).
- Mail routine is a weekly mailbox-check reminder, not package logic.

## Pre-Test Setup
- Login with judge credentials.
- Start from a clean state (Reset) before a full run.
- Use one test suite at a time.
- Ensure expected media files exist in `public/videos`.

## Important Rule for Reliable Results
- The engine evaluates all active routines in the profile.
- To avoid cross-category interference, disable unrelated household modules before each suite.
- If testing Trash or Mail, avoid active Kids/Security contexts that can trigger independent rules.

## Test Protocol (Recommended)
1. Select one suite (Trash, Mail, Garage, Kids, Pets, Lawn).
2. Confirm profile and time context match that suite.
3. Run one test at a time.
4. Check result in Alerts + Logs.
5. Clear alerts before next test.
6. Repeat.

## Expected Baseline Outcomes
| Test | Expected Result |
|---|---|
| Trash Success | No alert |
| Trash Missed | Routine failure alert |
| Mail Missed (7 days no check activity) | Low urgency gentle reminder |
| Mail Success (recent check activity) | No alert |
| Garage Open at Night | High urgency security alert |
| Kids Late 15 min | High urgency kids alert |
| Kids Late 45 min | Critical kids alert |
| Kids Late > 60 min | No action (suppressed) |
| Muddy Paw | Medium urgency pet alert |

## Known Simulation Constraints
- Real-world time is compressed into short runs.
- Minor visual variation can still affect reasoning cadence.
- Sensor behavior is simulated (no physical hardware in this demo).
- Live tool checks (school schedule/weather) can add variability in controlled tests.
- To reduce cross-routine/context interference, judges should click **Reset** before each suite and onboard with only the routines relevant to that specific test.

## Pass Criteria
- Correct alert/no-alert outcome for selected suite.
- Correct urgency for triggered alerts.
- No repeated alert spam for same unresolved condition.
- Calm behavior when routine conditions are satisfied.
