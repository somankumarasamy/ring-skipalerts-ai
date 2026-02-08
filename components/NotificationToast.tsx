import React from 'react';
import { Bell, Phone, MessageSquare, X, Siren } from 'lucide-react';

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

  const getMeta = (type: SimulatedNotification['type']) => {
    if (type === 'call') {
      return {
        label: 'Incoming Call',
        card: 'bg-red-50/95 border-red-200 shadow-red-200/60',
        header: 'bg-red-100/90 border-red-200 text-red-700',
        iconChip: 'bg-red-600 text-white',
        accent: 'bg-red-500'
      };
    }

    if (type === 'sms') {
      return {
        label: 'Messages',
        card: 'bg-white/95 border-slate-200 shadow-slate-900/15',
        header: 'bg-slate-50 border-slate-200 text-slate-600',
        iconChip: 'bg-blue-600 text-white',
        accent: 'bg-blue-500'
      };
    }

    return {
      label: 'SkipAlert App',
      card: 'bg-white/95 border-blue-200 shadow-blue-900/20',
      header: 'bg-blue-50 border-blue-200 text-blue-700',
      iconChip: 'bg-blue-600 text-white',
      accent: 'bg-blue-500'
    };
  };

  return (
    <div className="fixed top-20 right-6 z-50 flex flex-col gap-3 w-[22rem] pointer-events-none">
      {notifications.map((notif) => {
        const meta = getMeta(notif.type);
        const HeaderIcon = notif.type === 'push' ? Bell : notif.type === 'sms' ? MessageSquare : Phone;

        return (
          <div
            key={notif.id}
            className={`pointer-events-auto transform transition-all duration-500 animate-in slide-in-from-right fade-in rounded-2xl shadow-2xl border backdrop-blur-md overflow-hidden relative ${meta.card}`}
          >
            <div className={`absolute inset-y-0 left-0 w-1 ${meta.accent}`} />

            <div className={`px-3 py-2 pl-4 flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider border-b ${meta.header}`}>
              <div className="flex items-center gap-2">
                <span className={`w-5 h-5 rounded-full flex items-center justify-center ${meta.iconChip}`}>
                  <HeaderIcon size={11} />
                </span>
                <span>{meta.label}</span>
              </div>
              <span>{notif.timestamp}</span>
            </div>

            <div className="p-3 pl-4">
              <div className="flex justify-between items-start mb-1">
                <h4 className={`text-sm font-bold leading-tight ${notif.type === 'call' ? 'text-red-900 text-base' : 'text-slate-900'}`}>
                  {notif.type === 'call' ? 'SkipAlert Security' : notif.title}
                </h4>
                <button
                  onClick={() => onDismiss(notif.id)}
                  className={`${notif.type === 'call' ? 'text-red-400 hover:text-red-700' : 'text-slate-400 hover:text-slate-700'}`}
                >
                  <X size={14} />
                </button>
              </div>

              <div className={`text-xs leading-relaxed mt-1 ${notif.type === 'call' ? 'text-red-900/90' : 'text-slate-700'}`}>
                {notif.message.includes('ESCALATION LEVEL') ? (
                  <div className="mt-2 bg-red-100 border border-red-200 rounded-lg p-3 flex gap-3 items-start">
                    <Siren size={20} className="text-red-600 shrink-0 mt-0.5 animate-pulse" />
                    <div>
                      <span className="block font-black text-red-700 uppercase tracking-tight text-xs mb-0.5">
                        {notif.message.split(':')[0]}
                      </span>
                      <span className="text-red-900 text-[11px] font-medium leading-tight block">
                        {notif.message.split(':')[1] || 'Automated safety call initiated.'}
                      </span>
                    </div>
                  </div>
                ) : (
                  notif.message
                )}
              </div>

              {notif.type === 'call' && (
                <div className="mt-4 grid grid-cols-2 gap-3">
                  <button
                    onClick={() => onDismiss(notif.id)}
                    className="bg-red-500 hover:bg-red-400 text-white text-xs font-black py-2.5 rounded-lg shadow-lg transition-transform active:scale-95 uppercase tracking-wide"
                  >
                    Decline
                  </button>
                  <button
                    onClick={() => onDismiss(notif.id)}
                    className="bg-emerald-500 hover:bg-emerald-400 text-white text-xs font-black py-2.5 rounded-lg shadow-lg transition-transform active:scale-95 uppercase tracking-wide"
                  >
                    Answer
                  </button>
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
};

export default NotificationToast;
