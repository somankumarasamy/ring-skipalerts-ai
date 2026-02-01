import { FunctionDeclaration, Type } from "@google/genai";

// --- TOOL DEFINITIONS (Sent to Model) ---

export const CHECK_SCHEDULE_TOOL: FunctionDeclaration = {
  name: "check_schedule_exception",
  description: "Checks the official municipal or school district calendar for holidays, delays, or schedule exceptions.",
  parameters: {
    type: Type.OBJECT,
    properties: {
      date: { type: Type.STRING, description: "The date to check (YYYY-MM-DD or Day Name)" },
      category: { 
          type: Type.STRING, 
          description: "The schedule category to check",
          enum: ["school", "trash", "mail"] 
      },
      zip_code: { type: Type.STRING, description: "Optional zip code for locality" }
    },
    required: ["date", "category"]
  }
};

export const CHECK_WEATHER_TOOL: FunctionDeclaration = {
  name: "check_weather",
  description: "Get current weather conditions, temperature, and severe weather warnings for a location.",
  parameters: {
    type: Type.OBJECT,
    properties: {
      location: { type: Type.STRING, description: "City or Zip Code" },
      date: { type: Type.STRING, description: "Date to check weather for (default: today)" }
    },
    required: ["location"]
  }
};

// --- TOOL EXECUTION LOGIC (Run Locally) ---

export const executeCheckSchedule = async (args: any): Promise<any> => {
    console.log(`[Tool Execution] check_schedule_exception called with:`, args);
    
    // SIMULATED DATABASE LOOKUP
    const { category, date } = args;
    
    await new Promise(resolve => setTimeout(resolve, 800)); // Sim Network

    const dateStr = String(date).toLowerCase();
    
    if (category === 'school') {
        if (dateStr.includes('saturday') || dateStr.includes('sunday')) {
            return { status: "CLOSED", reason: "Weekend", school_in_session: false };
        }
        if (dateStr.includes('holiday')) {
            return { status: "CLOSED", reason: "Public Holiday", school_in_session: false };
        }
        return { status: "OPEN", reason: "Regular Schedule", school_in_session: true, dismissal_time: "15:30" };
    }

    if (category === 'trash') {
        if (dateStr.includes('holiday')) {
             return { status: "DELAYED", reason: "Holiday - Pickup delayed by 1 day", next_pickup: "Saturday" };
        }
        return { status: "ON_TIME", reason: "Regular Schedule" };
    }

    return { status: "UNKNOWN_CATEGORY", message: "No data available" };
};

export const executeCheckWeather = async (args: any): Promise<any> => {
    console.log(`[Tool Execution] check_weather called with:`, args);
    const { date } = args;
    
    await new Promise(resolve => setTimeout(resolve, 800)); // Sim Network

    // Mock Logic based on Date/Context hints
    // If the date string implies winter or a specific scenario, return that.
    
    const dateStr = String(date || '').toLowerCase();

    // Specific logic for the "Pet Cold Weather" mock scenario
    if (dateStr.includes('jan') || dateStr.includes('winter') || dateStr.includes('cold')) {
        return {
            condition: "Snowing",
            temp_c: -4,
            temp_f: 25,
            wind_speed: "15km/h",
            alerts: ["Freeze Warning"]
        };
    }
    
    // Default sunny weather
    return {
        condition: "Clear",
        temp_c: 22,
        temp_f: 72,
        wind_speed: "5km/h",
        alerts: []
    };
};

// Export list of tools for the agent
export const AGENT_TOOLS = [CHECK_SCHEDULE_TOOL, CHECK_WEATHER_TOOL];