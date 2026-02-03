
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
             ? 'bg-red-600 border-red-500 shadow-red-900/50' // Updated: Solid red background for call
             : 'bg-slate-900/95 border-slate-700'
          }`}
        >
          {/* Header simulating phone UI */}
          <div className={`px-3 py-2 flex items-center justify-between text-[10px] font-bold uppercase tracking-wider ${
              notif.type === 'call' ? 'bg-red-700/50 border-b border-red-500/50 text-white' : 'bg-slate-950/50 border-b border-slate-800 text-slate-400'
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
                 <h4 className={`text-sm font-bold leading-tight ${notif.type === 'call' ? 'text-white text-base' : 'text-slate-200'}`}>
                    {notif.type === 'call' ? 'SkipAlert Security' : notif.title}
                 </h4>
                 <button onClick={() => onDismiss(notif.id)} className={`${notif.type === 'call' ? 'text-red-200 hover:text-white' : 'text-slate-500 hover:text-white'}`}>
                    <X size={14} />
                 </button>
             </div>
             
             {/* Dynamic Content Rendering */}
             <div className={`text-xs leading-relaxed mt-1 ${notif.type === 'call' ? 'text-white' : 'text-slate-400'}`}>
                {notif.message.includes('ESCALATION LEVEL') ? (
                    <div className="mt-2 bg-red-800/80 border border-red-400/50 rounded-lg p-3 flex gap-3 items-start shadow-inner">
                        <Siren size={20} className="text-white shrink-0 mt-0.5 animate-pulse" />
                        <div>
                            <span className="block font-black text-white uppercase tracking-tight text-xs mb-0.5">
                                {notif.message.split(':')[0]}
                            </span>
                            <span className="text-white/90 text-[11px] font-medium leading-tight block">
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
                 <div className="mt-4 grid grid-cols-2 gap-3">
                     <button onClick={() => onDismiss(notif.id)} className="bg-red-500 hover:bg-red-400 text-white text-xs font-black py-2.5 rounded shadow-lg transition-transform active:scale-95 uppercase tracking-wide">
                        Decline
                     </button>
                     <button onClick={() => onDismiss(notif.id)} className="bg-green-500 hover:bg-green-400 text-white text-xs font-black py-2.5 rounded shadow-lg transition-transform active:scale-95 uppercase tracking-wide">
                        Answer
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
