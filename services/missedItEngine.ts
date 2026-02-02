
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

// Helper to clean Markdown JSON and find the actual JSON object if wrapped in text
const cleanJson = (text: string) => {
    let cleaned = text.replace(/```json/g, '').replace(/```/g, '').trim();
    const firstOpen = cleaned.indexOf('{');
    const lastClose = cleaned.lastIndexOf('}');
    if (firstOpen !== -1 && lastClose !== -1 && lastClose > firstOpen) {
        cleaned = cleaned.substring(firstOpen, lastClose + 1);
    }
    return cleaned;
};

/**
 * SPATIAL-TEMPORAL GATEKEEPER (Enhanced)
 * Returns a simple hash string of the scene state.
 */
export const getVisualHash = (curr: VisionAgentOutput): string => {
    // Sort observations to ensure deterministic hash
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
 * VISION AGENT (Gemini 3 Flash)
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
    ? `Analyze this scene description: "${description}"`
    : "Analyze the provided image. List critical objects and their STATES (Open/Closed, Full/Empty, Muddy/Clean). Ignore background noise.";

  const parts: any[] = [{ text: prompt }];
  if (imageBase64) {
    parts.unshift({ inlineData: { mimeType: "image/jpeg", data: imageBase64 } });
  }

  try {
    console.log(`[Vision] Sending request to ${GEMINI_MODEL_VISION}...`);
    const response = await ai.models.generateContent({
      model: GEMINI_MODEL_VISION,
      contents: { parts },
      config: {
        systemInstruction,
        responseMimeType: "application/json",
      }
    });

    if (response.text) {
        try {
            const parsed = JSON.parse(response.text);
            // SANITIZATION: Ensure observations is an array
            if (!Array.isArray(parsed.observations)) {
                parsed.observations = [];
            }
            // Add timestamps if missing
            if (!parsed.timestamp) parsed.timestamp = new Date().toISOString();
            if (!parsed.source) parsed.source = "vision_agent";
            
            return parsed as VisionAgentOutput;
        } catch (e) {
            console.error("Vision JSON Parse Error", e);
            throw new Error("Failed to parse Vision Agent JSON");
        }
    }
    throw new Error("No response text from Vision Agent");
  } catch (error: any) {
    console.error("Vision Agent Error:", error);
    
    const errString = error.message || JSON.stringify(error);
    if (errString.includes('429') || errString.includes('Quota') || errString.includes('RESOURCE_EXHAUSTED')) {
        throw new Error("429 RESOURCE_EXHAUSTED: Vision Agent quota exceeded.");
    }

    return {
      source: "simulated_fallback",
      timestamp: new Date().toISOString(),
      observations: [{ object: "unknown", present: false, location: "unknown", confidence: 0 }],
      alerts: []
    };
  }
};

/**
 * SENSOR AGENT (Gemini 3 Flash)
 */
export const runSensorAgent = async (event: SensorEvent): Promise<SensorAgentOutput> => {
  const ai = getClient();
  const systemInstruction = `Interpret IoT sensor data (Presence, Power, Temp). Return JSON.`;
  try {
    console.log("[Sensor] Sending request...");
    const response = await ai.models.generateContent({
      model: GEMINI_MODEL_VISION,
      contents: `Analyze this sensor event: ${JSON.stringify(event)}`,
      config: {
        systemInstruction,
        responseMimeType: "application/json",
      }
    });
    if (response.text) return JSON.parse(response.text) as SensorAgentOutput;
    throw new Error("No response");
  } catch (error: any) {
    const errString = error.message || JSON.stringify(error);
    if (errString.includes('429') || errString.includes('Quota') || errString.includes('RESOURCE_EXHAUSTED')) {
         throw new Error("429 RESOURCE_EXHAUSTED: Sensor Agent quota exceeded.");
    }
    return { device_id: event.device_id, zone: "unknown", presence: { detected: false, confidence: 0 }, interpretation: "Error", concern_level: "low" };
  }
};

/**
 * MISSED-IT ENGINE (Gemini 3 Pro)
 * Multi-Turn Tool Use Implementation
 */
export const runMissedItEngine = async (
  visionOutput: VisionAgentOutput | null,
  sensorOutput: SensorAgentOutput | null,
  currentRoutines: Routine[],
  userProfile: UserProfile,
  context: any,
  previousMemory?: AgentMemory,
  executionState?: ExecutionState
): Promise<OrchestratorOutput> => {
  const ai = getClient();
  const now = Date.now();
  
  // --- 1. SMART INTERVALS ---
  const currentVisualHash = visionOutput ? getVisualHash(visionOutput) : "";
  const hasVisualChange = !executionState || currentVisualHash !== executionState.last_visual_hash;
  const isUrgentTrigger = !!sensorOutput || context.trigger === 'DEMO_MODE_FORCE';
  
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
          message: { title: "Skipped", body: "No significant changes or interval met." },
          updated_execution_state: {
              last_run_by_category: nextRunTimes,
              last_visual_hash: currentVisualHash
          }
      };
  }

  try {
      // --- 2. CONTEXT CACHING ---
      let cacheName = executionState?.cache_name;
      if (!cacheName) {
           cacheName = await createOrGetCache(ai, currentRoutines, userProfile);
      }

      // --- 3. PROMPT CONSTRUCTION ---
      const routineList = JSON.stringify(currentRoutines.map(r => ({
          id: r.id, name: r.name, category: r.category, rule: r.description, last_success: r.lastSuccessTime
      })));
      const profileSummary = JSON.stringify(userProfile);
      const memorySummary = previousMemory ? JSON.stringify(previousMemory) : "No previous memory.";

      const fallbackSystemInstruction = `
        You are the **MissedIt Engine**, an autonomous home agent.
        CAPABILITIES: Spatio-Temporal Reasoning, Cross-Device Correlation, Tool Use, Marathon Memory.
        CONTEXT: Routines: ${routineList}. Profile: ${profileSummary}.

        TITLES & TONE:
        1. **High/Critical Urgency**: Use STANDARD, CLEAR titles.
           - Examples: "Security Alert", "Safety Warning", "Routine Failure", "Environment Alert".
           - Body must be direct and factual. DO NOT use metaphors or jokes for High/Critical events.
        2. **Low/Medium/Info**: You may be helpful and slightly witty (especially for pets/kids), but keep it professional.
           - "Muddy Paws Detected" is good. "Dirt Explosion Imminent" is too much.
           - "Trash Day Reminder" is good. "Garbage Day Apocalypse" is too much.

        LOGIC RULES:
        1. **Visuals > Weather**: If a pet looks muddy/wet (even partially), IGNORE "Clear" weather reports.
        2. **Partial matches**: Mud on paws/legs is sufficient to trigger 'rt_muddy_paws'.
        3. **Safety First**: Prioritize garage/door security and kids/elderly safety.

        OUTPUT SCHEMA:
        You must ALWAYS return a JSON object. Do not return markdown text outside the JSON.
        {
            "decision": "ALERT" | "WAIT" | "NO_ACTION" | "SKIPPED_NO_CHANGE",
            "urgency": "info" | "low" | "medium" | "high" | "critical",
            "category": "security" | "kids" | "pets" | "trash" | "etc",
            "message": { "title": "Standardized Title", "body": "Clear description" },
            "reasoning": "Explanation of your logic",
            "routine_updates": [ { "routine_id": "id", "new_status": "at-risk", "reason": "why" } ],
            "updated_memory": { ... }
        }
      `;

      const inputPayload = {
        vision_analysis: visionOutput,
        sensor_analysis: sensorOutput,
        current_context: context,
        memory: memorySummary,
        active_categories: categoriesToCheck
      };

      // --- MULTI-TURN LOOP ---
      const history: any[] = [
          { role: 'user', parts: [{ text: `Analysis Request: ${JSON.stringify(inputPayload)}` }] }
      ];

      let turnCount = 0;
      const MAX_TURNS = 5; 
      let toolUsageLog: string[] = [];

      while (turnCount < MAX_TURNS) {
          
          const config: any = {};

          if (cacheName) {
               // USE CACHE
               // @ts-ignore
               config.cachedContent = cacheName;
          } else {
               // FALLBACK
               config.systemInstruction = fallbackSystemInstruction;
               config.tools = [{ 
                  functionDeclarations: AGENT_TOOLS 
               }];
          }

          const modelParams: any = {
              model: GEMINI_MODEL_REASONING,
              contents: history,
              config: config
          };

          console.log(`[Engine] Turn ${turnCount + 1}. Requesting ${GEMINI_MODEL_REASONING}... (Cache: ${!!cacheName})`);
          
          let response;
          try {
              response = await ai.models.generateContent(modelParams);
          } catch (e: any) {
              if (cacheName && (e.message?.includes('404') || e.message?.includes('not found'))) {
                  console.warn("[Engine] Cache not found (expired?). Retrying without cache.");
                  cacheName = undefined; // Clear invalid cache
                  config.cachedContent = undefined;
                  config.systemInstruction = fallbackSystemInstruction;
                  config.tools = [{ 
                      functionDeclarations: AGENT_TOOLS 
                  }];
                  response = await ai.models.generateContent(modelParams);
              } else {
                  throw e;
              }
          }

          const candidate = response.candidates?.[0];
          if (!candidate) throw new Error("Empty candidate in response");

          // SAFETY & STOP REASON CHECK
          if (candidate.finishReason && candidate.finishReason !== 'STOP') {
             console.warn(`[Engine] Model stopped with reason: ${candidate.finishReason}`);
             if (candidate.finishReason === 'SAFETY') {
                 throw new Error("Model refused response due to Safety filters.");
             }
          }

          const content = candidate.content;
          if (!content) throw new Error("Empty content in response");

          // Check for Function Calls
          const functionCallPart = content.parts.find(p => p.functionCall);
          
          if (functionCallPart) {
              const fc = functionCallPart.functionCall;
              if(!fc) continue; 

              console.log(`[Engine] Agent called tool: ${fc.name}`);
              toolUsageLog.push(`Called tool: ${fc.name}`);

              let toolResult;
              if (fc.name === 'check_schedule_exception') {
                  toolResult = await executeCheckSchedule(fc.args);
              } else if (fc.name === 'check_weather') {
                  toolResult = await executeCheckWeather(fc.args);
              } else {
                  toolResult = { error: "Unknown tool" };
              }

              history.push(content); 
              history.push({
                  role: 'function',
                  parts: [{
                      functionResponse: {
                          name: fc.name,
                          response: { result: toolResult }
                      }
                  }]
              });
              turnCount++;
          } else {
              // Final Answer
              const text = response.text || "";
              console.log(`[Engine] Raw Text Response (${text.length} chars):`, text);
              
              try {
                  const cleanedText = cleanJson(text); // Handle Markdown JSON
                  let result = JSON.parse(cleanedText) as OrchestratorOutput;
                  
                  // VALIDATION: Ensure critical fields exist
                  if (!result.decision) {
                      throw new Error("Parsed JSON missing 'decision' field");
                  }

                  if (toolUsageLog.length > 0) {
                      result.reasoning = `[Tool Use: ${toolUsageLog.join(', ')}] ${result.reasoning || ''}`;
                  }
                  
                  const groundingChunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks;
                  if (groundingChunks) {
                      result.grounding_urls = groundingChunks.map((c: any) => c.web?.uri).filter((uri: any) => !!uri);
                  }

                  if (!result.message) result.message = { title: "Update", body: result.reasoning || "Analysis complete." };
                  
                  result.updated_execution_state = {
                      last_run_by_category: nextRunTimes,
                      last_visual_hash: currentVisualHash,
                      cache_name: cacheName
                  };

                  return result;

              } catch (jsonError: any) {
                  // Fallback Force JSON
                  console.log("[Engine] JSON Parse Failed or Validation Error:", jsonError.message);
                  
                  history.push(content);
                  history.push({ role: 'user', parts: [{ text: "CRITICAL: The previous response was not valid JSON or missing the 'decision' field. Output ONLY valid JSON matching the schema." }] });
                  
                  try {
                      const finalJsonResp = await ai.models.generateContent({
                          model: GEMINI_MODEL_REASONING,
                          contents: history,
                          config: { responseMimeType: "application/json" }
                      });

                      const finalText = finalJsonResp.text || "";
                      console.log("[Engine] Fallback JSON Text:", finalText);

                      if (finalText) {
                          const cleanedFallback = cleanJson(finalText);
                          const finalRes = JSON.parse(cleanedFallback) as OrchestratorOutput;
                          
                          if (!finalRes.decision) finalRes.decision = "ALERT"; // Last resort default
                          
                          finalRes.updated_execution_state = {
                              last_run_by_category: nextRunTimes,
                              last_visual_hash: currentVisualHash,
                              cache_name: cacheName
                          };
                          return finalRes;
                      }
                  } catch (fallbackError) {
                      console.error("Fallback JSON generation failed:", fallbackError);
                      break; 
                  }
                  break;
              }
          }
      }
      
      throw new Error("Engine failed to generate valid JSON after multiple attempts.");

  } catch (error: any) {
    console.error("MissedIt Engine Error:", error);
    
    // Improved error parsing to detect wrapped JSON errors
    const errorMessage = error.message || JSON.stringify(error);
    const isBillingError = errorMessage.includes("429") || errorMessage.includes("403") || errorMessage.includes("RESOURCE_EXHAUSTED");

    return {
      decision: "ALERT",
      urgency: "low",
      message: { 
          title: isBillingError ? "API Error" : "Engine Error", 
          body: isBillingError ? "Quota exceeded or Billing inactive." : `Processing failed: ${errorMessage.slice(0, 50)}...`
      },
      reasoning: `Exception in reasoning loop: ${errorMessage}`
    };
  }
};
