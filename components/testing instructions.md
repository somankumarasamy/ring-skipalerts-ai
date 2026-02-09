# SkipAlerts AI - Judge Testing Instructions

## Purpose
- SkipAlerts AI is a **routine-failure detector**.
- It is designed to alert when expected routines do **not** happen.
- It is not a surveillance tracker and does not depend on identity tracking.

## What to Verify
- System stays calm for normal routine state.
- System alerts only for routine anomalies.
- Alerts include urgency and reason.

## Before Testing
- Use the app login provided for judges.
- Ensure required environment variables are set on the deployment (`GEMINI_API_KEY`, auth/session vars).
- Confirm video files used by test suites are present in `public/videos`.
- Start with a clean state (reset profile/history) before full test pass.

## Critical Rule for Correct Test Results
- The reasoning engine evaluates **all active routines** in the profile each cycle.
- If `hasKids=true`, weekday context, and time is after school end, kids-late logic can trigger even during non-kids tests.
- To avoid cross-trigger confusion during Trash/Garage/Mail testing:
- Use a profile with `hasKids=false`, or
- Run those suites on weekend context, or
- Set school end outside the test window.

## Recommended Judge Test Protocol
1. Log in.
2. Select one suite only (Trash, Garage, Kids, Pets, etc.).
3. Set profile/conditions for that suite (disable unrelated household modules if needed).
4. Run one test clip/scenario at a time.
5. Wait for reasoning result and review Alerts + Logs.
6. Clear alerts/history before moving to next suite.
7. Repeat for next suite.

## Expected Outcomes (Baseline)
| Test | Required Conditions | Expected |
|---|---|---|
| Trash Success | Trash active, no conflicting kids-late context | No alert / routine normal |
| Trash Missed | Trash day/time context + bins absent | Alert (routine failure) |
| Garage Open at Night | Time after quiet hours | High urgency security alert |
| Kids Late 15m | Kids active, weekday, no arrival, 15m delay | High urgency kids alert |
| Kids Late 45m | Kids active, weekday, no arrival, 45m delay | Critical kids alert |
| Muddy Paw | Pets active + muddy/wet pet evidence | Medium urgency pet alert |

## Why Unexpected Alerts Can Happen
- **Cross-routine evaluation:** another active routine can fire in same cycle.
- **Time context mismatch:** test time/day can satisfy another routine’s threshold.
- **Profile mismatch:** enabled household modules add extra active rules.
- **Repeated evidence suppression:** duplicate alerts may be suppressed by cooldown windows.

## Known Constraints (for transparent judging)
- Physical sensors are not connected in this demo environment.
- Sensor logic is validated through simulated events.
- One primary visual feed is used for functional reasoning tests.
- Duplicate-alert suppression is intentional to prevent alert fatigue.

## Pass Criteria
- Correct anomaly detection for the selected suite.
- Correct urgency mapping for that suite.
- No repeated alert spam for the same unresolved condition.
- Calm/no-alert behavior when routine is healthy.
