# SkipAlerts AI Architecture

![Architectural Diagram 2](https://storage.googleapis.com/skipalerts-media/images/Architectural%20Diagram%202.png)

## 1) System Intent
- Detect **routine failures** (what did not happen), not generic activity.
- Keep a **calm default state** and alert only when rule-defined anomalies are detected.
- Combine fast visual grounding with deeper temporal/context reasoning.

## 2) Top-Level Components
- **Frontend App (React + TypeScript)**  
  - `components/Dashboard.tsx` orchestrates runtime flow, alert handling, cooldown suppression, and UI state.
  - `components/LiveMonitor.tsx` + `components/LiveCameraFeed.tsx` handle source connection and frame capture.
  - `components/SimulationPanel.tsx` provides test entry points (clip injection, static scenarios, manual upload).
- **Agent Services**
  - `services/missedItEngine.ts` contains:
    - `runVisionAgent` (Gemini 3 Flash)
    - `runSensorAgent` (Gemini 3 Flash)
    - `runMissedItEngine` (Gemini 3 Pro reasoning loop + tool calls + policy enforcement)
  - `services/contextCache.ts` builds/uses cached prompt context for Gemini reasoning.
  - `services/tools.ts` provides tool declarations and local tool execution (`check_schedule_exception`, `check_weather`).
- **Auth/Serving Layer**
  - `server.mjs` serves the SPA and exposes `/api/auth/login`, `/api/auth/status`, `/api/auth/logout` with signed cookie sessions.

## 3) End-to-End Runtime Flow
1. User connects a source (webcam or injected video) or runs a static scenario.
2. Frame/text input is sent to `runVisionAgent`.
3. Sensor events (if present) are sent to `runSensorAgent`.
4. Visual-change gate (`hasSignificantVisualChange`) and interval checks decide whether reasoning should run.
5. `runMissedItEngine` receives:
   - vision analysis
   - sensor analysis
   - active routines
   - user profile
   - current context (time/day/trigger/state-duration hint)
   - memory and execution state
6. Gemini 3 Pro may call tools, then returns structured JSON decision.
7. Post-model policy filters enforce hard constraints.
8. Dashboard updates routines/alerts/logs and sends notification events.

## 4) Agentic Pipeline (Detailed)

### Vision Agent (`runVisionAgent`)
- Model: `gemini-3-flash-preview`.
- Responsibility: convert visual input into structured observations.
- Output shape: source, timestamp, observations, alerts.

### Sensor Agent (`runSensorAgent`)
- Model: `gemini-3-flash-preview`.
- Responsibility: interpret sensor events into normalized semantic sensor output.

### Reasoning Agent (`runMissedItEngine`)
- Model: `gemini-3-pro-preview`.
- Responsibility:
  - spatio-temporal reasoning
  - routine rule evaluation
  - tool use
  - memory-aware decision making
- Execution style: iterative loop with tool-calling turns, max turn cap, JSON-only output expectation.

## 5) Prompt Context + Caching Design
- Context cache (`createOrGetCache`) stores system instruction + routines + profile + tools with TTL.
- Runtime passes `INPUT_DATA` with current evidence and policy signals.
- If cache is missing/expired, engine falls back to direct prompt run.

## 6) Policy Enforcement Layer (Deterministic Guardrails)
Applied after model output parse in `services/missedItEngine.ts`:
- **Kids urgency policy**  
  - >30 and <=60 min late: escalation enforced.
- **Kids over-60 suppression**  
  - >60 min: forced `NO_ACTION` (assumed already escalated).
- **Person-only security suppression**  
  - Unknown person presence alone does not produce security alert without perimeter breach evidence.
- **Package scope suppression**  
  - Package/parcel alerts suppressed for current hackathon scope.

## 7) Alert Hygiene Controls
- **Visual diff gating** reduces unnecessary reasoning calls.
- **Category-based cooldown suppression** prevents repeated alerts for same unresolved condition.
- **Decision normalization** ensures consistent UI behavior (`ALERT`, `WAIT`, `NO_ACTION`, `SKIPPED_NO_CHANGE`).

## 8) State Model
- In-memory runtime state in `Dashboard`:
  - `agentMemory`
  - `executionState` (last run by category, visual hash, cache name)
  - alert suppression signature map
- Browser persistence (`localStorage`):
  - `skipAlert_profile`
  - `skipAlert_routines`
  - `skipAlert_alerts`
  - `skipAlert_logs`

## 9) Notification Routing
- Notification simulation supports:
  - Push
  - SMS (threshold-based)
  - Calls (critical + allowed categories)
- UI delivery via `components/NotificationToast.tsx`.

## 10) Authentication and Security Boundary
- Server-side credential check using env vars:
  - `JUDGE_USERNAME`
  - `JUDGE_PASSWORD`
  - `SESSION_SECRET`
- Signed, HTTP-only session cookie (`skipalerts_session`) with TTL.
- Frontend auth client in `services/authClient.ts`.

## 11) Failure Handling and Recovery
- Vision/sensor failures return fallback-safe outputs.
- Reasoning parse failures emit structured `SYSTEM_PARSING_FAILURE` alert.
- Cache-miss retries automatically without cached content.
- Source-load failures (clip/webcam) are surfaced as source errors and monitoring is stopped.

## 12) Key Files
- `components/Dashboard.tsx`
- `components/LiveMonitor.tsx`
- `components/LiveCameraFeed.tsx`
- `components/SimulationPanel.tsx`
- `services/missedItEngine.ts`
- `services/contextCache.ts`
- `services/tools.ts`
- `server.mjs`
- `constants.ts`

