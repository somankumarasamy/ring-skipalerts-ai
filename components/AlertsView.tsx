
import React from 'react';
import { OrchestratorOutput } from '../types';
import AlertBadge from './AlertBadge';
import { Check, X, ExternalLink, Globe, Phone, Clock, UserCheck, Shield, Zap } from 'lucide-react';

interface AlertsViewProps {
  alerts: OrchestratorOutput[];
  onDismiss: (index: number) => void;
  onAction?: (index: number, action: string) => void;
  onClearAll?: () => void;
}

const AlertsView: React.FC<AlertsViewProps> = ({ alerts, onDismiss, onAction, onClearAll }) => {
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
      <div className="flex justify-between items-end">
        <div>
            <h2 className="text-2xl font-bold text-white">Alert History</h2>
            <p className="text-slate-400">Timeline of routine deviations and system notifications</p>
        </div>
        <div className="flex items-center gap-2">
            {onClearAll && (
                <button
                    onClick={onClearAll}
                    className="text-xs text-red-300 bg-red-900/20 hover:bg-red-900/40 px-3 py-1.5 rounded-lg border border-red-800/60 transition-colors"
                >
                    Clear Alerts
                </button>
            )}
            <div className="text-xs text-slate-500 flex items-center gap-2 bg-slate-900 px-3 py-1.5 rounded-lg border border-slate-800">
                <Shield size={12} className="text-emerald-500" /> Privacy Protected
            </div>
        </div>
      </div>

      <div className="space-y-4">
        {alerts.map((alert, idx) => (
            <div key={idx} className="bg-slate-900 border border-slate-800 rounded-xl p-6 flex gap-6 hover:border-slate-700 transition-colors relative overflow-hidden">
                {alert.is_local && (
                    <div className="absolute top-0 right-0 px-2 py-0.5 bg-emerald-900/50 text-emerald-400 text-[10px] font-bold border-l border-b border-emerald-800">
                        LOCAL NANO
                    </div>
                )}
                <div className="shrink-0 pt-1">
                    <AlertBadge urgency={alert.urgency} />
                </div>
                <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                        <h3 className="text-lg font-semibold text-slate-200">
                            {alert.message?.title || `${(alert.urgency || 'System').toUpperCase()} Alert`}
                        </h3>
                    </div>
                    <p className="text-slate-400 text-sm leading-relaxed mb-3">
                        {alert.message?.body || alert.reasoning || "Routine irregularity detected."}
                    </p>
                    
                    {alert.reasoning && (
                        <div className="bg-slate-950/50 p-4 rounded-lg text-[11px] font-mono text-indigo-200/80 border border-indigo-900/30 mb-4 leading-relaxed relative">
                            <div className="absolute top-2 right-2 flex items-center gap-1 text-[9px] text-indigo-400 font-bold uppercase tracking-wider">
                                <Zap size={10} /> Chain of Thought
                            </div>
                            {alert.reasoning}
                        </div>
                    )}
                    
                    {/* Google Search Grounding Sources - MANDATORY UI */}
                    {alert.grounding_urls && alert.grounding_urls.length > 0 && (
                        <div className="mb-4 pt-4 border-t border-slate-800">
                            <h4 className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-2 flex items-center gap-1">
                                <Globe size={10} /> Evidence Grounding (Google Search)
                            </h4>
                            <div className="flex flex-wrap gap-2">
                                {alert.grounding_urls.map((url, i) => {
                                    let hostname = url;
                                    try {
                                        hostname = new URL(url).hostname;
                                    } catch (e) {
                                        // Fallback if URL is invalid/malformed
                                        return null;
                                    }
                                    return (
                                        <a 
                                            key={i} 
                                            href={url} 
                                            target="_blank" 
                                            rel="noopener noreferrer"
                                            className="text-[11px] text-blue-400 hover:text-blue-300 hover:underline flex items-center gap-1.5 bg-blue-900/10 px-2.5 py-1.5 rounded-lg border border-blue-900/30 transition-colors"
                                        >
                                            <ExternalLink size={10} />
                                            {hostname}
                                        </a>
                                    );
                                })}
                            </div>
                        </div>
                    )}

                    <div className="flex flex-wrap items-center gap-3">
                        {alert.category === 'kids' && alert.urgency === 'critical' && onAction && (
                            <>
                                <button onClick={() => onAction(idx, 'mark_ok')} className="px-3 py-1.5 bg-emerald-900/30 text-emerald-300 border border-emerald-800 hover:bg-emerald-900/50 text-xs font-medium rounded-lg transition-colors flex items-center gap-1.5">
                                    <UserCheck size={14} /> Mark OK
                                </button>
                                <button onClick={() => onAction(idx, 'call_kid')} className="px-3 py-1.5 bg-blue-900/30 text-blue-300 border border-blue-800 hover:bg-blue-900/50 text-xs font-medium rounded-lg transition-colors flex items-center gap-1.5">
                                    <Phone size={14} /> Call Kid
                                </button>
                            </>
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
