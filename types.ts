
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
    power_watts?: number;
    appliance_type?: string; 
    duration_seconds?: number; 
    battery_level?: number;
    status?: string; 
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
  details?: string; 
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
  power_analysis?: string;
  interpretation: string;
  concern_level: 'low' | 'medium' | 'high';
}

export interface AlertMessage {
  title: string;
  body: string;
}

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
  notifications: NotificationConfig;
  schedules: {
    trashDay: string; 
    trashPickupTime: string; 
    schoolEnd: string; 
    quietHoursStart: string; 
    workDays: string[]; 
  };
  zones: string[]; 
}

export type RoutineStatus = 'healthy' | 'at-risk' | 'missed' | 'inactive';
export type RoutineCategory = 'security' | 'trash' | 'kids' | 'elderly' | 'pets' | 'maintenance' | 'vehicles' | 'utilities' | 'deliveries' | 'automation';

export interface Routine {
  id: string;
  name: string;
  category: RoutineCategory;
  description: string;
  status: RoutineStatus;
  lastUpdated: string;
  lastSuccessTime?: string; 
  reason?: string; 
  conditions?: string; 
}

export interface RoutineUpdate {
  routine_id: string;
  new_status: RoutineStatus;
  reason: string;
}

export interface AgentMemory {
  last_check_time: string;
  tracked_objects: Record<string, { 
      first_seen: string;
      last_seen: string;
      location: string;
      status: string; 
  }>;
  pending_threats: Array<{
      id: string;
      description: string;
      detected_at: string;
      escalation_count: number;
  }>;
}

export interface ExecutionState {
  last_run_by_category: Record<RoutineCategory, number>; 
  last_visual_hash: string; 
  cache_name?: string; 
  cache_expires_at?: number;
}

export interface OrchestratorOutput {
  routine_updates?: RoutineUpdate[];
  decision: 'ALERT' | 'WAIT' | 'NO_ACTION' | 'SKIPPED_NO_CHANGE';
  urgency: 'info' | 'low' | 'medium' | 'high' | 'critical';
  category?: string;
  message?: AlertMessage;
  recommended_action?: string;
  data_sources?: string[];
  reasoning?: string;
  grounding_urls?: string[]; 
  is_local?: boolean; // NEW: Indicates if processed on simulated edge
  
  updated_memory?: AgentMemory;
  updated_execution_state?: ExecutionState;
}

export interface SystemLog {
  id: string;
  timestamp: string;
  type: 'vision' | 'sensor' | 'orchestrator' | 'system' | 'notification' | 'cache' | 'edge';
  message: string;
  details?: any;
  is_local?: boolean; // NEW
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
  affected_routines?: string[]; 
  mockData: {
    vision?: {
      description: string; 
      imageUrl?: string;
    };
    sensor?: SensorEvent;
    context?: any;
  };
}

export interface SimulationContext {
    isActive: boolean;
    dayOfWeek: string;
    timeOfDay: string; 
    simulatedDuration?: string; 
}

export interface DemoClip {
    id: string;
    category: 'Trash' | 'Mail' | 'Garage' | 'Kids' | 'Pets' | 'Other'; 
    title: string;
    description: string;
    filename: string; 
    context: SimulationContext;
}
