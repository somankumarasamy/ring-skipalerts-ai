import React, { useState } from 'react';
import { UserProfile, CameraConfig } from '../types';
import { DEFAULT_PROFILE } from '../constants';
import { 
  ShieldCheck, ArrowRight, User, Home, Clock, Check, 
  Baby, Dog, Car, Trees, LifeBuoy, MapPin, GraduationCap, Package, Thermometer, Bot, Zap, Bell, Smartphone, Phone
} from 'lucide-react';

interface OnboardingWizardProps {
  onComplete: (profile: UserProfile) => void;
}

const OnboardingWizard: React.FC<OnboardingWizardProps> = ({ onComplete }) => {
  const [step, setStep] = useState(1);
  const [profile, setProfile] = useState<UserProfile>(DEFAULT_PROFILE);

  const updateHousehold = (key: keyof UserProfile['household']) => {
    setProfile(prev => ({
      ...prev,
      household: { ...prev.household, [key]: !prev.household[key] }
    }));
  };

  const updateHouseholdField = (key: keyof UserProfile['household'], value: any) => {
    setProfile(prev => ({
      ...prev,
      household: { ...prev.household, [key]: value }
    }));
  };
  
  const updateLocation = (key: keyof UserProfile['location'], value: any) => {
    setProfile(prev => ({
      ...prev,
      location: { ...prev.location, [key]: value }
    }));
  };

  const updateSchedule = (key: keyof UserProfile['schedules'], value: any) => {
    setProfile(prev => ({
      ...prev,
      schedules: { ...prev.schedules, [key]: value }
    }));
  };

  const updateNotification = (key: keyof UserProfile['notifications'], value: any) => {
    setProfile(prev => ({
      ...prev,
      notifications: { ...prev.notifications, [key]: value }
    }));
  };

  const nextStep = () => setStep(s => s + 1);
  const finish = () => onComplete(profile);

  return (
    <div className="fixed inset-0 bg-slate-950 z-50 flex items-center justify-center p-4">
      <div className="max-w-2xl w-full bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        
        {/* Header */}
        <div className="p-8 bg-slate-800/50 border-b border-slate-700 text-center">
            <div className="w-12 h-12 bg-blue-600 rounded-xl flex items-center justify-center mx-auto mb-4 shadow-lg shadow-blue-500/20">
                <ShieldCheck className="text-white" size={28} />
            </div>
            <h1 className="text-2xl font-bold text-white mb-2">Welcome to SkipAlerts AI</h1>
            <p className="text-slate-400">Let's configure the MissedIt Engine to match your household's unique rhythm.</p>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-8">
            
            {/* STEP 1: HOUSEHOLD */}
            {step === 1 && (
                <div className="space-y-6 animate-in slide-in-from-right duration-300">
                    <h2 className="text-xl font-semibold text-white flex items-center gap-2">
                        <User className="text-blue-400" /> Who lives here?
                    </h2>
                    <div className="grid grid-cols-2 gap-4">
                        <ToggleCard 
                            active={profile.household.hasKids} 
                            onClick={() => updateHousehold('hasKids')}
                            icon={<Baby />} label="Children" desc="School arrival tracking" 
                        />
                        <ToggleCard 
                            active={profile.household.hasPets} 
                            onClick={() => updateHousehold('hasPets')}
                            icon={<Dog />} label="Pets" desc="Yard safety & waste" 
                        />
                        <ToggleCard 
                            active={profile.household.hasElderly} 
                            onClick={() => updateHousehold('hasElderly')}
                            icon={<User />} label="Elderly" desc="Activity monitoring" 
                        />
                        <ToggleCard 
                            active={profile.household.hasVehicles} 
                            onClick={() => updateHousehold('hasVehicles')}
                            icon={<Car />} label="Vehicles" desc="Garage security" 
                        />
                    </div>

                    <div className="pt-4 border-t border-slate-800">
                        <h3 className="text-sm font-semibold text-slate-400 mb-3 flex items-center gap-2">
                            <MapPin size={16} /> Location Details
                        </h3>
                        <div className="grid grid-cols-2 gap-4">
                            <input 
                                placeholder="City"
                                className="bg-slate-800 border border-slate-700 rounded-lg p-2.5 text-white outline-none focus:border-blue-500"
                                value={profile.location.city}
                                onChange={(e) => updateLocation('city', e.target.value)}
                            />
                            <input 
                                placeholder="State"
                                className="bg-slate-800 border border-slate-700 rounded-lg p-2.5 text-white outline-none focus:border-blue-500"
                                value={profile.location.state}
                                onChange={(e) => updateLocation('state', e.target.value)}
                            />
                        </div>
                        <p className="text-xs text-slate-500 mt-2">Required for school calendar and weather checking.</p>
                    </div>
                </div>
            )}

            {/* STEP 2: EXTERIOR & UTILITIES */}
            {step === 2 && (
                <div className="space-y-6 animate-in slide-in-from-right duration-300">
                    <h2 className="text-xl font-semibold text-white flex items-center gap-2">
                        <Home className="text-blue-400" /> Smart Home & Exterior
                    </h2>
                    <div className="grid grid-cols-2 gap-4">
                        <ToggleCard 
                            active={profile.household.hasLawn} 
                            onClick={() => updateHousehold('hasLawn')}
                            icon={<Trees />} label="Lawn / Garden" desc="Mowing & maintenance" 
                        />
                        <ToggleCard 
                            active={profile.household.hasPool} 
                            onClick={() => updateHousehold('hasPool')}
                            icon={<LifeBuoy />} label="Pool / Spa" desc="Safety covers" 
                        />
                         <ToggleCard 
                            active={profile.household.hasSmartThermostat} 
                            onClick={() => updateHousehold('hasSmartThermostat')}
                            icon={<Thermometer />} label="Smart Thermostat" desc="HVAC Monitoring" 
                        />
                         <ToggleCard 
                            active={profile.household.receiveDeliveries} 
                            onClick={() => updateHousehold('receiveDeliveries')}
                            icon={<Package />} label="Receive Packages" desc="Theft prevention" 
                        />
                         <ToggleCard 
                            active={profile.household.hasSmartPlugs} 
                            onClick={() => updateHousehold('hasSmartPlugs')}
                            icon={<Zap />} label="Smart Plugs" desc="Appliance Safety" 
                        />
                         <ToggleCard 
                            active={profile.household.hasRobotVacuum} 
                            onClick={() => updateHousehold('hasRobotVacuum')}
                            icon={<Bot />} label="Robot Vacuum" desc="Automation Skips" 
                        />
                    </div>
                </div>
            )}

            {/* STEP 3: SCHEDULES */}
            {step === 3 && (
                <div className="space-y-6 animate-in slide-in-from-right duration-300">
                     <h2 className="text-xl font-semibold text-white flex items-center gap-2">
                        <Clock className="text-blue-400" /> Schedules & Routines
                    </h2>
                    
                    <div className="space-y-4">
                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-2">
                                <label className="text-sm font-medium text-slate-400">Trash Pickup Day</label>
                                <select 
                                    className="w-full bg-slate-800 border border-slate-700 rounded-lg p-2.5 text-white focus:border-blue-500 outline-none"
                                    value={profile.schedules.trashDay}
                                    onChange={(e) => updateSchedule('trashDay', e.target.value)}
                                >
                                    {['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'].map(d => (
                                        <option key={d} value={d}>{d}</option>
                                    ))}
                                </select>
                            </div>
                            <div className="space-y-2">
                                <label className="text-sm font-medium text-slate-400">Quiet Hours Start</label>
                                <input 
                                    type="time" 
                                    className="w-full bg-slate-800 border border-slate-700 rounded-lg p-2.5 text-white focus:border-blue-500 outline-none"
                                    value={profile.schedules.quietHoursStart}
                                    onChange={(e) => updateSchedule('quietHoursStart', e.target.value)}
                                />
                            </div>
                        </div>

                        {profile.household.hasKids && (
                            <div className="p-4 bg-blue-900/10 border border-blue-900/30 rounded-lg space-y-3">
                                <h3 className="text-sm font-semibold text-blue-300 flex items-center gap-2">
                                    <GraduationCap size={16}/> School Information
                                </h3>
                                <div className="space-y-3">
                                    <div className="space-y-1">
                                        <label className="text-xs font-medium text-slate-400">School District</label>
                                        <input 
                                            placeholder="e.g. Austin ISD"
                                            className="w-full bg-slate-800 border border-slate-700 rounded-lg p-2.5 text-white focus:border-blue-500 outline-none"
                                            value={profile.household.schoolDistrict || ''}
                                            onChange={(e) => updateHouseholdField('schoolDistrict', e.target.value)}
                                        />
                                        <p className="text-[10px] text-blue-400/70">Used to check school calendar for holidays.</p>
                                    </div>
                                    <div className="space-y-1">
                                        <label className="text-xs font-medium text-slate-400">Expected Home Time</label>
                                        <input 
                                            type="time" 
                                            className="w-full bg-slate-800 border border-slate-700 rounded-lg p-2.5 text-white focus:border-blue-500 outline-none"
                                            value={profile.schedules.schoolEnd}
                                            onChange={(e) => updateSchedule('schoolEnd', e.target.value)}
                                        />
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            )}
            
            {/* STEP 4: NOTIFICATIONS */}
            {step === 4 && (
                <div className="space-y-6 animate-in slide-in-from-right duration-300">
                    <h2 className="text-xl font-semibold text-white flex items-center gap-2">
                        <Bell className="text-blue-400" /> Notifications
                    </h2>
                    
                    <div className="space-y-4">
                        <div className="p-4 bg-slate-800 rounded-xl space-y-4">
                            <label className="text-sm font-medium text-slate-400">Contact Number</label>
                            <input 
                                type="tel"
                                placeholder="+1 (555) 000-0000"
                                className="w-full bg-slate-900 border border-slate-700 rounded-lg p-3 text-white focus:border-blue-500 outline-none"
                                value={profile.notifications.phoneNumber}
                                onChange={(e) => updateNotification('phoneNumber', e.target.value)}
                            />
                        </div>

                        <div className="grid grid-cols-1 gap-3">
                            <ToggleCard 
                                active={profile.notifications.enablePush} 
                                onClick={() => updateNotification('enablePush', !profile.notifications.enablePush)}
                                icon={<Bell />} label="Push Notifications" desc="For all alerts (Info+)" 
                            />
                            <ToggleCard 
                                active={profile.notifications.enableSMS} 
                                onClick={() => updateNotification('enableSMS', !profile.notifications.enableSMS)}
                                icon={<Smartphone />} label="Text Messages" desc="For Medium, High & Critical alerts" 
                            />
                             <ToggleCard 
                                active={profile.notifications.enableCalls} 
                                onClick={() => updateNotification('enableCalls', !profile.notifications.enableCalls)}
                                icon={<Phone />} label="Phone Calls" desc="Emergency calls for High/Critical risks only" 
                            />
                        </div>
                    </div>
                </div>
            )}
        </div>

        {/* Footer */}
        <div className="p-6 border-t border-slate-800 bg-slate-800/30 flex justify-between items-center">
            <div className="flex gap-2">
                {[1, 2, 3, 4].map(i => (
                    <div key={i} className={`h-2 w-2 rounded-full transition-colors ${step === i ? 'bg-blue-500' : 'bg-slate-700'}`} />
                ))}
            </div>
            
            <button 
                onClick={step === 4 ? finish : nextStep}
                className="flex items-center gap-2 bg-blue-600 hover:bg-blue-500 text-white px-6 py-2.5 rounded-lg font-medium transition-all"
            >
                {step === 4 ? 'Generate System' : 'Next Step'} <ArrowRight size={18} />
            </button>
        </div>
      </div>
    </div>
  );
};

// Helper for UI consistency
const ToggleCard = ({ active, onClick, icon, label, desc }: any) => (
    <button 
        onClick={onClick}
        className={`p-4 rounded-xl border text-left transition-all flex items-start gap-4 ${
            active 
            ? 'bg-blue-900/20 border-blue-500/50 ring-1 ring-blue-500/50' 
            : 'bg-slate-800 border-slate-700 hover:border-slate-600'
        }`}
    >
        <div className={`mt-1 ${active ? 'text-blue-400' : 'text-slate-400'}`}>{icon}</div>
        <div className="flex-1">
            <div className="font-semibold text-slate-200">{label}</div>
            <div className="text-xs text-slate-500 mt-0.5">{desc}</div>
        </div>
        {active && <div className="mt-1 flex items-center text-[10px] text-blue-400 font-bold uppercase tracking-wider gap-1"><Check size={12}/></div>}
    </button>
);

export default OnboardingWizard;