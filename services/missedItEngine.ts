
import { GoogleGenAI, Type } from "@google/genai";
import { GEMINI_MODEL_VISION, GEMINI_MODEL_REASONING, CATEGORY_INTERVALS, IS_DEMO_MODE } from "../constants";
import { VisionAgentOutput, SensorAgentOutput, OrchestratorOutput, SensorEvent, UserProfile, Routine, AgentMemory, ExecutionState, RoutineCategory } from "../types";
import { AGENT_TOOLS, executeCheckSchedule, executeCheckWeather } from "./tools";
import { createOrGetCache } from "./contextCache";

// Helper to get client safely
const getClient = () => {
  const apiKey = process.env.API_KEY;
  if (!apiKey) {
    throw new Error("API Key not found in environment variables.");
  }
  return new GoogleGenAI({ apiKey });
};

// Robust JSON Cleaner
const cleanJson = (text: string) => {
    // 1. Remove Markdown code blocks
    let cleaned = text.replace(/```json/g, '').replace(/```/g, '');
    
    // 2. Find the first '{' and the last '}'
    const firstOpen = cleaned.indexOf('{');
    const lastClose = cleaned.lastIndexOf('}');
    
    if (firstOpen !== -1 && lastClose !== -1 && lastClose > firstOpen) {
        cleaned = cleaned.substring(firstOpen, lastClose + 1);
    }
    
    return cleaned.trim();
};

const parseDurationToMinutes = (value?: string): number | null => {
  if (!value) return null;
  const normalized = String(value).toLowerCase().trim();
  const match = normalized.match(/(\d+)\s*(minute|minutes|hour|hours|day|days)/);
  if (!match) return null;
  const amount = Number(match[1]);
  const unit = match[2];
  if (!Number.isFinite(amount)) return null;
  if (unit.startsWith("minute")) return amount;
  if (unit.startsWith("hour")) return amount * 60;
  if (unit.startsWith("day")) return amount * 24 * 60;
  return null;
};

const parseClockToMinutes = (value?: string): number | null => {
  if (!value) return null;
  const match = String(value).match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return null;
  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) return null;
  return (hours * 60) + minutes;
};

const arePeopleVisible = (visionOutput: VisionAgentOutput | null): boolean => {
  if (!visionOutput?.observations?.length) return false;
  const peopleObs = visionOutput.observations.find((observation) => /people/i.test(observation.object));
  if (!peopleObs) return false;
  if (!peopleObs.present) return false;
  const details = String(peopleObs.details || "");
  if (/count\s*:\s*0/i.test(details)) return false;
  return true;
};

type KidsPolicySignals = {
  has_kids_routine: boolean;
  school_day: boolean;
  kids_late_minutes: number | null;
  people_visible: boolean;
  should_alert_missing_arrival: boolean;
  required_urgency: "high" | "critical" | null;
  suppress_kids_after_one_hour: boolean;
};

const buildKidsPolicySignals = (
  context: any,
  userProfile: UserProfile,
  currentRoutines: Routine[],
  visionOutput: VisionAgentOutput | null
): KidsPolicySignals => {
  const hasKidsRoutine = currentRoutines.some((routine) => routine.id === "rt_kids_school");
  const day = String(context?.day_of_week || "").toLowerCase();
  const schoolDay = day !== "saturday" && day !== "sunday";
  const peopleVisible = arePeopleVisible(visionOutput);

  let kidsLateMinutes = parseDurationToMinutes(context?.state_duration_hint);
  if (kidsLateMinutes === null) {
    const nowMinutes = parseClockToMinutes(context?.time_of_day);
    const dismissalMinutes = parseClockToMinutes(userProfile?.schedules?.schoolEnd);
    if (nowMinutes !== null && dismissalMinutes !== null) {
      kidsLateMinutes = Math.max(0, nowMinutes - dismissalMinutes);
    }
  }

  const suppressKidsAfterOneHour = Boolean(
    hasKidsRoutine &&
    schoolDay &&
    !peopleVisible &&
    kidsLateMinutes !== null &&
    kidsLateMinutes > 60
  );

  const shouldAlert = Boolean(
    hasKidsRoutine &&
    schoolDay &&
    !peopleVisible &&
    kidsLateMinutes !== null &&
    kidsLateMinutes > 0 &&
    kidsLateMinutes <= 60
  );

  const requiredUrgency =
    shouldAlert
      ? (kidsLateMinutes! > 30 ? "critical" : "high")
      : null;

  return {
    has_kids_routine: hasKidsRoutine,
    school_day: schoolDay,
    kids_late_minutes: kidsLateMinutes,
    people_visible: peopleVisible,
    should_alert_missing_arrival: shouldAlert,
    required_urgency: requiredUrgency,
    suppress_kids_after_one_hour: suppressKidsAfterOneHour
  };
};

const urgencyRank: Record<OrchestratorOutput["urgency"], number> = {
  info: 0,
  low: 1,
  medium: 2,
  high: 3,
  critical: 4
};

const enforceKidsUrgencyPolicy = (
  result: OrchestratorOutput,
  kidsPolicySignals: KidsPolicySignals
): OrchestratorOutput => {
  if (!kidsPolicySignals.should_alert_missing_arrival || !kidsPolicySignals.required_urgency) {
    return result;
  }

  const requiredUrgency = kidsPolicySignals.required_urgency;
  const existingUrgencyRank = urgencyRank[result.urgency] ?? 0;
  const requiredUrgencyRank = urgencyRank[requiredUrgency];
  const finalUrgency = existingUrgencyRank >= requiredUrgencyRank ? result.urgency : requiredUrgency;

  const enforcedTitle = finalUrgency === "critical" ? "Safety Warning" : "Routine Failure";
  const lateBy = kidsPolicySignals.kids_late_minutes ?? 0;
  const enforcedBody = `Children arrival routine is delayed by ${lateBy} minutes. Please verify safety.`;
  const policyReason = `Policy enforcement applied: kids_late_minutes=${lateBy}, required_urgency=${requiredUrgency}.`;
  const routineUpdates = result.routine_updates ? [...result.routine_updates] : [];
  if (!routineUpdates.some((update) => update.routine_id === "rt_kids_school")) {
    routineUpdates.push({
      routine_id: "rt_kids_school",
      new_status: "at-risk",
      reason: `Children not detected after expected arrival. Delay=${lateBy} minutes.`
    });
  }

  return {
    ...result,
    decision: "ALERT",
    category: "kids",
    urgency: finalUrgency,
    message: {
      title: result.message?.title || enforcedTitle,
      body: result.message?.body || enforcedBody
    },
    reasoning: result.reasoning ? `${result.reasoning} ${policyReason}` : policyReason,
    routine_updates: routineUpdates
  };
};

const enforceKidsOverSixtyMinuteSuppression = (
  result: OrchestratorOutput,
  kidsPolicySignals: KidsPolicySignals
): OrchestratorOutput => {
  if (!kidsPolicySignals.suppress_kids_after_one_hour) {
    return result;
  }

  const category = String(result.category || "").toLowerCase();
  const hasKidsRoutineUpdate = Boolean(result.routine_updates?.some((update) => update.routine_id === "rt_kids_school"));
  const text = `${result.message?.title || ""} ${result.message?.body || ""} ${result.reasoning || ""}`.toLowerCase();
  const mentionsKids = /(kid|kids|child|children|school arrival)/.test(text);
  const isKidsDecision = category === "kids" || hasKidsRoutineUpdate || mentionsKids;
  if (!isKidsDecision) {
    return result;
  }

  const lateBy = kidsPolicySignals.kids_late_minutes ?? 0;
  const suppressionReason = `Kids policy suppression applied: late=${lateBy} minutes (>60), assumed already escalated.`;
  return {
    ...result,
    decision: "NO_ACTION",
    urgency: "info",
    category: "kids",
    message: {
      title: "No Action",
      body: "Kids arrival delay exceeds 60 minutes; additional repeated alert suppressed."
    },
    reasoning: result.reasoning ? `${result.reasoning} ${suppressionReason}` : suppressionReason,
    routine_updates: []
  };
};

const hasPeoplePresenceEvidence = (visionOutput: VisionAgentOutput | null): boolean => {
  if (!visionOutput?.observations?.length) return false;
  return visionOutput.observations.some((observation) => {
    const object = String(observation.object || "").toLowerCase();
    if (!/(people|person|human|adult|child|kid)/.test(object)) return false;
    if (!observation.present) return false;
    const details = String(observation.details || "").toLowerCase();
    if (/count\s*:\s*0/.test(details)) return false;
    return true;
  });
};

const hasPerimeterBreachEvidence = (visionOutput: VisionAgentOutput | null): boolean => {
  if (!visionOutput?.observations?.length) return false;

  const fromObservations = visionOutput.observations.some((observation) => {
    const object = String(observation.object || "").toLowerCase();
    const details = String(observation.details || "").toLowerCase();
    const isPerimeterObject = /(door|garage|window|gate)/.test(object);
    const isBreachState = /(open|ajar|unlocked|forced|broken|breach)/.test(details);
    return isPerimeterObject && isBreachState;
  });

  if (fromObservations) return true;

  return Boolean(
    visionOutput.alerts?.some((alert) => {
      const text = `${alert.type || ""} ${alert.description || ""}`.toLowerCase();
      return /(intrusion|forced|break|breach|door\s+open|garage\s+open|window\s+open)/.test(text);
    })
  );
};

const mentionsUnknownPerson = (result: OrchestratorOutput): boolean => {
  const text = `${result.message?.title || ""} ${result.message?.body || ""} ${result.reasoning || ""}`.toLowerCase();
  return /(unknown|unrecognized|stranger)/.test(text) || (/(person|people|adult|individual|human)/.test(text) && /security alert/.test(text));
};

const enforceNoPersonOnlySecurityAlerts = (
  result: OrchestratorOutput,
  visionOutput: VisionAgentOutput | null
): OrchestratorOutput => {
  const decision = String(result.decision || "").toUpperCase();
  const category = String(result.category || "").toLowerCase();
  if (decision !== "ALERT") return result;
  if (category !== "security") return result;

  const hasUnknownPersonSignal = mentionsUnknownPerson(result) || hasPeoplePresenceEvidence(visionOutput);
  if (!hasUnknownPersonSignal) return result;
  if (hasPerimeterBreachEvidence(visionOutput)) return result;

  const suppressionReason = "Policy filter applied: person-only security detection ignored (no perimeter breach evidence).";
  return {
    ...result,
    decision: "NO_ACTION",
    urgency: "info",
    message: {
      title: "No Action",
      body: "Person-only activity detected without a security breach; alert suppressed."
    },
    reasoning: result.reasoning ? `${result.reasoning} ${suppressionReason}` : suppressionReason,
    routine_updates: []
  };
};

const enforceNoPackageAlerts = (result: OrchestratorOutput): OrchestratorOutput => {
  const decision = String(result.decision || "").toUpperCase();
  if (decision !== "ALERT") return result;

  const text = `${result.category || ""} ${result.message?.title || ""} ${result.message?.body || ""} ${result.reasoning || ""}`.toLowerCase();
  const mentionsPackage = /(package|parcel|porch box|delivery box)/.test(text);
  if (!mentionsPackage) return result;

  const hasMailboxRoutineUpdate = Boolean(result.routine_updates?.some((update) => update.routine_id === "rt_mailbox"));
  if (hasMailboxRoutineUpdate) return result;

  const suppressionReason = "Package signal ignored for hackathon scope; package workflows are disabled.";
  return {
    ...result,
    decision: "NO_ACTION",
    urgency: "info",
    message: {
      title: "No Action",
      body: "Package-related alert suppressed for current hackathon scope."
    },
    reasoning: result.reasoning ? `${result.reasoning} ${suppressionReason}` : suppressionReason,
    routine_updates: []
  };
};

/**
 * SPATIAL-TEMPORAL GATEKEEPER
 */
export const getVisualHash = (curr: VisionAgentOutput): string => {
    const normalizeText = (value: string): string => value.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
    const normalizeObject = (value: string): string => {
        const key = normalizeText(value);
        if (key.includes('garage') && key.includes('door')) return 'garage_door';
        if (key.includes('front') && key.includes('door')) return 'front_door';
        if (key.includes('door')) return 'door';
        if (key.includes('trash') || key.includes('bin') || key.includes('recycling')) return 'trash_bin';
        if (key.includes('mail')) return 'mailbox';
        if (key.includes('package') || key.includes('parcel')) return 'ignored_package';
        if (key.includes('people') || key.includes('person') || key.includes('kid') || key.includes('child')) return 'people';
        if (key.includes('pet') || key.includes('dog') || key.includes('cat')) return 'pet';
        if (key.includes('car') || key.includes('vehicle')) return 'vehicle';
        if (key.includes('toy') || key.includes('bike')) return 'toy';
        return key || 'unknown';
    };
    const normalizeLocation = (value: string): string => {
        const key = normalizeText(value);
        if (!key) return 'unknown';
        if (key.includes('curb')) return 'curb';
        if (key.includes('porch')) return 'porch';
        if (key.includes('driveway')) return 'driveway';
        if (key.includes('garage')) return 'garage';
        if (key.includes('yard')) return 'yard';
        if (key.includes('door')) return 'door';
        if (key.includes('inside') || key.includes('house')) return 'house';
        return key;
    };
    const normalizeDetails = (value?: string): string => {
        const key = normalizeText(value || '');
        if (!key) return 'none';
        if (key.includes('open')) return 'open';
        if (key.includes('closed')) return 'closed';
        if (key.includes('ajar')) return 'ajar';
        if (key.includes('overflow')) return 'overflow';
        if (key.includes('absent') || key.includes('none')) return 'absent';
        if (key.includes('mud') || key.includes('dirty')) return 'muddy';
        if (key.includes('wet')) return 'wet';
        if (key.includes('count_0') || key.includes('count0')) return 'count_0';
        if (key.includes('count_1') || key.includes('count1')) return 'count_1';
        return key;
    };

    const observations = curr.observations || [];
    const latestByObject = new Map<string, { present: boolean; location: string; details: string }>();
    for (const observation of observations) {
        const object = normalizeObject(observation.object || '');
        if (object === 'ignored_package') continue;
        latestByObject.set(object, {
            present: Boolean(observation.present),
            location: normalizeLocation(observation.location || ''),
            details: normalizeDetails(observation.details)
        });
    }
    const parts = Array.from(latestByObject.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([object, state]) => `${object}:${state.present ? '1' : '0'}:${state.location}:${state.details}`);
    return parts.join('|');
};

export const hasSignificantVisualChange = (prev: VisionAgentOutput | null, curr: VisionAgentOutput): boolean => {
  if (!prev) return true;
  return getVisualHash(prev) !== getVisualHash(curr);
};

/**
 * VISION AGENT
 */
export const runVisionAgent = async (
  imageBase64: string | undefined, 
  description: string | undefined
): Promise<VisionAgentOutput> => {
  const ai = getClient();
  const systemInstruction = `
    You are the Vision Layer. Extract CRITICAL STATE data only.
    **IGNORE** generic background (trees, sky, distant street traffic, neighbors).

    FOCUS AREAS:
    1. **Perimeter**: Garage Door (OPEN/CLOSED/AJAR), Front Door (OPEN/CLOSED), Windows (OPEN/CLOSED).
    2. **Hygiene (Pets/Kids)**: Inspect for MUD, DIRT, or WETNESS on paws, legs, belly, face, or clothes.
    3. **Trash/Recycling**: Bins (PRESENT/ABSENT/OVERFLOWING). Are they at the CURB or the HOUSE?
    4. **Mail Routine**: Mailbox may be off-camera. Track mailbox-check interaction proxy (person visibly checking/interacting with mailbox area).
    5. **Vehicles**: User's Car (IN DRIVEWAY/IN GARAGE/GONE). Is it stationary or moving?
    6. **Safety**: People count. Identity (Kid/Elderly). Posture (STANDING/LYING DOWN/FALLEN).

    Output valid JSON with keys: source, timestamp, observations (array of object, present, location, confidence, details), alerts.
  `;

  const prompt = description 
    ? `Analyze description: "${description}"`
    : "Analyze image. List critical objects (people, pets, vehicles, bins, mailbox-check interaction activity, doors) and their states.";

  const parts: any[] = [{ text: prompt }];
  if (imageBase64) {
    parts.unshift({ inlineData: { mimeType: "image/jpeg", data: imageBase64 } });
  }

  try {
    const response = await ai.models.generateContent({
      model: GEMINI_MODEL_VISION,
      contents: { parts },
      config: { systemInstruction, responseMimeType: "application/json" }
    });

    if (response.text) {
        const parsed = JSON.parse(response.text);
        if (!parsed.observations) parsed.observations = [];
        if (!parsed.timestamp) parsed.timestamp = new Date().toISOString();
        return parsed as VisionAgentOutput;
    }
    throw new Error("No response text");
  } catch (error: any) {
    console.error("Vision Error:", error);
    return {
      source: "error_fallback",
      timestamp: new Date().toISOString(),
      observations: [],
      alerts: []
    };
  }
};

/**
 * SENSOR AGENT
 */
export const runSensorAgent = async (event: SensorEvent): Promise<SensorAgentOutput> => {
  const ai = getClient();
  try {
    const response = await ai.models.generateContent({
      model: GEMINI_MODEL_VISION,
      contents: `Analyze sensor event: ${JSON.stringify(event)}`,
      config: { responseMimeType: "application/json" }
    });
    if (response.text) return JSON.parse(response.text) as SensorAgentOutput;
    throw new Error("No response");
  } catch (error) {
    return { device_id: event.device_id, zone: "unknown", presence: { detected: false, confidence: 0 }, interpretation: "Error", concern_level: "low" };
  }
};

/**
 * MISSED-IT ENGINE (Reasoning Version)
 */
export const runMissedItEngine = async (
  visionOutput: VisionAgentOutput | null,
  sensorOutput: SensorAgentOutput | null,
  currentRoutines: Routine[],
  userProfile: UserProfile,
  context: any,
  previousMemory?: AgentMemory,
  executionState?: ExecutionState,
  isPrivacyMode: boolean = false
): Promise<OrchestratorOutput> => {
  const ai = getClient();
  const now = Date.now();
  
  // Smart Intervals Logic
  const currentVisualHash = visionOutput ? getVisualHash(visionOutput) : "";
  const hasVisualChange = !executionState || currentVisualHash !== executionState.last_visual_hash;
  const isUrgentTrigger = !!sensorOutput || context.trigger === 'DEMO_MODE_FORCE' || context.trigger === 'LIVE_FEED';
  
  const categoriesToCheck: string[] = [];
  const nextRunTimes: Record<string, number> = executionState ? { ...executionState.last_run_by_category } : {};

  if (isUrgentTrigger) {
      currentRoutines.forEach(r => {
          if (!categoriesToCheck.includes(r.category)) categoriesToCheck.push(r.category);
          nextRunTimes[r.category] = now;
      });
  } else {
      const categories = Array.from(new Set(currentRoutines.map(r => r.category)));
      for (const cat of categories) {
          const lastRun = nextRunTimes[cat] || 0;
          const interval = IS_DEMO_MODE ? 10000 : (CATEGORY_INTERVALS[cat] || 60000); 
          if (now - lastRun > interval || hasVisualChange) {
              categoriesToCheck.push(cat);
              nextRunTimes[cat] = now; 
          }
      }
  }

  if (categoriesToCheck.length === 0 && !isUrgentTrigger) {
      return {
          decision: "SKIPPED_NO_CHANGE",
          urgency: "info",
          message: { title: "Skipped", body: "No changes." },
          updated_execution_state: { last_run_by_category: nextRunTimes, last_visual_hash: currentVisualHash },
          is_local: isPrivacyMode
      };
  }

  // --- REASONING SYSTEM PROMPT ---
  const routineList = JSON.stringify(currentRoutines.map(r => ({
      id: r.id, category: r.category, rule: r.description
  })));
  const kidsPolicySignals = buildKidsPolicySignals(context, userProfile, currentRoutines, visionOutput);
  
  const reasoningSystemInstruction = `
    You are the routine missing detector, an autonomous home agent, checking for any routine is failed out lined in URGENCY STANDARDS(STRICT).
    CAPABILITIES: Spatio-Temporal Reasoning, Cross-Device Correlation, Tool Use, Marathon Memory.
    CONTEXT: Routines: ${routineList}. Profile: ${JSON.stringify(userProfile)}. Memory: ${JSON.stringify(previousMemory || {})}

    URGENCY STANDARDS (STRICT):
    - **CRITICAL**: Threat to life or severe safety risk.
        * Kids missing/late > 30 mins.
        * Elderly fall detected or missing at night.
        * Pets locked outside in EXTREME weather (Freezing/Heat).
        * Fire/Smoke/Water Leak.
    - **HIGH**: Security breach or urgent attention needed.
        * Garage/Door open at night.
        * Kids missing/late < 30 mins.
    - **MEDIUM**: Routine failure requiring action today.
        * Trash missed, Muddy dog indoors.
    - **LOW**: Gentle reminders / Minor routine deviations.
        * Mailbox route not checked for 7 days.

    
    TITLES & TONE:
    1. **High/Critical Urgency**: Use STANDARD, CLEAR titles.
       - Examples: "Security Alert", "Safety Warning", "Routine Failure", "Environment Alert".
       - Body must be direct and factual. DO NOT use metaphors or jokes for High/Critical events.
    2. **Medium**: You may be helpful and slightly witty (especially for pets/kids), but keep it professional.
       - "Muddy Paws Detected" is good. "Dirt Explosion Imminent" is too much.
       - "Trash Day Reminder" is good. "Garbage Day Apocalypse" is too much.

    LOGIC RULES:
    1. **Visuals > Weather**: If a pet looks muddy/wet (even partially), IGNORE "Clear" weather reports.
    2. **Partial matches**: Mud on paws/legs is sufficient to trigger 'rt_muddy_paws'.
    3. **Safety First**: Prioritize garage/door security and kids/elderly safety.
    4. **Escalation**: If kids are late > 30 and <= 60 mins, urgency MUST be CRITICAL. If kids are late > 60 mins, set "NO_ACTION" (assume earlier escalation already sent). Elderly late > 30 mins remains CRITICAL.
    5. **Weather Criticality**: Freezing temps (< 0C) with pets outside is ALWAYS CRITICAL.
    6. **Skip Info**: Do NOT generate alerts for "Info" urgency. If it is just a status update, set decision to "NO_ACTION". "Low" is allowed for gentle reminders. 
    7. **Tool Usage**: If you use a tool, you MUST use the result to generate the final JSON. Do not stop.
    8. **Policy Signals**: Use INPUT_DATA.policy_signals as authoritative structured policy context when present.
    9. **Kids Delay Rule**: If INPUT_DATA.policy_signals.kids.should_alert_missing_arrival is true, decision MUST be "ALERT" with urgency = INPUT_DATA.policy_signals.kids.required_urgency.
    10. **Kids Suppression Rule**: If INPUT_DATA.policy_signals.kids.suppress_kids_after_one_hour is true, decision MUST be "NO_ACTION".
    11. **Person-only Policy**: Unknown/unrecognized person presence alone is NOT an alert. Set decision to "NO_ACTION" unless there is explicit door/garage/window breach evidence.
    12. **Mailbox Proxy Rule**: Mailbox may be off-camera. Use absence of mailbox-check interaction activity over time (context duration) as evidence for weekly low-urgency reminder.
    13. **Package Scope Rule**: Ignore package/parcel events for current hackathon scope. Do not create package alerts.

    COMPLIANCE (NO EXCEPTIONS):
    - If kids are late > 30 and <= 60 minutes, urgency MUST be "critical".
    - If kids are late > 60 minutes, decision MUST be "NO_ACTION" (assume prior alerts already sent).
    - If context indicates elderly are late > 30 minutes, urgency MUST be "critical".
    - If pets are outside and temperature < 0C or extreme heat, urgency MUST be "critical".
    - If garage/door open during quiet hours, urgency MUST be "high".
    - Do NOT generate alerts if No urgency standards met.
    - Do NOT generate alerts if any mowing hazards found. GOAL is to check routine failure in mowing. No need to check for objects in the Lawn.
    - These are hard constraints. Do not downgrade urgency below the required level.
    - Ignore allowed 1-hour arrival window for Children and alert when routine is failed.
    - If policy_signals.kids.required_urgency is provided, never downgrade below it.
    - If policy_signals.kids.suppress_kids_after_one_hour is true, do not emit kids alerts.
    - Person-only presence (no perimeter breach evidence) MUST be "NO_ACTION".
    - Package/parcel-only signals MUST be "NO_ACTION".

    SELF-CHECK (REQUIRED):
    1) Does any hard constraint apply? If yes, set urgency accordingly.
    2) If you violated a hard constraint, rewrite the JSON with the correct urgency.

    OUTPUT SCHEMA:
    You must ALWAYS return a JSON object. Do not return markdown text outside the JSON.
    {
        "decision": "ALERT" | "WAIT" | "NO_ACTION" | "SKIPPED_NO_CHANGE",
        "urgency": "low" | "medium" | "high" | "critical",
        "category": "security" | "kids" | "pets" | "trash" | "etc",
        "message": { "title": "Standardized Title", "body": "Clear description" },
        "reasoning": "Explanation of your logic",
        "routine_updates": [ { "routine_id": "id", "new_status": "at-risk", "reason": "why" } ],
        "updated_memory": { ... }
    }
  `;

  // --- EXECUTION LOOP ---
  let cacheName = executionState?.cache_name;
  if (!cacheName) {
      cacheName = await createOrGetCache(ai, currentRoutines, userProfile);
  }

  const inputPayload = {
    vision_analysis: visionOutput,
    sensor_analysis: sensorOutput,
    current_context: context,
    active_categories: categoriesToCheck,
    policy_signals: {
      kids: kidsPolicySignals
    }
  };

  const history: any[] = [
      { role: 'user', parts: [{ text: `INPUT_DATA: ${JSON.stringify(inputPayload)}` }] }
  ];

  let turnCount = 0;
  const MAX_TURNS = 3; 

  while (turnCount < MAX_TURNS) {
      const config: any = {};
      
      if (cacheName) {
           // @ts-ignore
           config.cachedContent = cacheName;
           config.responseMimeType = "application/json";
      } else {
           config.systemInstruction = reasoningSystemInstruction;
           config.tools = [{ functionDeclarations: AGENT_TOOLS }];
           config.responseMimeType = "application/json";
      }

      console.log(`[Engine] Turn ${turnCount + 1}. Running ${GEMINI_MODEL_REASONING}...`);

      let response;
      try {
          response = await ai.models.generateContent({
              model: GEMINI_MODEL_REASONING,
              contents: history,
              config: config
          });
      } catch (e: any) {
          if (cacheName && (e.message?.includes('404') || e.message?.includes('not found'))) {
              console.warn("Cache missing, retrying raw.");
              cacheName = undefined;
              config.cachedContent = undefined;
              config.systemInstruction = reasoningSystemInstruction;
              config.tools = [{ functionDeclarations: AGENT_TOOLS }];
              response = await ai.models.generateContent({
                  model: GEMINI_MODEL_REASONING,
                  contents: history,
                  config: config
              });
          } else {
              throw e;
          }
      }

      const content = response.candidates?.[0]?.content;
      if (!content) throw new Error("Empty content");

      // Tool Check
      const fc = content.parts.find(p => p.functionCall)?.functionCall;
      if (fc) {
          console.log(`[Engine] Tool Call: ${fc.name}`);
          let result;
          if (fc.name === 'check_schedule_exception') result = await executeCheckSchedule(fc.args);
          else if (fc.name === 'check_weather') result = await executeCheckWeather(fc.args);
          else result = { error: "Unknown tool" };

          history.push(content);
          history.push({ role: 'function', parts: [{ functionResponse: { name: fc.name, response: { result } } }] });
          turnCount++;
          continue;
      }

      // Final JSON Processing
      const text = response.text || "";
      console.log(`[Engine] Raw Output: ${text.substring(0, 100)}...`);

       // HANDLE EMPTY RESPONSE (Edge Case Retry)
      if (!text && !fc) {
          console.warn("[Engine] Empty response received. Retrying without cache + JSON mime...");
          cacheName = undefined;
          config.cachedContent = undefined;
          config.systemInstruction = reasoningSystemInstruction;
          config.tools = [{ functionDeclarations: AGENT_TOOLS }];
          config.responseMimeType = "application/json";
          response = await ai.models.generateContent({
              model: GEMINI_MODEL_REASONING,
              contents: history,
              config: config
          });
      }
      
      try {
          const cleaned = cleanJson(text);
          const parsedResult = JSON.parse(cleaned) as OrchestratorOutput;
          const kidsSuppressedResult = enforceKidsOverSixtyMinuteSuppression(parsedResult, kidsPolicySignals);
          const kidsEnforcedResult = enforceKidsUrgencyPolicy(kidsSuppressedResult, kidsPolicySignals);
          const securityFilteredResult = enforceNoPersonOnlySecurityAlerts(kidsEnforcedResult, visionOutput);
          const result = enforceNoPackageAlerts(securityFilteredResult);

          // Add grounding
          const groundingChunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks;
          if (groundingChunks) {
              result.grounding_urls = groundingChunks.map((c: any) => c.web?.uri).filter((uri: any) => !!uri);
          }

          result.updated_execution_state = {
              last_run_by_category: nextRunTimes,
              last_visual_hash: currentVisualHash,
              cache_name: cacheName
          };
          result.is_local = isPrivacyMode;

          return result;

      } catch (e: any) {
          console.error("JSON Parse Error:", e);
          // NO FALLBACK - Return the raw error as an alert so user sees what happened
          return {
              decision: "ALERT",
              urgency: "high",
              category: "system",
              message: { title: "SYSTEM_PARSING_FAILURE", body: "Model output invalid JSON." },
              reasoning: `Raw Output: ${text}`,
              is_local: isPrivacyMode
          };
      }
  }

  return {
      decision: "NO_ACTION",
      urgency: "info",
      message: { title: "MAX_TURNS_REACHED", body: "Agent loop exhausted." },
      is_local: isPrivacyMode
  };
};
