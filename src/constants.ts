
import { Scenario, CameraConfig, Routine, UserProfile, DemoClip, RoutineCategory } from './types';

// --- HACKATHON SETTINGS ---
export const IS_DEMO_MODE = true; // Set to TRUE for the Hackathon (Fast updates)
export const DEMO_INTERVAL_MS = 60000; // 60 Seconds (Strict Limit for Pro Model)
export const PROD_INTERVAL_MS = 60000; // 60 Seconds (Cheap)

export const GEMINI_MODEL_VISION = 'gemini-3-flash-preview'; 
// Upgraded to Gemini 3 Pro for maximum reasoning capability (Paid Key)
export const GEMINI_MODEL_REASONING = 'gemini-3-pro-preview'; 

// --- SMART INTERVALS (The "Diff" Fix) ---
// How often (in ms) should we check each category if the visual scene hasn't changed drastically?
export const CATEGORY_INTERVALS: Record<RoutineCategory, number> = {
    'security': 15 * 1000,    // Check every 15s (High Priority)
    'kids': 30 * 1000,        // Check every 30s
    'elderly': 30 * 1000,     // Check every 30s
    'pets': 1 * 60 * 1000,    // Check every 1 min
    'utilities': 5 * 60 * 1000, // Check every 5 mins
    'automation': 5 * 60 * 1000,
    'vehicles': 10 * 60 * 1000, // Check every 10 mins
    'trash': 30 * 60 * 1000,    // Check every 30 mins
    'deliveries': 15 * 60 * 1000,
    'maintenance': 60 * 60 * 1000 // Check hourly
};

export const INITIAL_CAMERAS: CameraConfig[] = [
  { id: 'CAM-01', name: 'Front Porch', location: 'front', status: 'online', thumbnailUrl: 'https://picsum.photos/seed/porch/400/300' },
  { id: 'CAM-02', name: 'Garage', location: 'garage', status: 'online', thumbnailUrl: 'https://picsum.photos/seed/garage/400/300' },
  { id: 'CAM-03', name: 'Backyard', location: 'backyard', status: 'online', thumbnailUrl: 'https://picsum.photos/seed/yard/400/300' },
  { id: 'CAM-04', name: 'Kitchen', location: 'kitchen', status: 'online', thumbnailUrl: 'https://picsum.photos/seed/hall/400/300' },
];

// --- HACKATHON DEMO VIDEOS ---
export const DEMO_CLIPS: DemoClip[] = [
    // --- TRASH USE CASE (5 Videos) ---
    {
        id: 'trash_missed',
        category: 'Trash',
        title: 'Missed: Trash Day',
        description: 'Friday 8 AM. Bins absent. Alert expected.',
        filename: 'trash_missed.mp4',
        context: { isActive: true, dayOfWeek: 'Friday', timeOfDay: '08:00' }
    },
    {
        id: 'trash_success_1',
        category: 'Trash',
        title: 'Success: Week 1',
        description: 'Thursday Night. Bins present.',
        filename: 'trash_success_1.mp4',
        context: { isActive: true, dayOfWeek: 'Thursday', timeOfDay: '20:00' }
    },
    {
        id: 'trash_success_2',
        category: 'Trash',
        title: 'Success: Week 2',
        description: 'Thursday Night. Bins present.',
        filename: 'trash_success_2.mp4',
        context: { isActive: true, dayOfWeek: 'Thursday', timeOfDay: '20:15' }
    },
    {
        id: 'trash_success_3',
        category: 'Trash',
        title: 'Success: Week 3',
        description: 'Thursday Night. Bins present.',
        filename: 'trash_success_3.mp4',
        context: { isActive: true, dayOfWeek: 'Thursday', timeOfDay: '19:45' }
    },
    {
        id: 'trash_success_4',
        category: 'Trash',
        title: 'Success: Week 4',
        description: 'Thursday Night. Bins present.',
        filename: 'trash_success_4.mp4',
        context: { isActive: true, dayOfWeek: 'Thursday', timeOfDay: '21:00' }
    },

    // --- MAIL USE CASE (5 Videos) ---
    {
        id: 'mail_missed',
        category: 'Mail',
        title: 'Missed: Mail Overflow',
        description: 'Mailbox full. Not checked for 3 days.',
        filename: 'mail_missed.mp4',
        context: { isActive: true, dayOfWeek: 'Wednesday', timeOfDay: '17:00' }
    },
    {
        id: 'mail_success_1',
        category: 'Mail',
        title: 'Success: Week 1',
        description: 'Mail retrieval detected.',
        filename: 'mail_success_1.mp4',
        context: { isActive: true, dayOfWeek: 'Monday', timeOfDay: '14:30' }
    },
    {
        id: 'mail_success_2',
        category: 'Mail',
        title: 'Success: Week 2',
        description: 'Mail retrieval detected.',
        filename: 'mail_success_2.mp4',
        context: { isActive: true, dayOfWeek: 'Tuesday', timeOfDay: '15:00' }
    },
    {
        id: 'mail_success_3',
        category: 'Mail',
        title: 'Success: Week 3',
        description: 'Mail retrieval detected.',
        filename: 'mail_success_3.mp4',
        context: { isActive: true, dayOfWeek: 'Wednesday', timeOfDay: '13:45' }
    },
    {
        id: 'mail_success_4',
        category: 'Mail',
        title: 'Success: Week 4',
        description: 'Mail retrieval detected.',
        filename: 'mail_success_4.mp4',
        context: { isActive: true, dayOfWeek: 'Thursday', timeOfDay: '16:15' }
    },

    // --- GARAGE / CAR USE CASE (5 Videos) ---
    {
        id: 'garage_night_open',
        category: 'Garage',
        title: 'Open at Night (Alert)',
        description: '11 PM. Garage door left open.',
        filename: 'garage_open_night.mp4',
        context: { isActive: true, dayOfWeek: 'Monday', timeOfDay: '23:00' }
    },
    {
        id: 'garage_routine_tue',
        category: 'Garage',
        title: 'Routine: Tuesday',
        description: 'Car leaves, door closes.',
        filename: 'garage_routine_tue.mp4',
        context: { isActive: true, dayOfWeek: 'Tuesday', timeOfDay: '08:00' }
    },
    {
        id: 'garage_routine_wed',
        category: 'Garage',
        title: 'Routine: Wednesday',
        description: 'Car arrives, door closes.',
        filename: 'garage_routine_wed.mp4',
        context: { isActive: true, dayOfWeek: 'Wednesday', timeOfDay: '18:30' }
    },
    {
        id: 'car_stagnant',
        category: 'Garage',
        title: 'Stagnant Car (Fri)',
        description: 'Car has not moved in 4 days.',
        filename: 'car_stagnant.mp4',
        context: { isActive: true, dayOfWeek: 'Friday', timeOfDay: '12:00' }
    },
    {
        id: 'garage_routine_sat',
        category: 'Garage',
        title: 'Routine: Saturday',
        description: 'Garage active during day.',
        filename: 'garage_routine_sat.mp4',
        context: { isActive: true, dayOfWeek: 'Saturday', timeOfDay: '14:00' }
    },
    // NEW: User Provided Test Case
    {
        id: 'user_garage_test',
        category: 'Garage',
        title: 'User: Door Not Closed',
        description: 'Custom test: Garage door left open at night.',
        filename: 'garage_door_not_closed.mp4',
        context: { isActive: true, dayOfWeek: 'Sunday', timeOfDay: '22:30' }
    },

    // --- FUTURE / OTHER ---
    {
        id: 'kids_arrival',
        category: 'Kids',
        title: 'Kids Arrival (Future)',
        description: 'Kids getting off school bus.',
        filename: 'kids_arrival.mp4',
        context: { isActive: true, dayOfWeek: 'Monday', timeOfDay: '15:30' }
    },
    {
        id: 'lawn_mow',
        category: 'Other',
        title: 'Lawn Mowing',
        description: 'Lawn maintenance detection.',
        filename: 'lawn_mow.mp4',
        context: { isActive: true, dayOfWeek: 'Saturday', timeOfDay: '10:00' }
    }
];

export const DEFAULT_PROFILE: UserProfile = {
  location: {
    city: "San Francisco",
    state: "CA"
  },
  household: {
    hasKids: false,
    hasPets: false,
    hasElderly: false,
    hasPool: false,
    hasLawn: true,
    hasVehicles: true,
    hasSmartThermostat: false,
    receiveDeliveries: true,
    hasSmartPlugs: true,
    hasRobotVacuum: true,
  },
  notifications: {
    phoneNumber: "555-0123",
    enablePush: true,
    enableSMS: true,
    enableCalls: true,
    minUrgencyForSMS: "medium",
    minUrgencyForCall: "high"
  },
  schedules: {
    trashDay: "Friday",
    trashPickupTime: "Morning",
    schoolEnd: "15:30",
    quietHoursStart: "22:00",
    workDays: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"]
  },
  zones: ["Front Porch", "Garage", "Backyard", "Kitchen"]
};

// --- ROUTINE GENERATION LOGIC ---

type RoutineTemplate = Omit<Routine, 'lastUpdated' | 'status'> & {
  requiredCondition?: (profile: UserProfile) => boolean;
  dynamicDescription?: (profile: UserProfile) => string;
};

const TEMPLATES: RoutineTemplate[] = [
  // 🗑️ Trash & Recycling
  {
    id: 'rt_trash_bin',
    name: 'Trash Bin to Curb',
    category: 'trash',
    description: 'Bins must be at curb the night before pickup.',
    dynamicDescription: (p) => {
        const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
        const currentIdx = days.indexOf(p.schedules.trashDay);
        const prevIdx = (currentIdx - 1 + 7) % 7;
        const prevDay = days[prevIdx];
        return `CRITICAL DEADLINE: Bins must be visible at curb by 8:00 PM on ${prevDay} (Day before ${p.schedules.trashDay}).`;
    },
    requiredCondition: () => true 
  },
  {
    id: 'rt_trash_return',
    name: 'Return Bins',
    category: 'trash',
    description: 'Bins returned after pickup.',
    dynamicDescription: (p) => `Bins returned by 6 PM on ${p.schedules.trashDay}.`,
    requiredCondition: () => true
  },
  {
    id: 'rt_recycling_overflow',
    name: 'Recycling Sort/Overflow',
    category: 'trash',
    description: 'Check for overflowing bins or large cardboard boxes left outside bins.',
    requiredCondition: () => true
  },

  // 🚪 Security
  {
    id: 'rt_garage_night',
    name: 'Garage Secure',
    category: 'security',
    description: 'Garage closed at night.',
    dynamicDescription: (p) => `Garage closed after ${p.schedules.quietHoursStart}.`,
    requiredCondition: (p) => p.household.hasVehicles
  },
  {
    id: 'rt_doors_night',
    name: 'Perimeter Lock',
    category: 'security',
    description: 'All doors locked at night.',
    dynamicDescription: (p) => `Doors secured after ${p.schedules.quietHoursStart}.`,
    requiredCondition: () => true
  },

  // 📦 Deliveries & Mail
  {
    id: 'rt_package_retrieval',
    name: 'Package Retrieval',
    category: 'deliveries',
    description: 'Packages should not remain on porch for > 4 hours.',
    requiredCondition: (p) => p.household.receiveDeliveries
  },
  {
    id: 'rt_mailbox',
    name: 'Daily Mail Check',
    category: 'deliveries',
    description: 'Mailbox checked daily.',
    requiredCondition: () => true
  },

  // 🌳 Yard & Exterior
  {
    id: 'rt_lawn_mow',
    name: 'Lawn Maintenance',
    category: 'maintenance',
    description: 'Lawn mowed every 14 days (unless Winter).',
    requiredCondition: (p) => p.household.hasLawn
  },
  {
    id: 'rt_yard_debris',
    name: 'Debris/Snow Clearing',
    category: 'maintenance',
    description: 'Walkways clear of leaves, snow, or hazards.',
    requiredCondition: (p) => p.household.hasLawn
  },
  {
    id: 'rt_outdoor_lights',
    name: 'Porch Lights',
    category: 'maintenance',
    description: 'Outdoor lights must be ON after dusk.',
    requiredCondition: () => true
  },
  {
    id: 'rt_pool_cover',
    name: 'Pool Safety',
    category: 'maintenance',
    description: 'Pool covered when not in use during off-season.',
    requiredCondition: (p) => p.household.hasPool
  },

  // 🐶 Pets
  {
    id: 'rt_dog_waste',
    name: 'Yard Cleanup',
    category: 'pets',
    description: 'Waste cleared before trash day.',
    dynamicDescription: (p) => `Waste cleared before ${p.schedules.trashDay}.`,
    requiredCondition: (p) => p.household.hasPets
  },
  {
    id: 'rt_pet_weather',
    name: 'Pet Weather Safety',
    category: 'pets',
    description: 'Pets not left outside > 30 mins in extreme heat/cold.',
    requiredCondition: (p) => p.household.hasPets
  },
  {
    id: 'rt_muddy_paws',
    name: 'Muddy Paw Prevention',
    category: 'pets',
    description: 'Alert if muddy/wet pet attempts to enter house.',
    requiredCondition: (p) => p.household.hasPets
  },

  // 👶 Kids
  {
    id: 'rt_kids_school',
    name: 'Kids School Return',
    category: 'kids',
    description: 'Kids expected home after school.',
    dynamicDescription: (p) => {
        const district = p.household.schoolDistrict || "Local District";
        return `Verify ${district} calendar. If school day: Home between ${p.schedules.schoolEnd} and +1 hour.`;
    },
    requiredCondition: (p) => p.household.hasKids
  },
  {
    id: 'rt_kids_toys',
    name: 'Toys in Driveway',
    category: 'kids',
    description: 'No toys left in driveway after sunset.',
    requiredCondition: (p) => p.household.hasKids
  },

  // 👵 Elderly
  {
    id: 'rt_elderly_kitchen',
    name: 'Meal Activity',
    category: 'elderly',
    description: 'Kitchen activity by 10 AM.',
    requiredCondition: (p) => p.household.hasElderly
  },
  {
    id: 'rt_elderly_bathroom',
    name: 'Bathroom Safety',
    category: 'elderly',
    description: 'Alert if bathroom occupancy > 45 mins.',
    requiredCondition: (p) => p.household.hasElderly
  },
  {
    id: 'rt_elderly_wandering',
    name: 'Wandering Risk',
    category: 'elderly',
    description: 'Alert if departure detected during quiet hours.',
    requiredCondition: (p) => p.household.hasElderly
  },
  
  // 🚗 Vehicles
  {
    id: 'rt_vehicle_garage',
    name: 'Car Garaged',
    category: 'vehicles',
    description: 'Car parked in garage overnight.',
    dynamicDescription: (p) => `Car in garage by ${p.schedules.quietHoursStart}.`,
    requiredCondition: (p) => p.household.hasVehicles
  },
  {
    id: 'rt_car_stationary',
    name: 'Car Movement',
    category: 'vehicles',
    description: 'Alert if car not moved for > 3 days (Vacation risk).',
    requiredCondition: (p) => p.household.hasVehicles
  },

  // 🔥 Utilities (Smart Home)
  {
    id: 'rt_hvac_temp',
    name: 'HVAC Health',
    category: 'utilities',
    description: 'Indoor temperature should remain within safe limits.',
    requiredCondition: (p) => p.household.hasSmartThermostat
  },
  {
    id: 'rt_appliance_safety',
    name: 'Hazard Appliance Safety',
    category: 'utilities',
    description: 'Heaters/Irons should not be left on > 4 hours.',
    requiredCondition: (p) => p.household.hasSmartPlugs
  },
  {
    id: 'rt_appliance_inactivity',
    name: 'Appliance Usage',
    category: 'utilities',
    description: 'Alert if Dishwasher/Washer not used in 7 days.',
    requiredCondition: (p) => p.household.hasSmartPlugs
  },

  // 🤖 Automation
  {
    id: 'rt_robo_vac_schedule',
    name: 'Vacuum Schedule',
    category: 'automation',
    description: 'Robot vacuum should run every 3 days.',
    requiredCondition: (p) => p.household.hasRobotVacuum
  },
  {
    id: 'rt_robo_vac_stuck',
    name: 'Vacuum Rescue',
    category: 'automation',
    description: 'Alert if vacuum is visible in one spot for > 60 mins.',
    requiredCondition: (p) => p.household.hasRobotVacuum
  }
];

export const generateRoutines = (profile: UserProfile): Routine[] => {
  return TEMPLATES.filter((t) => 
    t.requiredCondition ? t.requiredCondition(profile) : true
  ).map((t) => ({
    id: t.id,
    name: t.name,
    category: t.category,
    description: t.dynamicDescription ? t.dynamicDescription(profile) : t.description,
    status: 'healthy',
    lastUpdated: new Date().toLocaleTimeString(),
  }));
};

export const MOCK_SCENARIOS: Scenario[] = [
  {
    id: 'muddy_dog_intercept',
    name: 'Muddy Dog (Multi-Device)',
    description: 'Simulates backyard camera seeing mud + back door sensor opening.',
    icon: 'Dog',
    affected_routines: ['rt_muddy_paws'],
    mockData: {
      vision: {
        description: "Backyard Camera View: A large Golden Retriever is running towards the house. The dog is covered in dark mud, especially on paws and belly. The dog is wet.",
      },
      sensor: {
        device_id: 'SENS-DOOR-BACK-01',
        sensor_type: 'door_window',
        timestamp: '14:05:00',
        event_type: 'state_change',
        data: { 
            status: 'open',
            zone: 'back_patio',
            description: "Back Patio Door Sensor changed to OPEN state."
        }
      },
      context: {
        time_of_day: "14:05",
        day_of_week: "Saturday"
      }
    }
  },
  {
    id: 'kids_missed_arrival_early',
    name: 'Kids Late (15m - Stage 1)',
    description: '15 mins late. Should trigger calm High alert.',
    icon: 'UserX',
    affected_routines: ['rt_kids_school'],
    mockData: {
      vision: {
        description: "Front porch view. Street empty. Bus passed 15 minutes ago. No children seen.",
      },
      context: {
        time_of_day: "15:45", // School ends 15:30
        day_of_week: "Tuesday",
        time_since_expected: "15 minutes"
      }
    }
  },
  {
    id: 'kids_missed_arrival_late',
    name: 'Kids Late (45m - Critical)',
    description: '45 mins late. Unacknowledged. Should trigger Critical Call.',
    icon: 'Siren',
    affected_routines: ['rt_kids_school'],
    mockData: {
      vision: {
        description: "Front porch view. Street empty. 45 minutes since bus passed. No activity.",
      },
      context: {
        time_of_day: "16:15",
        day_of_week: "Tuesday",
        time_since_expected: "45 minutes",
        escalated: true
      }
    }
  },
  {
    id: 'heater_hazard',
    name: 'Space Heater Left On',
    description: 'Smart Plug data shows heater running for 6 hours.',
    icon: 'Flame',
    affected_routines: ['rt_appliance_safety'],
    mockData: {
      sensor: {
        device_id: 'PLUG-HEATER-01',
        sensor_type: 'smart_plug',
        timestamp: '14:30',
        event_type: 'power_update',
        data: { 
            power_watts: 1500, 
            appliance_type: 'space_heater', 
            duration_seconds: 21600, // 6 hours
            status: 'on' 
        }
      },
      context: {
        time_of_day: "14:30"
      }
    }
  },
  {
    id: 'vacuum_stuck',
    name: 'Vacuum Stuck',
    description: 'Vision sees vacuum in hallway. Log shows error.',
    icon: 'Bot',
    affected_routines: ['rt_robo_vac_stuck'],
    mockData: {
      vision: {
        description: "Camera view of hallway. The robot vacuum is stopped near a rug corner. It is not on its dock. There are no people around.",
      },
      sensor: {
        device_id: 'VAC-01',
        sensor_type: 'robot_vacuum',
        timestamp: '11:00',
        event_type: 'status_update',
        data: { 
            status: 'error', 
            battery_level: 15, 
            zone: 'hallway' 
        }
      },
      context: {
        time_of_day: "11:00"
      }
    }
  },
  {
    id: 'package_theft_risk',
    name: 'Package Left Too Long',
    description: 'A package has been on the porch for 6 hours. Theft risk.',
    icon: 'Package',
    affected_routines: ['rt_package_retrieval'],
    mockData: {
      vision: {
        description: "Front porch view. A large cardboard box with an Amazon logo is sitting near the door. The sun is setting. Timestamp shows package was delivered at 11:00 AM, current time is 5:30 PM.",
      },
      context: {
        time_of_day: "17:30",
        day_of_week: "Wednesday"
      }
    }
  },
  {
    id: 'pet_cold_weather',
    name: 'Pet in Extreme Cold',
    description: 'Dog left outside in freezing temperatures.',
    icon: 'ThermometerSnowflake',
    affected_routines: ['rt_pet_weather'],
    mockData: {
      vision: {
        description: "Backyard view. A Golden Retriever is scratching at the back door. There is snow on the ground. The dog looks curled up.",
      },
      context: {
        time_of_day: "07:00",
        weather_temp_c: -2, // Below freezing
        weather_condition: "Snowing"
      }
    }
  },
  {
    id: 'elderly_bathroom_fall',
    name: 'Elderly Bathroom Alert',
    description: 'Bathroom sensor active for 60 mins. Possible fall.',
    icon: 'AlertCircle',
    affected_routines: ['rt_elderly_bathroom'],
    mockData: {
      sensor: {
        device_id: 'SENS-BATH-01',
        sensor_type: 'occupancy',
        timestamp: '14:00',
        event_type: 'duration_alert',
        data: { presence_detected: true, duration_minutes: 62, zone: 'bathroom' }
      },
      context: {
        time_of_day: "14:00"
      }
    }
  },
  {
    id: 'elderly_wandering_night',
    name: 'Elderly Wandering (Night)',
    description: 'Front door camera sees elderly person leaving at 3 AM.',
    icon: 'UserMinus',
    affected_routines: ['rt_elderly_wandering'],
    mockData: {
      vision: {
        description: "Front Door Camera: Night vision active. An elderly man in pajamas is walking away from the house down the driveway. He appears confused. Time is 03:15 AM.",
      },
      context: {
        time_of_day: "03:15",
        day_of_week: "Wednesday"
      }
    }
  },
  {
    id: 'trash_bin_missed',
    name: 'Trash Bin Not Out',
    description: 'Night before trash day. Curb is empty.',
    icon: 'Trash2',
    affected_routines: ['rt_trash_bin'],
    mockData: {
      vision: {
        description: "Night time view of the driveway and curb. The curb area is empty. There are no trash bins visible at the street. The garage door is closed.",
      },
      context: {
        time_of_day: "21:00",
        day_of_week: "Thursday", // Assuming trash day is Friday
      }
    }
  },
  {
    id: 'lights_off_dusk',
    name: 'Lights Off at Dusk',
    description: 'It is dark out but porch lights are off.',
    icon: 'LightbulbOff',
    affected_routines: ['rt_outdoor_lights'],
    mockData: {
      vision: {
        description: "Front of house. It is night time. The image is very dark. The porch lights are OFF. The path is not illuminated.",
      },
      context: {
        time_of_day: "20:30",
        sunset_time: "19:45"
      }
    }
  }
];
