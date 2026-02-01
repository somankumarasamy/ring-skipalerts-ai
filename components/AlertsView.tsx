import React from 'react';
import { OrchestratorOutput } from '../types';
import AlertBadge from './AlertBadge';
import { Check, X, ExternalLink, Globe, Phone, Clock, UserCheck } from 'lucide-react';

interface AlertsViewProps {
  alerts: OrchestratorOutput[];
  onDismiss: (index: number) => void;
  onAction?: (index: number, action: string) => void;
}

const AlertsView: React.FC<AlertsViewProps> = ({ alerts, onDismiss, onAction }) => {
  if (alerts.length === 0) {
    return (
        <div className="flex flex-col items-center justify-center h-full text-slate-500">
            <div className="w-16 h-16 bg-slate-900 rounded-full flex items-center justify-center mb-4 border border-slate-800">
                <Check size={32} className="text-emerald-500" />
            </div>
            <h3 className="text-lg font-medium text-slate-300">All Clear</h3>
            <p className="max-w-xs text-center mt-2">No active alerts or routine failures detected in the recent period.</p>
        </div>
    );
  }

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-white">Alert History</h2>
        <p className="text-slate-400">Timeline of routine deviations and system notifications</p>
      </div>

      <div className="space-y-4">
        {alerts.map((alert, idx) => (
            <div key={idx} className="bg-slate-900 border border-slate-800 rounded-xl p-6 flex gap-6 hover:border-slate-700 transition-colors">
                <div className="shrink-0 pt-1">
                    <AlertBadge urgency={alert.urgency} />
                </div>
                <div className="flex-1">
                    <h3 className="text-lg font-semibold text-slate-200 mb-1">
                        {alert.message?.title || `${(alert.urgency || 'System').toUpperCase()} Alert`}
                    </h3>
                    <p className="text-slate-400 text-sm leading-relaxed mb-3">
                        {alert.message?.body || alert.reasoning || "Routine irregularity detected."}
                    </p>
                    
                    {alert.reasoning && (
                        <div className="bg-slate-950/50 p-3 rounded-lg text-xs font-mono text-indigo-200/70 border border-indigo-900/20 mb-3">
                            AI Reasoning: {alert.reasoning}
                        </div>
                    )}
                    
                    {/* Google Search Grounding Sources */}
                    {alert.grounding_urls && alert.grounding_urls.length > 0 && (
                        <div className="mb-4">
                            <h4 className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-2 flex items-center gap-1">
                                <Globe size={10} /> Verified Sources
                            </h4>
                            <div className="flex flex-wrap gap-2">
                                {alert.grounding_urls.map((url, i) => (
                                    <a 
                                        key={i} 
                                        href={url} 
                                        target="_blank" 
                                        rel="noopener noreferrer"
                                        className="text-xs text-blue-400 hover:text-blue-300 hover:underline flex items-center gap-1 bg-blue-900/10 px-2 py-1 rounded border border-blue-900/30"
                                    >
                                        <ExternalLink size={10} />
                                        {new URL(url).hostname}
                                    </a>
                                ))}
                            </div>
                        </div>
                    )}

                    <div className="flex flex-wrap items-center gap-3">
                        {/* Specialized Actions for Kids Alerts */}
                        {alert.category === 'kids' && alert.urgency === 'high' && onAction && (
                            <>
                                <button 
                                    onClick={() => onAction(idx, 'mark_ok')}
                                    className="px-3 py-1.5 bg-emerald-900/30 text-emerald-300 border border-emerald-800 hover:bg-emerald-900/50 text-xs font-medium rounded-lg transition-colors flex items-center gap-1.5"
                                >
                                    <UserCheck size={14} /> Mark OK (Friend's House)
                                </button>
                                <button 
                                    onClick={() => onAction(idx, 'snooze_30')}
                                    className="px-3 py-1.5 bg-amber-900/30 text-amber-300 border border-amber-800 hover:bg-amber-900/50 text-xs font-medium rounded-lg transition-colors flex items-center gap-1.5"
                                >
                                    <Clock size={14} /> Snooze 30m
                                </button>
                                <button 
                                    onClick={() => onAction(idx, 'call_kid')}
                                    className="px-3 py-1.5 bg-blue-900/30 text-blue-300 border border-blue-800 hover:bg-blue-900/50 text-xs font-medium rounded-lg transition-colors flex items-center gap-1.5"
                                >
                                    <Phone size={14} /> Call Kid
                                </button>
                            </>
                        )}

                        {alert.recommended_action && (
                            <button className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white text-sm font-medium rounded-lg transition-colors">
                                {alert.recommended_action}
                            </button>
                        )}
                        <button 
                            onClick={() => onDismiss(idx)}
                            className="px-4 py-2 border border-slate-700 hover:bg-slate-800 text-slate-300 text-sm font-medium rounded-lg transition-colors flex items-center gap-2"
                        >
                            <Check size={16} /> Acknowledge
                        </button>
                    </div>
                </div>
            </div>
        ))}
      </div>
    </div>
  );
};

export default AlertsView;