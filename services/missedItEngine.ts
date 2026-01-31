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
    You are the Vision Layer for the MissedIt Engine.
    Analyze visual input to support Routine Intelligence.
    
    FOCUS:
    - State of maintenance (grass height, trash bins present/absent, mailbox full/empty).
    - People/Pet locations and posture.
    - Door/Garage states (open/closed).
    - Vehicles in driveway vs garage.
    - **Deliveries**: Identify boxes/packages on porches.
    - **Exterior Conditions**: Snow accumulation, fallen leaves, lighting (is it dark/are lights on?).
    - **Automation**: Identify Robot Vacuums. Are they docked or stuck in the middle of a room?
    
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
 * MISSED-IT ENGINE (Gemini 3 Pro)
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

  const routineList = JSON.stringify(currentRoutines.map(r => ({
      id: r.id, 
      name: r.name, 
      rule: r.description,
      last_success: r.lastSuccessTime || "No recent data"
  })));
  const profileSummary = JSON.stringify(userProfile);

  const systemInstruction = `
    You are the **MissedIt Engine**, a home intelligence agent that detects *missed routines*.
    
    YOUR CAPABILITIES:
    1. **Google Search Grounding**: Check School Calendars, Weather (temp, rain).
    
    2. **Smart Appliance Logic (Power Sensors)**:
       - **Hazard**: If device='heater'/'iron' AND duration_seconds > 14400 (4 hrs) AND power > 100W -> Critical Alert.
       - **Inactivity**: If device='dishwasher' AND last_usage > 7 days -> 'Missed Routine' alert.
    
    3. **Automation Logic (Robot Vacuums)**:
       - **Stuck**: If Vision sees vacuum in open space AND Sensor says 'Error' or 'Idle' -> Alert.
       - **Missed**: If no cleaning cycle detected in 3 days -> 'Missed Routine' alert.

    4. **Precise Deadline Logic**:
       - **Package Logic**: If context indicates package delivered > 4 hours ago, status 'missed'.
       - **Lighting Logic**: If time > sunset and lights are OFF, status 'missed'.

    ROUTINES TO MONITOR:
    ${routineList}

    HOUSEHOLD CONTEXT:
    ${profileSummary}

    TASKS:
    - Compare 'vision_analysis' and 'sensor_analysis' against 'routine.rule'.
    - Use Google Search to validate external factors (Holidays, Weather).
    - Return a JSON object with status updates and alerts.

    OUTPUT RULES:
    - If you use Google Search, specificy the finding in the reasoning.
    - Urgency 'high' for fire risks (heaters) or security.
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
        tools: [{ googleSearch: {} }], // Enable Search Grounding
        thinkingConfig: { thinkingBudget: 1024 }, 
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
            }
        }
      }
    });

    const outputText = response.text;
    if (outputText) {
      let result = JSON.parse(outputText) as OrchestratorOutput;
      
      // Extract grounding metadata if available (for URLs)
      const groundingChunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks;
      if (groundingChunks) {
          result.grounding_urls = groundingChunks
            .map((c: any) => c.web?.uri)
            .filter((uri: any) => !!uri);
      }
      return result;
    }
    throw new Error("No response from MissedIt Engine");
  } catch (error) {
    console.error("MissedIt Engine Error:", error);
    return {
      decision: "NO_ACTION",
      urgency: "info",
      message: { title: "Error", body: "Engine processing failed." },
      reasoning: "System error or network issue."
    };
  }
};