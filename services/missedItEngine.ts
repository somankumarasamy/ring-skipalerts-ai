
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

/**
 * SPATIAL-TEMPORAL GATEKEEPER
 */
export const getVisualHash = (curr: VisionAgentOutput): string => {
    const obs = curr.observations || [];
    const sorted = [...obs].sort((a, b) => a.object.localeCompare(b.object));
    const parts = sorted.map(o => `${o.object}:${o.present}:${o.location}`);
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
    4. **Mail/Packages**: Mailbox (OPEN/CLOSED/OVERFLOWING). Packages (PRESENT/ABSENT on porch).
    5. **Vehicles**: User's Car (IN DRIVEWAY/IN GARAGE/GONE). Is it stationary or moving?
    6. **Safety**: People count. Identity (Kid/Elderly/Unknown). Posture (STANDING/LYING DOWN/FALLEN). Toys in driveway.

    Output valid JSON with keys: source, timestamp, observations (array of object, present, location, confidence, details), alerts.
  `;

  const prompt = description 
    ? `Analyze description: "${description}"`
    : "Analyze image. List critical objects (people, pets, vehicles, packages, doors) and their states.";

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
  
  const reasoningSystemInstruction = `
    You are the **MissedIt Engine**, an autonomous home agent.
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
        * Stranger detection.
    - **MEDIUM**: Routine failure requiring action today.
        * Trash missed, Mail overflow, Muddy dog indoors.
    - **LOW**: Gentle reminders / Minor routine deviations.
        * Package left on porch < 4 hours.
        * Mail check reminder.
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
    4. **Escalation**: If 'time_since_expected' > 30 mins for kids/elderly, urgency MUST be CRITICAL.
    5. **Weather Criticality**: Freezing temps (< 0C) with pets outside is ALWAYS CRITICAL.
    6. **Skip Info**: Do NOT generate alerts for "Info" urgency. If it is just a status update, set decision to "NO_ACTION". "Low" is allowed for gentle reminders.
    7. **Tool Usage**: If you use a tool, you MUST use the result to generate the final JSON. Do not stop.

    COMPLIANCE (NO EXCEPTIONS):
    - If context indicates kids/elderly are late > 30 minutes, urgency MUST be "critical".
    - If pets are outside and temperature < 0C or extreme heat, urgency MUST be "critical".
    - If garage/door open during quiet hours, urgency MUST be "high".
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

  // --- EXECUTION LOOP ---
  let cacheName = executionState?.cache_name;
  if (!cacheName) {
      cacheName = await createOrGetCache(ai, currentRoutines, userProfile);
  }

  const inputPayload = {
    vision_analysis: visionOutput,
    sensor_analysis: sensorOutput,
    current_context: context,
    active_categories: categoriesToCheck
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
          const result = JSON.parse(cleaned) as OrchestratorOutput;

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
