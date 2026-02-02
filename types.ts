
export interface SensorEvent {
  device_id: string;
  sensor_type: string;
  timestamp: string;
  event_type: string;
  data: {
    presence_detected?: boolean;
    distance_cm?: number;
    movement_energy?: number;
    zone?: string;
    temperature_c?: number;
    humidity?: number;
    // New Smart Plug / Appliance Data
    power_watts?: number;
    appliance_type?: string; // e.g., 'heater', 'dishwasher', 'vacuum'
    duration_seconds?: number; // How long has it been in this state?
    battery_level?: number;
    status?: string; // e.g., 'docked', 'cleaning', 'stuck', 'error', 'open', 'closed', 'unlocked'
    // Pet Flap Specifics
    flap_state?: 'locked' | 'unlocked' | 'swinging_in' | 'swinging_out';
    pet_id?: string;
    [key: string]: any;
  };
}

export interface VisionObservation {
  object: string;
  present: boolean;
  location: string;
  posture?: string;
  movement?: string;
  confidence: number;
  details?: string; // e.g. "Overflowing", "Covered in snow", "Muddy", "Wet"
}

export interface VisionAgentOutput {
  source: string;
  timestamp: string;
  observations: VisionObservation[];
  alerts?: { type: string; description: string; confidence: number }[];
}

export interface SensorAgentOutput {
  device_id: string;
  zone: string;
  presence: {
    detected: boolean;
    confidence: number;
    duration_in_zone?: string;
    movement_level?: string;
  };
  power_analysis?: string; // New for Smart Plugs
  interpretation: string;
  concern_level: 'low' | 'medium' | 'high';
}

export interface AlertMessage {
  title: string;
  body: string;
}

// --- USER PROFILE & CONFIGURATION ---

export interface NotificationConfig {
  phoneNumber: string;
  enablePush: boolean;
  enableSMS: boolean;
  enableCalls: boolean;
  minUrgencyForSMS: 'low' | 'medium' | 'high' | 'critical';
  minUrgencyForCall: 'high' | 'critical';
}

export interface UserProfile {
  location: {
    city: string;
    state: string;
    zipCode?: string;
  };
  household: {
    hasKids: boolean;
    schoolDistrict?: string; 
    hasPets: boolean;
    hasElderly: boolean;
    hasPool: boolean;
    hasLawn: boolean;
    hasVehicles: boolean;
    hasSmartThermostat: boolean; 
    receiveDeliveries: boolean; 
    hasSmartPlugs: boolean; 
    hasRobotVacuum: boolean; 
  };
  notifications: NotificationConfig; // New Field
  schedules: {
    trashDay: string; 
    trashPickupTime: string; 
    schoolEnd: string; 
    quietHoursStart: string; 
    workDays: string[]; 
  };
  zones: string[]; 
}

// --- ROUTINE INTELLIGENCE TYPES ---

export type RoutineStatus = 'healthy' | 'at-risk' | 'missed' | 'inactive';
export type RoutineCategory = 'security' | 'trash' | 'kids' | 'elderly' | 'pets' | 'maintenance' | 'vehicles' | 'utilities' | 'deliveries' | 'automation';

export interface Routine {
  id: string;
  name: string;
  category: RoutineCategory;
  description: string;
  status: RoutineStatus;
  lastUpdated: string;
  lastSuccessTime?: string; // For pattern matching
  reason?: string; // Why is it in this status?
  conditions?: string; // Human readable condition derived from profile
}

export interface RoutineUpdate {
  routine_id: string;
  new_status: RoutineStatus;
  reason: string;
}

// --- MARATHON AGENT MEMORY ---
export interface AgentMemory {
  last_check_time: string;
  tracked_objects: Record<string, { // e.g., "package_123"
      first_seen: string;
      last_seen: string;
      location: string;
      status: string; // "stationary", "moved", "gone"
  }>;
  pending_threats: Array<{
      id: string;
      description: string;
      detected_at: string;
      escalation_count: number;
  }>;
}

// NEW: Smart Execution State for Diffing & Intervals
export interface ExecutionState {
  last_run_by_category: Record<RoutineCategory, number>; // timestamp
  last_visual_hash: string; // Simplified string of what was last seen
  cache_name?: string; // Google GenAI Cached Content Resource Name
  cache_expires_at?: number;
}

export interface OrchestratorOutput {
  // Routine Intelligence Updates
  routine_updates?: RoutineUpdate[];
  
  // Traditional Alerting (for high/critical urgency)
  decision: 'ALERT' | 'WAIT' | 'NO_ACTION' | 'SKIPPED_NO_CHANGE';
  urgency: 'info' | 'low' | 'medium' | 'high' | 'critical';
  category?: string;
  message?: AlertMessage;
  recommended_action?: string;
  data_sources?: string[];
  reasoning?: string;
  grounding_urls?: string[]; // URLs from Google Search if used
  
  // Memory Update (The Agent passes this back to the System)
  updated_memory?: AgentMemory;
  
  // State Update (The Engine passes this back to update intervals)
  updated_execution_state?: ExecutionState;
}

export interface SystemLog {
  id: string;
  timestamp: string;
  type: 'vision' | 'sensor' | 'orchestrator' | 'system' | 'notification' | 'cache';
  message: string;
  details?: any;
}

export interface CameraConfig {
  id: string;
  name: string;
  location: string;
  status: 'online' | 'offline' | 'recording';
  lastEvent?: string;
  thumbnailUrl: string;
}

export interface Scenario {
  id: string;
  name: string;
  description: string;
  icon: string;
  affected_routines?: string[]; // IDs of routines this scenario impacts
  mockData: {
    vision?: {
      description: string; // Used to prompt Gemini if no image
      imageUrl?: string;
    };
    sensor?: SensorEvent;
    context?: any;
  };
}

export interface SimulationContext {
    isActive: boolean;
    dayOfWeek: string;
    timeOfDay: string; // "HH:MM" 24h format
    simulatedDuration?: string; // e.g. "30 minutes", "2 hours" - HINT for the engine
}

export interface DemoClip {
    id: string;
    category: 'Trash' | 'Mail' | 'Garage' | 'Kids' | 'Pets' | 'Other'; // NEW
    title: string;
    description: string;
    filename: string; // e.g., 'trash.mp4' (Must be in public/videos/)
    context: SimulationContext;
}
