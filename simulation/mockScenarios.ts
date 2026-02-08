import { Scenario } from '../types';

// Discrete, text-driven scenarios for quick reasoning demos (no video required).
export const MOCK_SCENARIOS: Scenario[] = [
  {
    id: 'muddy_dog_intercept',
    name: 'Muddy Dog (Multi-Device)',
    description: 'Simulates backyard camera seeing mud + back door sensor opening.',
    icon: 'Dog',
    affected_routines: ['rt_muddy_paws'],
    mockData: {
      vision: {
        description:
          'Backyard Camera View: A large Golden Retriever is running towards the house. The dog is covered in dark mud, especially on paws and belly. The dog is wet.'
      },
      sensor: {
        device_id: 'SENS-DOOR-BACK-01',
        sensor_type: 'door_window',
        timestamp: '14:05:00',
        event_type: 'state_change',
        data: {
          status: 'open',
          zone: 'back_patio',
          description: 'Back Patio Door Sensor changed to OPEN state.'
        }
      },
      context: {
        time_of_day: '14:05',
        day_of_week: 'Saturday'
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
        description: 'Front porch view. Street empty. Bus passed 15 minutes ago. No children seen.'
      },
      context: {
        time_of_day: '15:45', // School ends 15:30
        day_of_week: 'Tuesday',
        time_since_expected: '15 minutes',
        time_since_expected_minutes: 15,
        expected_arrival_time: '15:30',
        current_time: '15:45'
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
        description: 'Front porch view. Street empty. 45 minutes since bus passed. No activity.'
      },
      context: {
        time_of_day: '16:15',
        day_of_week: 'Tuesday',
        time_since_expected: '45 minutes',
        time_since_expected_minutes: 45,
        expected_arrival_time: '15:30',
        current_time: '16:15',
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
        time_of_day: '14:30'
      }
    }
  },
  // {
  //   id: 'vacuum_stuck',
  //   name: 'Vacuum Stuck',
  //   description: 'Vision sees vacuum in hallway. Log shows error.',
  //   icon: 'Bot',
  //   affected_routines: ['rt_robo_vac_stuck'],
  //   mockData: {
  //     vision: {
  //       description:
  //         'Camera view of hallway. The robot vacuum is stopped near a rug corner. It is not on its dock. There are no people around.'
  //     },
  //     sensor: {
  //       device_id: 'VAC-01',
  //       sensor_type: 'robot_vacuum',
  //       timestamp: '11:00',
  //       event_type: 'status_update',
  //       data: {
  //         status: 'error',
  //         battery_level: 15,
  //         zone: 'hallway'
  //       }
  //     },
  //     context: {
  //       time_of_day: '11:00'
  //     }
  //   }
  // },
  {
    id: 'package_theft_risk',
    name: 'Package Left Too Long',
    description: 'A package has been on the porch for 6 hours. Theft risk.',
    icon: 'Package',
    affected_routines: ['rt_package_retrieval'],
    mockData: {
      vision: {
        description:
          'Front porch view. A large cardboard box with an Amazon logo is sitting near the door. The sun is setting. Timestamp shows package was delivered at 11:00 AM, current time is 5:30 PM.'
      },
      context: {
        time_of_day: '17:30',
        day_of_week: 'Wednesday'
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
        description:
          'Backyard view. A Golden Retriever is scratching at the back door. There is snow on the ground. The dog looks curled up.'
      },
      context: {
        time_of_day: '07:00',
        weather_temp_c: -2, // Below freezing
        weather_condition: 'Snowing'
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
        time_of_day: '14:00'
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
        description:
          'Night time view of the driveway and curb. The curb area is empty. There are no trash bins visible at the street. The garage door is closed.'
      },
      context: {
        time_of_day: '21:00',
        day_of_week: 'Thursday' // Assuming trash day is Friday
      }
    }
  }
  // ,
  // {
  //   id: 'lights_off_dusk',
  //   name: 'Lights Off at Dusk',
  //   description: 'It is dark out but porch lights are off.',
  //   icon: 'LightbulbOff',
  //   affected_routines: ['rt_outdoor_lights'],
  //   mockData: {
  //     vision: {
  //       description:
  //         'Front of house. It is night time. The image is very dark. The porch lights are OFF. The path is not illuminated.'
  //     },
  //     context: {
  //       time_of_day: '20:30',
  //       sunset_time: '19:45'
  //     }
  //   }
  // }
];
