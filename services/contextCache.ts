
import { GoogleGenAI } from "@google/genai";
import { UserProfile, Routine } from "../types";
import { GEMINI_MODEL_REASONING } from "../constants";
import { AGENT_TOOLS } from "./tools";

/**
 * CONTEXT CACHE MANAGER
 * 
 * This service handles the creation of a 'CachedContent' resource on Google's servers.
 * It bundles:
 * 1. The System Instructions (Personality, Tools)
 * 2. The User Profile (Static)
 * 3. The Routine Definitions (Static)
 * 
 * Benefits:
 * - Reduces input token count by ~80% per request.
 * - Significantly lowers cost and latency.
 * - Allows for complex, large system prompts without penalty.
 */

// Cache TTL in seconds (1 hour is standard for a session)
const CACHE_TTL_SECONDS = 3600; 

export const createOrGetCache = async (
  ai: GoogleGenAI, 
  routines: Routine[], 
  profile: UserProfile,
  existingCacheName?: string
): Promise<string | undefined> => {
  
  // If we already have a valid cache name, we might want to verify it still exists,
  // but for this MVP we'll assume the engine handles 404s by retrying without cache.
  // However, since we want to *update* the cache if routines change, strictly we should recreate.
  // For the Hackathon, we'll create a new one every time the App reloads or resets.

  const routineList = JSON.stringify(routines.map(r => ({
      id: r.id, name: r.name, category: r.category, rule: r.description
  })));
  
  const profileSummary = JSON.stringify(profile);

  const systemInstruction = `
    You are the **MissedIt Engine**, an autonomous home agent.
    
    CAPABILITIES:
    1. **Spatio-Temporal Reasoning**: Compare Object Locations vs. Time vs. Rules.
    2. **Cross-Device Correlation**: Combine Vision data with Sensor data.
    3. **Tool Use**: Use 'check_schedule_exception' and 'check_weather'.
    4. **Marathon Memory**: Use provided memory to track long-running issues.

    TONE:
    - Life Safety: Strict, Urgent.
    - Minor/Pets: Witty, Humorous, "Butler-esque".

    STATIC CONTEXT (DO NOT HALLUCINATE CHANGES TO THIS):
    - Routines: ${routineList}
    - Profile: ${profileSummary}

    OUTPUT SCHEMA:
    You must ALWAYS return a JSON object. Do not return markdown text outside the JSON.
    {
      "decision": "ALERT" | "WAIT" | "NO_ACTION" | "SKIPPED_NO_CHANGE",
      "urgency": "info" | "low" | "medium" | "high" | "critical",
      "category": "security" | "kids" | "pets" | "trash" | "etc",
      "message": { "title": "Short Title", "body": "Description of event" },
      "reasoning": "Explanation of your logic",
      "routine_updates": [ { "routine_id": "id", "new_status": "at-risk", "reason": "why" } ],
      "updated_memory": { ... }
    }
    
    TASK: The user will provide current sensor/vision inputs and a list of 'active_categories' to check. You must check the inputs against the Routines in those categories.
  `;

  try {
    // Note: Client-side caching creation via API key is supported in the new SDK.
    // We attempt to create a cache.
    if (!ai.caches) {
        console.warn("Context Caching not supported in this SDK version.");
        return undefined;
    }

    console.log(`[Cache] Attempting to create cache for model: ${GEMINI_MODEL_REASONING}`);
    
    const cache = await ai.caches.create({
      model: GEMINI_MODEL_REASONING,
      config: {
        systemInstruction: systemInstruction,
        // FIX: Remove googleSearch, only allow functionDeclarations to avoid "unsupported" conflict
        tools: [{ 
            functionDeclarations: AGENT_TOOLS 
        }],
        ttl: `${CACHE_TTL_SECONDS}s`,
      }
    });

    console.log(`[Cache] Created successfully: ${cache.name}`);
    return cache.name;

  } catch (error: any) {
    // Detailed error logging to help debug billing/model issues
    console.warn("[Cache] Failed to create cache. Proceeding without cache.", error.message);
    
    // CRITICAL: If cache creation hits rate limits, stop everything.
    const errorMessage = error.message || JSON.stringify(error);
    if (errorMessage.includes('429') || errorMessage.includes('RESOURCE_EXHAUSTED')) {
        throw new Error("429 RESOURCE_EXHAUSTED: Cache creation quota exceeded.");
    }
    
    if (errorMessage.includes('403') || errorMessage.includes('404')) {
        console.warn("NOTE: This likely means the model 'gemini-3-pro-preview' does not support caching yet, or Billing is not fully active.");
    }
    
    // Graceful degradation for other errors: The engine will run without cache, just slower.
    return undefined;
  }
};
