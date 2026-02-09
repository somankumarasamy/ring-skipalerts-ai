
import { CameraConfig, Routine, UserProfile, RoutineCategory } from './types';

// --- GCS MEDIA BASE URL ---
export const GCS_BASE_URL = 'https://storage.googleapis.com/skipalerts-media';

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
  { id: 'CAM-01', name: 'Live / Test Feed', location: 'front', status: 'online', thumbnailUrl: `${GCS_BASE_URL}/images/camera1.jpeg` },
  { id: 'CAM-02', name: 'Camera 2', location: 'garage', status: 'online', thumbnailUrl: `${GCS_BASE_URL}/images/garage.png` },
  { id: 'CAM-03', name: 'Backyard', location: 'backyard', status: 'online', thumbnailUrl: `${GCS_BASE_URL}/images/backyard.png` },
  { id: 'CAM-04', name: 'Camera 4', location: 'kitchen', status: 'offline', thumbnailUrl: `${GCS_BASE_URL}/images/camera_no_feed.jpg` },
];

export const DEFAULT_PROFILE: UserProfile = {
  location: {
    city: "Frisco",
    state: "TX"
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
  // {
  //   id: 'rt_trash_return',
  //   name: 'Return Bins',
  //   category: 'trash',
  //   description: 'Bins returned after pickup.',
  //   dynamicDescription: (p) => `Bins returned by 6 PM on ${p.schedules.trashDay}.`,
  //   requiredCondition: () => true
  // },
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

  // 📮 Mail
  {
    id: 'rt_mailbox',
    name: 'Weekly Mailbox Check',
    category: 'deliveries',
    description: 'Gentle reminder if mailbox route has no check activity for 7 days.',
    dynamicDescription: () => 'If no visible mailbox-check activity near the mailbox route for 7 days, send a low-urgency reminder.',
    requiredCondition: () => true
  },

  // 🌳 Yard & Exterior
  {
    id: 'rt_lawn_mow',
    name: 'Lawn Maintenance',
    category: 'maintenance',
    description: 'Lawn mowed every 14 days.',
    requiredCondition: (p) => p.household.hasLawn
  },
    {
    id: 'rt_lawn_overgrown',
    name: 'Lawn Overgrown',
    category: 'maintenance',
    description: 'Lawn overgrown, weeds.',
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

  // 🤖 Automation
  // {
  //   id: 'rt_robo_vac_stuck',
  //   name: 'Robot Vacuum Health',
  //   category: 'automation',
  //   description: 'Alert if robot vacuum reports errors or remains stuck away from its dock.',
  //   requiredCondition: (p) => p.household.hasRobotVacuum
  // },

  // 🔥 Utilities (Smart Home)
  // {
  //   id: 'rt_hvac_temp',
  //   name: 'HVAC Health',
  //   category: 'utilities',
  //   description: 'Indoor temperature should remain within safe limits.',
  //   requiredCondition: (p) => p.household.hasSmartThermostat
  // },
  // {
  //   id: 'rt_appliance_safety',
  //   name: 'Hazard Appliance Safety',
  //   category: 'utilities',
  //   description: 'Heaters/Irons should not be left on > 4 hours.',
  //   requiredCondition: (p) => p.household.hasSmartPlugs
  // },
  // {
  //   id: 'rt_appliance_inactivity',
  //   name: 'Appliance Usage',
  //   category: 'utilities',
  //   description: 'Alert if Dishwasher/Washer not used in 7 days.',
  //   requiredCondition: (p) => p.household.hasSmartPlugs
  // }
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
