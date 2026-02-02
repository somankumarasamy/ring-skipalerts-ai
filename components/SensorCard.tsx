
import React from 'react';
import { Activity, Wifi } from 'lucide-react';
import { SensorEvent } from '../types';
import { AreaChart, Area, ResponsiveContainer, YAxis } from 'recharts';

interface SensorCardProps {
  sensorId: string;
  name: string;
  location: string;
  recentEvents: SensorEvent[];
}

const SensorCard: React.FC<SensorCardProps> = ({ name, location, recentEvents }) => {
  // Mock data for the sparkline chart if no real history
  const chartData = recentEvents.length > 0 
    ? recentEvents.map((e, i) => ({ 
        value: e.data.movement_energy || (e.data.presence_detected ? 10 : 0),
        index: i 
      }))
    : Array.from({ length: 10 }).map((_, i) => ({ value: Math.random() * 20, index: i }));

  const latestEvent = recentEvents[0];
  const isPresent = latestEvent?.data?.presence_detected;

  return (
    <div className="bg-slate-800 rounded-xl border border-slate-700 p-4 flex flex-col gap-3">
      <div className="flex justify-between items-start">
        <div className="flex items-center gap-2">
            <div className={`p-2 rounded-lg ${isPresent ? 'bg-indigo-500/20 text-indigo-400' : 'bg-slate-700 text-slate-400'}`}>
                <Wifi size={18} />
            </div>
            <div>
                <h3 className="text-sm font-semibold text-slate-200">{name}</h3>
                <p className="text-xs text-slate-400 capitalize">{location}</p>
            </div>
        </div>
        <div className="flex items-center gap-1">
            <span className={`h-2 w-2 rounded-full ${isPresent ? 'bg-indigo-400' : 'bg-slate-600'}`}></span>
            <span className="text-xs text-slate-400">{isPresent ? 'Active' : 'Idle'}</span>
        </div>
      </div>

      <div className="h-16 w-full mt-2 min-h-[64px]">
        <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData}>
                <defs>
                    <linearGradient id={`colorValue-${name}`} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#818cf8" stopOpacity={0.3}/>
                        <stop offset="95%" stopColor="#818cf8" stopOpacity={0}/>
                    </linearGradient>
                </defs>
                <YAxis hide domain={[0, 100]} />
                <Area 
                    type="monotone" 
                    dataKey="value" 
                    stroke="#818cf8" 
                    strokeWidth={2}
                    fillOpacity={1} 
                    fill={`url(#colorValue-${name})`} 
                />
            </AreaChart>
        </ResponsiveContainer>
      </div>

      <div className="flex justify-between items-center text-xs text-slate-400 border-t border-slate-700 pt-2">
        <span className="flex items-center gap-1"><Activity size={12}/> Energy</span>
        <span className="font-mono">{latestEvent?.data?.movement_energy ?? 0}</span>
      </div>
    </div>
  );
};

export default SensorCard;
