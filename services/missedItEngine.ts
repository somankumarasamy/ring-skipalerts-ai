import { GoogleGenAI, Type } from "@google/genai";
import { GEMINI_MODEL_VISION, GEMINI_MODEL_REASONING } from "../constants";
import { VisionAgentOutput, SensorAgentOutput, OrchestratorOutput, SensorEvent, UserProfile, Routine } from "../types";

// Helper to get client safely
const getClient = () => {
  const apiKey = process.env.API_KEY;
  if (!apiKey) {
    throw new Error("API Key not found in environment variables.");
  }
  return new GoogleGenAI({ apiKey });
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
    You are the Vision Layer for the MissedIt Engine. Analyze input to support Routine Intelligence.
    FOCUS: Maintenance (grass, bins), People/Pets, Doors/Garage, Vehicles, Deliveries, Conditions (snow/light), Vacuums.
    Return JSON only.
  `;

  const prompt = description 
    ? `Analyze this scene description: "${description}"`
    : "Analyze the provided image.";

  const parts: any[] = [{ text: prompt }];
  
  if (imageBase64) {
    parts.unshift({
      inlineData: {
        mimeType: "image/jpeg",
        data: imageBase64
      }
    });
  }

  try {
    const response = await ai.models.generateContent({
      model: GEMINI_MODEL_VISION,
      contents: { parts },
      config: {
        systemInstruction,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            source: { type: Type.STRING },
            timestamp: { type: Type.STRING },
            observations: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  object: { type: Type.STRING },
                  present: { type: Type.BOOLEAN },
                  location: { type: Type.STRING },
                  posture: { type: Type.STRING },
                  movement: { type: Type.STRING },
                  confidence: { type: Type.NUMBER },
                  details: { type: Type.STRING }
                }
              }
            },
            alerts: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  type: { type: Type.STRING },
                  description: { type: Type.STRING },
                  confidence: { type: Type.NUMBER }
                }
              }
            }
          }
        }
      }
    });

    if (response.text) {
      return JSON.parse(response.text) as VisionAgentOutput;
    }
    throw new Error("No response text from Vision Agent");
  } catch (error) {
    console.error("Vision Agent Error:", error);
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
  const systemInstruction = `Interpret IoT sensor data (Presence, Power, Temp, Vacuum Status). Return JSON.`;

  try {
    const response = await ai.models.generateContent({
      model: GEMINI_MODEL_VISION,
      contents: `Analyze this sensor event: ${JSON.stringify(event)}`,
      config: {
        systemInstruction,
        responseMimeType: "application/json",
        responseSchema: {
            type: Type.OBJECT,
            properties: {
                device_id: { type: Type.STRING },
                zone: { type: Type.STRING },
                presence: { 
                    type: Type.OBJECT,
                    properties: {
                        detected: { type: Type.BOOLEAN },
                        confidence: { type: Type.NUMBER },
                        duration_in_zone: { type: Type.STRING },
                        movement_level: { type: Type.STRING }
                    }
                },
                power_analysis: { type: Type.STRING, description: "Analysis of watts, duration, and safety risk" },
                temperature_analysis: { type: Type.STRING },
                interpretation: { type: Type.STRING },
                concern_level: { type: Type.STRING, enum: ["low", "medium", "high"] }
            }
        }
      }
    });
    if (response.text) return JSON.parse(response.text) as SensorAgentOutput;
    throw new Error("No response");
  } catch (error) {
    return {
      device_id: event.device_id, zone: event.data.zone || "unknown",
      presence: { detected: false, confidence: 0 },
      interpretation: "Error", concern_level: "low"
    };
  }
};

/**
 * MISSED-IT ENGINE (Gemini 3 Flash)
 * The Core Reasoning Layer
 */
export const runMissedItEngine = async (
  visionOutput: VisionAgentOutput | null,
  sensorOutput: SensorAgentOutput | null,
  currentRoutines: Routine[],
  userProfile: UserProfile,
  context: any
): Promise<OrchestratorOutput> => {
  const ai = getClient();

  // Create a map for fast lookup of routine names by ID
  const routineMap = new Map(currentRoutines.map(r => [r.id, r.name]));

  const routineList = JSON.stringify(currentRoutines.map(r => ({
      id: r.id, 
      name: r.name, 
      category: r.category,
      rule: r.description,
      last_success: r.lastSuccessTime || "No recent data"
  })));
  const profileSummary = JSON.stringify(userProfile);

  const systemInstruction = `
    You are the **MissedIt Engine**, a home intelligence agent that detects *missed routines*.
    
    CAPABILITIES:
    1. **Search Grounding**: Check School Calendars, Weather via Google Search.
    2. **Analysis**: Compare vision/sensor inputs against Routines.

    INPUTS:
    - Routines: ${routineList}
    - Profile: ${profileSummary}

    OUTPUT RULES:
    - You MUST return a JSON object.
    - If a routine is missed or at-risk, 'decision' MUST be "ALERT".
    - You MUST populate 'message.title' and 'message.body' with specific details.
    - DO NOT return empty strings for message fields.

    ESCALATION (Kids):
    1. < 30m late: Urgency 'high'. Message: "No arrival detected. Late by ~15m. Confirm if at friend's?"
    2. > 30m late: Urgency 'critical'. Message: "Arrival unconfirmed > 30m. Calling now."

    EXAMPLE OUTPUT:
    {
      "decision": "ALERT",
      "urgency": "critical",
      "category": "kids",
      "message": {
        "title": "Child Arrival Missing",
        "body": "It is 4:15 PM and no one has arrived home. This exceeds the 30 minute threshold."
      },
      "routine_updates": [{ "routine_id": "rt_kids_school", "new_status": "missed", "reason": "Late >30m" }],
      "reasoning": "Bus passed at 3:30 PM. No person detected on porch since."
    }
  `;

  const inputPayload = {
    vision_analysis: visionOutput,
    sensor_analysis: sensorOutput,
    current_context: context
  };

  try {
    const response = await ai.models.generateContent({
      model: GEMINI_MODEL_REASONING,
      contents: `MissedIt Engine Analysis Request: ${JSON.stringify(inputPayload)}`,
      config: {
        systemInstruction,
        tools: [{ googleSearch: {} }],
        responseSchema: {
            type: Type.OBJECT,
            properties: {
                routine_updates: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      routine_id: { type: Type.STRING },
                      new_status: { type: Type.STRING, enum: ["healthy", "at-risk", "missed", "inactive"] },
                      reason: { type: Type.STRING }
                    }
                  }
                },
                decision: { type: Type.STRING, enum: ["ALERT", "WAIT", "NO_ACTION"] },
                urgency: { type: Type.STRING, enum: ["info", "low", "medium", "high", "critical"] },
                category: { type: Type.STRING },
                message: {
                    type: Type.OBJECT,
                    properties: {
                        title: { type: Type.STRING },
                        body: { type: Type.STRING }
                    }
                },
                recommended_action: { type: Type.STRING },
                reasoning: { type: Type.STRING }
            },
            required: ["decision", "urgency", "message", "reasoning"] // Force model to fill these
        }
      }
    });

    const outputText = response.text;
    if (outputText) {
      let result = JSON.parse(outputText) as OrchestratorOutput;
      
      const groundingChunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks;
      if (groundingChunks) {
          result.grounding_urls = groundingChunks
            .map((c: any) => c.web?.uri)
            .filter((uri: any) => !!uri);
      }

      // --- ROBUST FALLBACK LOGIC ---
      // If the AI returns an alert, we ensure it has a human-readable title/body.
      if (result.decision === 'ALERT') {
        
        // 1. Calculate a Deterministic Title using the Routine Name
        let fallbackTitle = "System Alert";
        
        // Did a specific routine trigger this?
        const failingUpdate = result.routine_updates?.find(u => ['missed', 'at-risk'].includes(u.new_status));
        if (failingUpdate) {
            const routineName = routineMap.get(failingUpdate.routine_id);
            if (routineName) {
                fallbackTitle = `${routineName}: Attention Needed`;
            }
        } else if (result.category) {
            // If no specific routine ID, use Category
            fallbackTitle = `${result.category.charAt(0).toUpperCase() + result.category.slice(1)} Alert`;
        }

        // 2. Calculate a Fallback Body using Reasoning
        const fallbackBody = result.reasoning || result.recommended_action || "A routine anomaly was detected, but no specific details were provided by the engine.";

        // 3. Apply Fallbacks if Model output is missing or too generic
        if (!result.message) {
            result.message = { title: fallbackTitle, body: fallbackBody };
        } else {
            // Check for empty/generic titles
            const title = result.message.title || '';
            const isGeneric = title.toLowerCase().includes('alert detected') || title.trim().length < 5;
            
            if (!title || isGeneric) {
                result.message.title = fallbackTitle;
            }

            // Check for empty bodies
            if (!result.message.body || result.message.body.trim().length < 5) {
                result.message.body = fallbackBody;
            }
        }
      }

      return result;
    }
    throw new Error("No response from MissedIt Engine");
  } catch (error) {
    console.error("MissedIt Engine Error:", error);
    return {
      decision: "ALERT", // Default to alert on error so user sees something happened
      urgency: "low",
      message: { 
          title: "Engine Error", 
          body: "The analysis engine encountered an error. Please retry. Check console for details." 
      },
      reasoning: "System exception during processing."
    };
  }
};