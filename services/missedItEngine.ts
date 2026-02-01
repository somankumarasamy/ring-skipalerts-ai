import { GoogleGenAI, Type } from "@google/genai";
import { GEMINI_MODEL_VISION, GEMINI_MODEL_REASONING } from "../constants";
import { VisionAgentOutput, SensorAgentOutput, OrchestratorOutput, SensorEvent, UserProfile, Routine, AgentMemory } from "../types";
import { AGENT_TOOLS, executeCheckSchedule, executeCheckWeather } from "./tools";

// Helper to get client safely
const getClient = () => {
  const apiKey = process.env.API_KEY;
  if (!apiKey) {
    throw new Error("API Key not found in environment variables.");
  }
  return new GoogleGenAI({ apiKey });
};

/**
 * SPATIAL-TEMPORAL GATEKEEPER
 * (No changes to this function, keeping it lightweight)
 */
export const hasSignificantVisualChange = (
  prev: VisionAgentOutput | null, 
  curr: VisionAgentOutput
): boolean => {
  if (!prev) return true; 
  if (prev.observations.length !== curr.observations.length) return true;
  const sortFn = (a: any, b: any) => a.object.localeCompare(b.object);
  const prevSorted = [...prev.observations].sort(sortFn);
  const currSorted = [...curr.observations].sort(sortFn);
  for (let i = 0; i < prevSorted.length; i++) {
    const p = prevSorted[i];
    const c = currSorted[i];
    if (p.object !== c.object) return true;
    if (p.present !== c.present) return true;
    if (p.location !== c.location) return true;
  }
  if ((prev.alerts?.length || 0) !== (curr.alerts?.length || 0)) return true;
  return false; 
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
    You are the Vision Layer. Extract SPATIAL data.
    Identify objects and their precise ZONES (e.g., Curb, Porch, Driveway, Garage, Kitchen Counter).
    Return JSON only.
  `;

  const prompt = description 
    ? `Analyze this scene description: "${description}"`
    : "Analyze the provided image. Where are the objects located?";

  const parts: any[] = [{ text: prompt }];
  if (imageBase64) {
    parts.unshift({ inlineData: { mimeType: "image/jpeg", data: imageBase64 } });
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

    if (response.text) return JSON.parse(response.text) as VisionAgentOutput;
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
  const systemInstruction = `Interpret IoT sensor data (Presence, Power, Temp). Return JSON.`;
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
                presence: { type: Type.OBJECT, properties: { detected: { type: Type.BOOLEAN }, confidence: { type: Type.NUMBER }, duration_in_zone: { type: Type.STRING }, movement_level: { type: Type.STRING } } },
                power_analysis: { type: Type.STRING },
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
  previousMemory?: AgentMemory
): Promise<OrchestratorOutput> => {
  const ai = getClient();
  const routineMap = new Map(currentRoutines.map(r => [r.id, r.name]));

  const routineList = JSON.stringify(currentRoutines.map(r => ({
      id: r.id, name: r.name, category: r.category, rule: r.description, last_success: r.lastSuccessTime
  })));
  const profileSummary = JSON.stringify(userProfile);
  const memorySummary = previousMemory ? JSON.stringify(previousMemory) : "No previous memory.";

  const systemInstruction = `
    You are the **MissedIt Engine**, an autonomous home agent.
    
    CAPABILITIES:
    1. **Spatio-Temporal Reasoning**: Compare Object Locations vs. Time vs. Rules.
    2. **Tool Use**: 
       - Use 'check_schedule_exception' to verify holidays for trash/school.
       - Use 'check_weather' if weather is a factor (e.g. Pets left outside, Lawn mowing).
    3. **Marathon Memory**: Use 'Previous Memory' to track issues over time.

    PROCESS:
    - Analyze inputs.
    - If a routine seems missed (e.g. kids not home), FIRST consider: "Could there be an exception?"
    - Call tools if unsure.
    - Finally, output the JSON decision.

    INPUT DATA:
    - Routines: ${routineList}
    - Profile: ${profileSummary}
    - Previous Memory: ${memorySummary}
    
    OUTPUT SCHEMA (Final Step Only):
    Return JSON with 'decision', 'urgency', 'message', 'updated_memory'.
  `;

  const inputPayload = {
    vision_analysis: visionOutput,
    sensor_analysis: sensorOutput,
    current_context: context
  };

  // --- MULTI-TURN LOOP ---
  // We use a manual history array to manage the conversation turns
  const history: any[] = [
      { role: 'user', parts: [{ text: `MissedIt Engine Analysis Request: ${JSON.stringify(inputPayload)}` }] }
  ];

  let turnCount = 0;
  const MAX_TURNS = 5; // Safety limit
  let toolUsageLog: string[] = [];

  try {
    while (turnCount < MAX_TURNS) {
        // 1. Generate Content (Model thinks or calls tool)
        const response = await ai.models.generateContent({
            model: GEMINI_MODEL_REASONING,
            contents: history,
            config: {
                systemInstruction,
                // Combine Google Tools + Our Custom Tools
                tools: [{ googleSearch: {} }, { functionDeclarations: AGENT_TOOLS }],
                // IMPORTANT: We do NOT force JSON schema yet. We let the model call tools naturally.
                // We will force JSON only if no tool call is present.
            }
        });

        const content = response.candidates?.[0]?.content;
        if (!content) throw new Error("Empty response from model");

        // 2. Check for Function Calls
        const functionCallPart = content.parts.find(p => p.functionCall);
        
        if (functionCallPart) {
            const fc = functionCallPart.functionCall;
            if(!fc) continue; // Should not happen

            console.log(`[Engine] Agent called tool: ${fc.name}`);
            toolUsageLog.push(`Called tool: ${fc.name}`);

            // EXECUTE TOOL
            let toolResult;
            if (fc.name === 'check_schedule_exception') {
                toolResult = await executeCheckSchedule(fc.args);
            } else if (fc.name === 'check_weather') {
                toolResult = await executeCheckWeather(fc.args);
            } else {
                toolResult = { error: "Unknown tool" };
            }

            // ADD TO HISTORY (Model Request + Tool Response)
            history.push(content); // The model's "I want to call X"
            history.push({
                role: 'function',
                parts: [{
                    functionResponse: {
                        name: fc.name,
                        response: { result: toolResult }
                    }
                }]
            });
            
            // Loop continues -> Model gets result -> Generates next thought
            turnCount++;
        } else {
            // 3. No Tool Call -> This is the FINAL ANSWER (or just text).
            // But wait, the model might have returned text without JSON structure because we didn't force it in the Loop config.
            // If the text looks like JSON, parse it. If it's a "thought", we might need one more step to force JSON.
            
            // Optimization: If we are here, we want to force the final structured output.
            // If the response text is NOT valid JSON, we might need a "Constraint Turn".
            
            const text = response.text || "";
            try {
                // Try parsing immediately
                let result = JSON.parse(text) as OrchestratorOutput;
                
                // Inject Tool Usage into reasoning for visibility
                if (toolUsageLog.length > 0) {
                    result.reasoning = `[Tool Use: ${toolUsageLog.join(', ')}] ${result.reasoning || ''}`;
                }
                
                // Handle Grounding
                const groundingChunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks;
                if (groundingChunks) {
                    result.grounding_urls = groundingChunks.map((c: any) => c.web?.uri).filter((uri: any) => !!uri);
                }

                // Ensure robust fallback for UI
                if (!result.message) result.message = { title: "Update", body: result.reasoning || "Analysis complete." };
                
                return result;

            } catch (jsonError) {
                // The model returned text (thoughts) but not JSON. 
                // We force one final turn with strict schema.
                console.log("[Engine] Response was text/thought. Forcing JSON schema step...");
                history.push(content);
                history.push({ role: 'user', parts: [{ text: "Based on all the above, generate the final JSON output adhering to the schema." }] });
                
                const finalJsonResp = await ai.models.generateContent({
                    model: GEMINI_MODEL_REASONING,
                    contents: history,
                    config: {
                        responseMimeType: "application/json",
                        responseSchema: {
                             type: Type.OBJECT,
                             properties: {
                                updated_memory: { type: Type.OBJECT, properties: { last_check_time: { type: Type.STRING }, tracked_objects: { type: Type.OBJECT, properties: {} }, pending_threats: { type: Type.ARRAY, items: { type: Type.OBJECT, properties: {} } } } },
                                routine_updates: { type: Type.ARRAY, items: { type: Type.OBJECT, properties: { routine_id: { type: Type.STRING }, new_status: { type: Type.STRING }, reason: { type: Type.STRING } } } },
                                decision: { type: Type.STRING, enum: ["ALERT", "WAIT", "NO_ACTION"] },
                                urgency: { type: Type.STRING, enum: ["info", "low", "medium", "high", "critical"] },
                                category: { type: Type.STRING },
                                message: { type: Type.OBJECT, properties: { title: { type: Type.STRING }, body: { type: Type.STRING } } },
                                recommended_action: { type: Type.STRING },
                                reasoning: { type: Type.STRING }
                             }
                        }
                    }
                });

                if (finalJsonResp.text) {
                    const finalRes = JSON.parse(finalJsonResp.text) as OrchestratorOutput;
                    if (toolUsageLog.length > 0) {
                        finalRes.reasoning = `[Tool Use: ${toolUsageLog.join(', ')}] ${finalRes.reasoning}`;
                    }
                    return finalRes;
                }
                break; // Break loop if fails
            }
        }
    }
    
    throw new Error("Max turns reached or parsing failed");

  } catch (error) {
    console.error("MissedIt Engine Error:", error);
    return {
      decision: "ALERT",
      urgency: "low",
      message: { title: "Engine Error", body: "Processing failed." },
      reasoning: "Exception in reasoning loop."
    };
  }
};