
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
