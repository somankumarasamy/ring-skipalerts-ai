import React, { useEffect, useState } from 'react';
import { Smartphone, Bell, Phone, MessageSquare, X, Siren } from 'lucide-react';

export interface SimulatedNotification {
  id: string;
  type: 'push' | 'sms' | 'call';
  title: string;
  message: string;
  timestamp: string;
}

interface NotificationToastProps {
  notifications: SimulatedNotification[];
  onDismiss: (id: string) => void;
}

const NotificationToast: React.FC<NotificationToastProps> = ({ notifications, onDismiss }) => {
  if (notifications.length === 0) return null;

  return (
    <div className="fixed top-20 right-6 z-50 flex flex-col gap-3 w-80 pointer-events-none">
      {notifications.map((notif) => (
        <div 
          key={notif.id}
          className={`pointer-events-auto transform transition-all duration-500 animate-in slide-in-from-right fade-in rounded-xl shadow-2xl border backdrop-blur-md overflow-hidden ${
             notif.type === 'call' 
             ? 'bg-red-950/90 border-red-500 shadow-red-900/50' 
             : 'bg-slate-900/90 border-slate-700'
          }`}
        >
          {/* Header simulating phone UI */}
          <div className={`px-3 py-2 flex items-center justify-between text-[10px] font-bold uppercase tracking-wider border-b ${
              notif.type === 'call' ? 'bg-red-900/50 border-red-800 text-red-200' : 'bg-slate-950/50 border-slate-800 text-slate-400'
          }`}>
             <div className="flex items-center gap-1.5">
                {notif.type === 'push' && <><Bell size={10} /> SKIPALERT • APP</>}
                {notif.type === 'sms' && <><MessageSquare size={10} /> MESSAGES</>}
                {notif.type === 'call' && <><Phone size={10} /> INCOMING CALL</>}
             </div>
             <span>{notif.timestamp}</span>
          </div>

          <div className="p-3">
             <div className="flex justify-between items-start mb-1">
                 <h4 className={`text-sm font-semibold ${notif.type === 'call' ? 'text-white' : 'text-slate-200'}`}>
                    {notif.title}
                 </h4>
                 <button onClick={() => onDismiss(notif.id)} className="text-slate-500 hover:text-white">
                    <X size={14} />
                 </button>
             </div>
             
             {/* Dynamic Content Rendering */}
             <div className={`text-xs leading-relaxed ${notif.type === 'call' ? 'text-red-100' : 'text-slate-400'}`}>
                {notif.message.includes('ESCALATION LEVEL') ? (
                    <div className="mt-1 bg-red-600/20 border border-red-500/50 rounded p-2 flex gap-2 items-start">
                        <Siren size={16} className="text-red-400 shrink-0 mt-0.5 animate-pulse" />
                        <div>
                            <span className="block font-bold text-red-300 uppercase tracking-tight">
                                {notif.message.split(':')[0]}
                            </span>
                            <span className="text-red-200/80">
                                {notif.message.split(':')[1] || "Automated safety call initiated."}
                            </span>
                        </div>
                    </div>
                ) : (
                    notif.message
                )}
             </div>

             {/* Action buttons for Call simulation */}
             {notif.type === 'call' && (
                 <div className="mt-3 grid grid-cols-2 gap-2">
                     <button className="bg-red-600 hover:bg-red-500 text-white text-xs font-bold py-2 rounded animate-pulse shadow-lg">
                        DECLINE
                     </button>
                     <button className="bg-green-600 hover:bg-green-500 text-white text-xs font-bold py-2 rounded animate-pulse shadow-lg">
                        ANSWER
                     </button>
                 </div>
             )}
          </div>
        </div>
      ))}
    </div>
  );
};

export default NotificationToast;