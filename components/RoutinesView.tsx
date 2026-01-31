import React from 'react';
import { Routine, RoutineCategory, RoutineStatus } from '../types';
import { CheckCircle2, AlertTriangle, XCircle, Clock, Trash2, Shield, Baby, User, Dog, Hammer, Package, Thermometer, Bot } from 'lucide-react';

interface RoutinesViewProps {
  routines: Routine[];
}

const RoutineCard: React.FC<{ routine: Routine }> = ({ routine }) => {
  const getStatusConfig = (status: RoutineStatus) => {
    switch (status) {
      case 'healthy':
        return { 
          icon: <CheckCircle2 className="text-emerald-400" size={24} />, 
          border: 'border-emerald-900/50', 
          bg: 'bg-emerald-950/20',
          text: 'text-emerald-400',
          label: 'On Track'
        };
      case 'at-risk':
        return { 
          icon: <AlertTriangle className="text-amber-400" size={24} />, 
          border: 'border-amber-900/50', 
          bg: 'bg-amber-950/20',
          text: 'text-amber-400',
          label: 'Attention Needed'
        };
      case 'missed':
        return { 
          icon: <XCircle className="text-red-400" size={24} />, 
          border: 'border-red-900/50', 
          bg: 'bg-red-950/20',
          text: 'text-red-400',
          label: 'Routine Missed'
        };
      default:
        return { 
          icon: <Clock className="text-slate-400" size={24} />, 
          border: 'border-slate-800', 
          bg: 'bg-slate-900',
          text: 'text-slate-400',
          label: 'Inactive'
        };
    }
  };

  const config = getStatusConfig(routine.status);

  return (
    <div className={`p-4 rounded-xl border ${config.border} ${config.bg} transition-all hover:scale-[1.01] cursor-pointer`}>
      <div className="flex items-start justify-between mb-2">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-black/20">
            {config.icon}
          </div>
          <div>
            <h3 className="font-semibold text-slate-200">{routine.name}</h3>
            <p className="text-xs text-slate-400">{routine.description}</p>
          </div>
        </div>
        <span className={`text-xs font-medium px-2 py-1 rounded-full bg-black/30 ${config.text}`}>
          {config.label}
        </span>
      </div>
      
      {routine.status !== 'healthy' && routine.status !== 'inactive' && routine.reason && (
         <div className="mt-3 text-sm p-2 rounded bg-black/20 text-slate-300 border border-white/5">
            Details: {routine.reason}
         </div>
      )}
      
      <div className="mt-3 pt-3 border-t border-white/5 flex justify-between items-center">
        <span className="text-[10px] text-slate-500 uppercase tracking-wider font-bold">Updated</span>
        <span className="text-xs text-slate-400 font-mono">{routine.lastUpdated}</span>
      </div>
    </div>
  );
};

const RoutinesView: React.FC<RoutinesViewProps> = ({ routines }) => {
  const categories: { id: RoutineCategory; label: string; icon: React.ReactNode }[] = [
    { id: 'security', label: 'Home Security', icon: <Shield size={18} /> },
    { id: 'trash', label: 'Trash & Recycling', icon: <Trash2 size={18} /> },
    { id: 'deliveries', label: 'Deliveries & Mail', icon: <Package size={18} /> },
    { id: 'kids', label: 'Kids & Family', icon: <Baby size={18} /> },
    { id: 'elderly', label: 'Elderly Care', icon: <User size={18} /> },
    { id: 'pets', label: 'Pets', icon: <Dog size={18} /> },
    { id: 'maintenance', label: 'Yard & Exterior', icon: <Hammer size={18} /> },
    { id: 'utilities', label: 'Utilities & Appliances', icon: <Thermometer size={18} /> },
    { id: 'automation', label: 'Robots & Automation', icon: <Bot size={18} /> },
  ];

  return (
    <div className="p-6 space-y-8 pb-20">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-white">My Routines</h2>
          <p className="text-slate-400">Monitoring {routines.length} household habits</p>
        </div>
        
        {/* Summary Stats */}
        <div className="flex gap-4">
             <div className="text-center px-4 py-2 bg-slate-900 rounded-lg border border-slate-800">
                <div className="text-xl font-bold text-emerald-400">
                    {routines.filter(r => r.status === 'healthy').length}
                </div>
                <div className="text-[10px] text-slate-500 uppercase">On Track</div>
             </div>
             <div className="text-center px-4 py-2 bg-slate-900 rounded-lg border border-slate-800">
                <div className="text-xl font-bold text-amber-400">
                    {routines.filter(r => r.status === 'at-risk').length}
                </div>
                <div className="text-[10px] text-slate-500 uppercase">Attention</div>
             </div>
             <div className="text-center px-4 py-2 bg-slate-900 rounded-lg border border-slate-800">
                <div className="text-xl font-bold text-red-400">
                    {routines.filter(r => r.status === 'missed').length}
                </div>
                <div className="text-[10px] text-slate-500 uppercase">Missed</div>
             </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {categories.map(cat => {
            const catRoutines = routines.filter(r => r.category === cat.id);
            if (catRoutines.length === 0) return null;

            return (
                <div key={cat.id} className="space-y-3">
                    <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-400 uppercase tracking-wider">
                        {cat.icon} {cat.label}
                    </h3>
                    <div className="space-y-3">
                        {catRoutines.map(routine => (
                            <RoutineCard key={routine.id} routine={routine} />
                        ))}
                    </div>
                </div>
            );
        })}
      </div>
    </div>
  );
};

export default RoutinesView;