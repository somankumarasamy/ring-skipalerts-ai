import React, { useState } from 'react';
import { Routine, RoutineCategory, RoutineStatus } from '../types';
import { 
    Check, 
    ChevronLeft, 
    Shield, 
    Baby, 
    User, 
    Dog, 
    Trash2, 
    Home, 
    AlertTriangle, 
    XCircle, 
    Clock, 
    Phone, 
    MessageCircle, 
    Camera, 
    HelpCircle, 
    Eye,
    ChevronRight,
    Settings
} from 'lucide-react';

interface RoutinesViewProps {
  routines: Routine[];
  onUpdateRoutine: (id: string, updates: Partial<Routine>) => void;
}

type ViewState = 'HOME' | 'CATEGORY' | 'DETAIL';

// Mapped Categories to maintain specific order and icons from prompt
const CATEGORY_CONFIG: { id: RoutineCategory; label: string; icon: React.ElementType }[] = [
    { id: 'elderly', label: 'Elderly Care', icon: User },
    { id: 'kids', label: 'Kids & Family', icon: Baby },
    { id: 'security', label: 'Home Security', icon: Shield },
    { id: 'pets', label: 'Pets', icon: Dog },
    { id: 'trash', label: 'Household', icon: Trash2 },
    // Group remaining categories under 'Household' conceptually or generic Home
    { id: 'maintenance', label: 'Maintenance', icon: Home },
    { id: 'utilities', label: 'Utilities', icon: Home },
    { id: 'automation', label: 'Automation', icon: Home },
    { id: 'deliveries', label: 'Deliveries', icon: Home },
];

const RoutinesView: React.FC<RoutinesViewProps> = ({ routines, onUpdateRoutine }) => {
  const [viewState, setViewState] = useState<ViewState>('HOME');
  const [selectedCategory, setSelectedCategory] = useState<RoutineCategory | null>(null);
  const [selectedRoutineId, setSelectedRoutineId] = useState<string | null>(null);

  // Helper: Get counts
  const issuesCount = routines.filter(r => r.status === 'at-risk' || r.status === 'missed').length;
  
  // Helper: Get worst status for a category
  const getCategoryStatus = (catId: RoutineCategory) => {
      const catRoutines = routines.filter(r => r.category === catId);
      if (catRoutines.length === 0) return 'inactive';
      
      if (catRoutines.some(r => r.status === 'missed')) return 'missed';
      if (catRoutines.some(r => r.status === 'at-risk')) return 'at-risk';
      return 'healthy';
  };

  const getStatusLabel = (status: RoutineStatus | 'inactive') => {
      if (status === 'missed') return 'Missed';
      if (status === 'at-risk') return 'At Risk';
      if (status === 'healthy') return 'All normal';
      return 'Inactive';
  };

  const getStatusColor = (status: RoutineStatus | 'inactive', isText = false) => {
      switch (status) {
          case 'healthy': return isText ? 'text-emerald-400' : 'bg-emerald-500';
          case 'at-risk': return isText ? 'text-amber-400' : 'bg-amber-500';
          case 'missed': return isText ? 'text-red-400' : 'bg-red-500';
          default: return isText ? 'text-slate-500' : 'bg-slate-700';
      }
  };

  const handleCategoryClick = (catId: RoutineCategory) => {
      setSelectedCategory(catId);
      setViewState('CATEGORY');
  };

  const handleRoutineClick = (rId: string) => {
      setSelectedRoutineId(rId);
      setViewState('DETAIL');
  };

  const handleBack = () => {
      if (viewState === 'DETAIL') {
          setViewState('CATEGORY');
          setSelectedRoutineId(null);
      } else {
          setViewState('HOME');
          setSelectedCategory(null);
      }
  };

  // --- VIEW 1: HOME ---
  const renderHome = () => {
    const today = new Date().toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
    
    return (
      <div className="max-w-md mx-auto h-full flex flex-col pt-4 px-4 pb-20">
        {/* Top Bar */}
        <div className="flex justify-between items-center mb-8 px-2">
            <span className="text-xl font-bold tracking-tight">SkipAlerts</span>
            <div className="flex items-center gap-3 text-slate-400 text-sm font-medium">
                <span>{today}</span>
            </div>
        </div>

        {/* Hero Section */}
        <div className="flex flex-col items-center justify-center py-10 mb-8 relative">
            {issuesCount === 0 ? (
                <>
                    <div className="w-48 h-48 rounded-full bg-emerald-900/10 border-2 border-emerald-500/20 flex items-center justify-center mb-6 shadow-[0_0_30px_rgba(16,185,129,0.1)]">
                        <Check size={64} className="text-emerald-500" strokeWidth={1.5} />
                    </div>
                    <h2 className="text-2xl font-medium text-white mb-1">All routines normal</h2>
                    <p className="text-slate-500 text-sm">Last checked: Just now</p>
                </>
            ) : (
                <>
                    <div className="w-48 h-48 rounded-full bg-amber-900/10 border-2 border-amber-500/20 flex flex-col items-center justify-center mb-6 shadow-[0_0_30px_rgba(245,158,11,0.1)] animate-pulse">
                        <span className="text-6xl font-bold text-amber-500">{issuesCount}</span>
                        <span className="text-sm text-amber-500/80 font-medium uppercase tracking-wide mt-1">Issues</span>
                    </div>
                    <h2 className="text-2xl font-medium text-white mb-1">Routines need attention</h2>
                    <p className="text-slate-500 text-sm">Action required</p>
                </>
            )}
        </div>

        {/* Categories List */}
        <div className="flex-1 space-y-3">
             <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-4 px-2">Categories</h3>
             {CATEGORY_CONFIG.map(cat => {
                 // Only show categories that have routines or are core
                 const hasRoutines = routines.some(r => r.category === cat.id);
                 if (!hasRoutines && !['elderly', 'kids', 'security', 'pets', 'trash'].includes(cat.id)) return null;

                 const status = getCategoryStatus(cat.id);
                 
                 return (
                     <button 
                        key={cat.id}
                        onClick={() => handleCategoryClick(cat.id)}
                        className="w-full flex items-center justify-between p-4 bg-slate-900 border border-slate-800 rounded-xl hover:bg-slate-800/50 hover:border-slate-700 transition-all group"
                     >
                         <div className="flex items-center gap-4">
                             <div className="p-2.5 rounded-lg bg-slate-800 text-slate-300 group-hover:bg-slate-700 group-hover:text-white transition-colors">
                                 <cat.icon size={20} />
                             </div>
                             <span className="font-medium text-slate-200">{cat.label}</span>
                         </div>
                         <div className="flex items-center gap-3">
                             <span className={`text-sm font-medium ${getStatusColor(status, true)}`}>
                                 {status === 'missed' && '⚠️ '}
                                 {status === 'at-risk' && '⚠️ '} 
                                 {getStatusLabel(status)}
                             </span>
                             <ChevronRight size={16} className="text-slate-600" />
                         </div>
                     </button>
                 );
             })}
        </div>
      </div>
    );
  };

  // --- VIEW 2: CATEGORY DETAIL ---
  const renderCategoryDetail = () => {
      const catConfig = CATEGORY_CONFIG.find(c => c.id === selectedCategory);
      const catRoutines = routines.filter(r => r.category === selectedCategory);

      return (
        <div className="max-w-md mx-auto h-full flex flex-col pt-4 px-4 pb-20">
             {/* Header */}
             <div className="flex items-center justify-between mb-8">
                <button onClick={handleBack} className="flex items-center gap-1 text-slate-400 hover:text-white transition-colors text-sm font-medium">
                    <ChevronLeft size={18} /> Back
                </button>
                <h1 className="text-lg font-bold text-white">{catConfig?.label}</h1>
                <div className="w-8" /> {/* Spacer for centering */}
             </div>

             <div className="space-y-4">
                {catRoutines.map(routine => (
                    <button 
                        key={routine.id}
                        onClick={() => handleRoutineClick(routine.id)}
                        className="w-full text-left p-5 bg-slate-900 border border-slate-800 rounded-xl hover:bg-slate-800/50 hover:border-slate-700 transition-all relative overflow-hidden group"
                    >
                        {/* Status Stripe */}
                        <div className={`absolute left-0 top-0 bottom-0 w-1 ${getStatusColor(routine.status)}`} />
                        
                        <div className="flex justify-between items-start mb-2">
                            <div className="flex items-center gap-2">
                                {routine.status === 'healthy' && <Check size={16} className="text-emerald-500" />}
                                {routine.status === 'at-risk' && <AlertTriangle size={16} className="text-amber-500" />}
                                {routine.status === 'missed' && <XCircle size={16} className="text-red-500" />}
                                <span className="font-semibold text-slate-200">{routine.name}</span>
                            </div>
                            <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-slate-950/50 ${getStatusColor(routine.status, true)}`}>
                                {routine.status === 'healthy' ? 'NORMAL' : routine.status.replace('-', ' ')}
                            </span>
                        </div>
                        
                        <p className="text-sm text-slate-400 pl-6 leading-relaxed">
                            {routine.status === 'healthy' ? (
                                <span className="opacity-70">{routine.description}</span>
                            ) : (
                                routine.reason || routine.description
                            )}
                        </p>
                    </button>
                ))}

                {catRoutines.length === 0 && (
                    <div className="text-center py-10 text-slate-500">
                        No routines configured for this category.
                    </div>
                )}
             </div>
        </div>
      );
  };

  // --- VIEW 3: ROUTINE DETAIL ---
  const renderRoutineDetail = () => {
      const routine = routines.find(r => r.id === selectedRoutineId);
      if (!routine) return null;

      // Mock history based on current status for UI demo
      const history = [
          { day: 'Today', time: new Date().toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'}), status: routine.status, note: routine.reason || "Routine check" },
          { day: 'Yesterday', time: '7:12 AM', status: 'healthy', note: 'Completed normal' },
          { day: 'Thu, Jan 23', time: '7:28 AM', status: 'healthy', note: 'Completed normal' },
          { day: 'Wed, Jan 22', time: '6:58 AM', status: 'healthy', note: 'Completed normal' },
      ];

      return (
        <div className="max-w-md mx-auto h-full flex flex-col pt-4 px-4 pb-20 overflow-y-auto">
             {/* Header */}
             <div className="flex items-center justify-between mb-6">
                <button onClick={handleBack} className="flex items-center gap-1 text-slate-400 hover:text-white transition-colors text-sm font-medium">
                    <ChevronLeft size={18} /> Back
                </button>
                <h1 className="text-lg font-bold text-white truncate max-w-[200px]">{routine.name}</h1>
                 <button className="text-slate-500 hover:text-white"><Settings size={18} /></button>
             </div>

             {/* Status Card */}
             <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 mb-8 relative overflow-hidden">
                <div className={`absolute top-0 left-0 right-0 h-1.5 ${getStatusColor(routine.status)}`} />
                
                <div className="flex flex-col items-center text-center mb-6">
                    <div className={`mb-3 p-3 rounded-full bg-slate-950 border border-slate-800 ${getStatusColor(routine.status, true)}`}>
                        {routine.status === 'healthy' && <Check size={32} />}
                        {routine.status === 'at-risk' && <AlertTriangle size={32} />}
                        {routine.status === 'missed' && <XCircle size={32} />}
                    </div>
                    <span className={`text-sm font-bold uppercase tracking-widest mb-1 ${getStatusColor(routine.status, true)}`}>
                        {routine.status === 'healthy' ? 'NORMAL' : routine.status.replace('-', ' ')}
                    </span>
                    <p className="text-slate-300 font-medium leading-snug max-w-xs">
                        {routine.reason || routine.description}
                    </p>
                </div>

                {/* AI Reasoning Micro-feature */}
                {routine.status !== 'healthy' && routine.reason && (
                    <div className="bg-slate-950/50 rounded-lg p-3 border border-indigo-500/10 mb-2">
                        <div className="flex items-center gap-2 mb-1.5">
                            <BrainCircuitIcon />
                            <span className="text-[10px] font-bold text-indigo-400 uppercase">Why am I seeing this?</span>
                        </div>
                        <p className="text-xs text-slate-400 leading-relaxed">
                            {routine.description} Based on sensor data, this deviation exceeds the normal variance threshold.
                        </p>
                    </div>
                )}
                
                {/* Privacy Hint */}
                {(routine.category === 'elderly' || routine.category === 'kids') && (
                    <div className="flex items-center justify-center gap-1.5 text-[10px] text-slate-600 mt-2">
                        <Eye size={10} /> Visible to caregivers
                    </div>
                )}
             </div>

             {/* Actions */}
             <div className="space-y-3 mb-8">
                 <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1 px-1">Actions</h3>
                 
                 <div className="grid grid-cols-1 gap-3">
                     {['elderly', 'kids'].includes(routine.category) && (
                         <>
                            <button className="flex items-center gap-3 w-full p-3 bg-slate-800 hover:bg-slate-700 rounded-lg text-slate-200 transition-colors font-medium text-sm">
                                <div className="p-2 bg-slate-700 rounded-full"><Phone size={16} className="text-green-400" /></div>
                                Call Contact
                            </button>
                            <button className="flex items-center gap-3 w-full p-3 bg-slate-800 hover:bg-slate-700 rounded-lg text-slate-200 transition-colors font-medium text-sm">
                                <div className="p-2 bg-slate-700 rounded-full"><MessageCircle size={16} className="text-blue-400" /></div>
                                Send Check-in Message
                            </button>
                         </>
                     )}

                     {routine.status !== 'healthy' && (
                        <button 
                            onClick={() => {
                                onUpdateRoutine(routine.id, { status: 'healthy', reason: 'Marked as OK by user' });
                                handleBack(); // Go back to category
                            }}
                            className="flex items-center gap-3 w-full p-3 bg-slate-800 hover:bg-slate-700 rounded-lg text-slate-200 transition-colors font-medium text-sm"
                        >
                            <div className="p-2 bg-slate-700 rounded-full"><Check size={16} className="text-emerald-400" /></div>
                            Mark as OK
                        </button>
                     )}

                     <button className="flex items-center gap-3 w-full p-3 bg-slate-800 hover:bg-slate-700 rounded-lg text-slate-200 transition-colors font-medium text-sm">
                        <div className="p-2 bg-slate-700 rounded-full"><Camera size={16} className="text-purple-400" /></div>
                        View Associated Camera
                     </button>
                 </div>
             </div>

             {/* History */}
             <div>
                <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-4 px-1">History</h3>
                <div className="border-l-2 border-slate-800 ml-2 space-y-6 pl-6 relative">
                    {history.map((evt, i) => (
                        <div key={i} className="relative">
                            <div className={`absolute -left-[31px] top-1 w-3 h-3 rounded-full border-2 border-slate-900 ${getStatusColor(evt.status as any)}`} />
                            <div className="flex justify-between items-start text-sm">
                                <span className="font-medium text-slate-300">{evt.day}</span>
                                <span className="font-mono text-xs text-slate-500">{evt.time}</span>
                            </div>
                            <p className="text-xs text-slate-500 mt-0.5">{evt.note}</p>
                        </div>
                    ))}
                </div>
             </div>
        </div>
      );
  };

  // Main Render Switch
  return (
    <div className="h-full bg-slate-950 overflow-y-auto">
        {viewState === 'HOME' && renderHome()}
        {viewState === 'CATEGORY' && renderCategoryDetail()}
        {viewState === 'DETAIL' && renderRoutineDetail()}
    </div>
  );
};

// Micro-component for the reasoning icon
const BrainCircuitIcon = () => (
    <svg 
        xmlns="http://www.w3.org/2000/svg" 
        width="14" height="14" viewBox="0 0 24 24" 
        fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" 
        className="text-indigo-400"
    >
        <path d="M12 4.5a2.5 2.5 0 0 0-4.96-.46 2.5 2.5 0 0 0-1.98 3 2.5 2.5 0 0 0-1.32 3 2.5 2.5 0 0 0 0 4.38 2.5 2.5 0 0 0 1.32 3 2.5 2.5 0 0 0 1.98 3 2.5 2.5 0 0 0 4.96-.46"/>
        <path d="M12 4.5a2.5 2.5 0 0 1 4.96-.46 2.5 2.5 0 0 1 1.98 3 2.5 2.5 0 0 1 1.32 3 2.5 2.5 0 0 1 0 4.38 2.5 2.5 0 0 1-1.32 3 2.5 2.5 0 0 1-1.98 3 2.5 2.5 0 0 1-4.96-.46"/>
        <path d="M12 10.5v5"/>
        <path d="M12 12h-3"/>
        <path d="M12 12h3"/>
    </svg>
);

export default RoutinesView;