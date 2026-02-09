
import { GoogleGenAI } from "@google/genai";
import { UserProfile, Routine } from "../types";
import { GEMINI_MODEL_REASONING } from "../constants";
import { AGENT_TOOLS } from "./tools";

// Cache TTL in seconds (1 hour)
const CACHE_TTL_SECONDS = 3600; 

export const createOrGetCache = async (
  ai: GoogleGenAI, 
  routines: Routine[], 
  profile: UserProfile,
  existingCacheName?: string
): Promise<string | undefined> => {
  
  const routineList = JSON.stringify(routines.map(r => ({
      id: r.id, category: r.category, rule: r.description
  })));
  
  // MATCHING THE ENGINE'S REASONING PROMPT
  const systemInstruction = `
    You are the **MissedIt Engine**, an autonomous home agent.
    CAPABILITIES: Spatio-Temporal Reasoning, Cross-Device Correlation, Tool Use, Marathon Memory.
    CONTEXT: Routines: ${routineList}. Profile: ${JSON.stringify(profile)}.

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
        * Mailbox not checked for 7 days (mailbox route activity absent).
        * Appliance finished/unused.
    
    TITLES & TONE:
    1. **High/Critical Urgency**: Use STANDARD, CLEAR titles.
       - Examples: "Security Alert", "Safety Warning", "Routine Failure", "Environment Alert".
       - Body must be direct and factual. DO NOT use metaphors or jokes for High/Critical events.
    2. **Medium/Low Urgency**: You may be helpful and slightly witty (especially for pets/kids), but keep it professional.
       - "Muddy Paws Detected" is good. "Dirt Explosion Imminent" is too much.
       - "Trash Day Reminder" is good. "Garbage Day Apocalypse" is too much.

    LOGIC RULES:
    1. **Visuals > Weather**: If a pet looks muddy/wet (even partially), IGNORE "Clear" weather reports.
    2. **Partial matches**: Mud on paws/legs is sufficient to trigger 'rt_muddy_paws'.
    3. **Safety First**: Prioritize garage/door security and kids/elderly safety.
    4. **Escalation**: If kids are late > 30 and <= 60 mins, urgency MUST be CRITICAL. If kids are late > 60 mins, set "NO_ACTION" (assume earlier escalation already sent). Elderly late > 30 mins remains CRITICAL.
    5. **Weather Criticality**: Freezing temps (< 0C) with pets outside is ALWAYS CRITICAL.
    6. **Skip Info**: Do NOT generate alerts for "Info" urgency. If it is just a status update, set decision to "NO_ACTION". "Low" is allowed for gentle reminders.
    7. **Policy Signals**: Use INPUT_DATA.policy_signals as authoritative structured policy context when present.
    8. **Kids Delay Rule**: If INPUT_DATA.policy_signals.kids.should_alert_missing_arrival is true, decision MUST be "ALERT" with urgency = INPUT_DATA.policy_signals.kids.required_urgency.
    9. **Kids Suppression Rule**: If INPUT_DATA.policy_signals.kids.suppress_kids_after_one_hour is true, decision MUST be "NO_ACTION".
    9. **Person-only Policy**: Unknown/unrecognized person presence alone is NOT an alert. Set decision to "NO_ACTION" unless there is explicit door/garage/window breach evidence.
    10. **Mailbox Proxy Rule**: Mailbox may be off-camera. Use absence of mailbox-check interaction activity over time (context duration) as evidence for weekly reminder.
    11. **Package Scope Rule**: Ignore package/parcel events for current hackathon scope. Do not create package alerts.

    COMPLIANCE (NO EXCEPTIONS):
    - If kids are late > 30 and <= 60 minutes, urgency MUST be "critical".
    - If kids are late > 60 minutes, decision MUST be "NO_ACTION" (assume prior alerts already sent).
    - If context indicates elderly are late > 30 minutes, urgency MUST be "critical".
    - If pets are outside and temperature < 0C or extreme heat, urgency MUST be "critical".
    - If garage/door open during quiet hours, urgency MUST be "high".
    - If policy_signals.kids.required_urgency is provided, never downgrade below it.
    - If policy_signals.kids.suppress_kids_after_one_hour is true, do not emit kids alerts.
    - Person-only presence (no perimeter breach evidence) MUST be "NO_ACTION".
    - Package/parcel-only signals MUST be "NO_ACTION".
    - These are hard constraints. Do not downgrade urgency below the required level.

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

  try {
    if (!ai.caches) {
        console.warn("Context Caching not supported in this SDK version.");
        return undefined;
    }

    console.log(`[Cache] Creating strict cache for ${GEMINI_MODEL_REASONING}`);
    
    const cache = await ai.caches.create({
      model: GEMINI_MODEL_REASONING,
      config: {
        systemInstruction: systemInstruction,
        tools: [{ functionDeclarations: AGENT_TOOLS }],
        ttl: `${CACHE_TTL_SECONDS}s`,
      }
    });

    console.log(`[Cache] Created: ${cache.name}`);
    return cache.name;

  } catch (error: any) {
    console.warn("[Cache] Creation failed. Using direct prompting.", error.message);
    return undefined;
  }
};
