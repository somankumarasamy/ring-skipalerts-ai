
import React from 'react';
import { LayoutDashboard, Terminal, Webcam, Power, Cpu, Film, Shield, Zap, Lock } from 'lucide-react';
import CameraCard from './CameraCard';
import SensorCard from './SensorCard';
import LiveCameraFeed from './LiveCameraFeed';
import { CameraConfig, SystemLog } from '../types';
import { IS_DEMO_MODE, DEMO_INTERVAL_MS, PROD_INTERVAL_MS } from '../constants';

interface LiveMonitorProps {
  cameras: CameraConfig[];
  logs: SystemLog[];
  isWebcamMode: boolean;
  isMonitoring: boolean;
  onToggleWebcam: () => void;
  onClearVideo: () => void;
  onSourceError?: (message: string) => void;
  onToggleMonitoring: () => void;
  onFrameCaptured: (base64: string) => void;
  logsEndRef: React.RefObject<HTMLDivElement>;
  videoSrc?: string | null;
  isPrivacyMode?: boolean;
}

const LiveMonitor: React.FC<LiveMonitorProps> = ({
  cameras,
  logs,
  isWebcamMode,
  isMonitoring,
  onToggleWebcam,
  onClearVideo,
  onSourceError,
  onToggleMonitoring,
  onFrameCaptured,
  logsEndRef,
  videoSrc,
  isPrivacyMode
}) => {
  const hasInjectedVideo = Boolean(videoSrc);
  const hasConnectedSource = isWebcamMode || hasInjectedVideo;

  return (
    <div className="p-6 grid grid-cols-1 lg:grid-cols-3 gap-6 h-full overflow-hidden">
        <div className="lg:col-span-2 space-y-4 flex flex-col h-full overflow-y-auto pr-2">
            <div className="flex items-center justify-between shrink-0">
                <h2 className="text-lg font-semibold flex items-center gap-2 text-slate-200">
                    <LayoutDashboard size={18} className="text-blue-400"/> Live Feeds
                </h2>
                
                <div className="flex items-center gap-2">
                    {hasConnectedSource && (
                        <button
                            onClick={onToggleMonitoring}
                            disabled={isPrivacyMode}
                            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                                isPrivacyMode
                                    ? 'bg-slate-800 border-slate-700 text-slate-500 cursor-not-allowed opacity-50'
                                    : isMonitoring 
                                        ? 'bg-red-900/30 border-red-500/50 text-red-300 hover:bg-red-900/50' 
                                        : 'bg-green-900/30 border-green-500/50 text-green-300 hover:bg-green-900/50'
                            }`}
                        >
                            <Power size={14} />
                            {isMonitoring ? 'Stop Monitoring' : 'Start Monitoring'}
                        </button>
                    )}
                    <button 
                        onClick={hasInjectedVideo ? onClearVideo : onToggleWebcam}
                        disabled={isPrivacyMode}
                        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                            isPrivacyMode
                                ? 'bg-slate-800 border-slate-700 text-slate-500 cursor-not-allowed'
                                : hasConnectedSource
                                    ? 'bg-blue-600 border-blue-500 text-white' 
                                    : 'bg-slate-800 border-slate-700 text-slate-300 hover:border-slate-500'
                        }`}
                    >
                        {isPrivacyMode ? <Lock size={14} /> : (videoSrc ? <Film size={14} /> : <Webcam size={14} />)}
                        {isPrivacyMode ? 'Source Locked' : (hasConnectedSource ? (videoSrc ? 'Disable Video' : 'Disable Webcam') : 'Connect Source')}
                    </button>
                </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
                <div className="aspect-video relative">
                    {isPrivacyMode && (
                        <div className="absolute inset-0 z-20 bg-slate-950/80 backdrop-blur-[1px] flex flex-col items-center justify-center border border-slate-800 rounded-xl">
                            <Lock size={32} className="text-slate-600 mb-2" />
                            <span className="text-xs text-slate-400 font-mono">CAMERA DISABLED (PRIVACY)</span>
                        </div>
                    )}
                    {hasConnectedSource ? (
                        <LiveCameraFeed 
                            isMonitoring={isMonitoring && !isPrivacyMode}
                            captureIntervalMs={IS_DEMO_MODE ? DEMO_INTERVAL_MS : PROD_INTERVAL_MS} 
                            onFrameCaptured={onFrameCaptured}
                            videoSrc={videoSrc}
                            onSourceError={onSourceError}
                        />
                    ) : (
                        <CameraCard camera={cameras[0]} />
                    )}
                </div>
                {cameras.slice(1).map(cam => (
                    <div key={cam.id} className="aspect-video">
                        <CameraCard camera={cam} />
                    </div>
                ))}
            </div>
        </div>

        <div className="space-y-6 flex flex-col h-full overflow-hidden">
                <div className="shrink-0">
                    <h2 className="text-lg font-semibold flex items-center gap-2 mb-4 text-slate-200">
                        <Cpu size={18} className="text-indigo-400"/> Active Sensors
                    </h2>
                    <div className="space-y-3">
                        <SensorCard sensorId="S1" name="Living Room Presence" location="Living Room" recentEvents={[]} />
                        <SensorCard sensorId="S2" name="Kitchen Presence" location="Kitchen" recentEvents={[]} />
                    </div>
                </div>

                <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden flex flex-col flex-1 min-h-0">
                <div className="px-4 py-3 border-b border-slate-800 bg-slate-900 flex items-center justify-between">
                    <span className="text-xs font-mono font-semibold text-slate-400 flex items-center gap-2">
                        <Terminal size={14}/> AGENT LOGS
                    </span>
                    <span className="text-[10px] text-slate-600">REAL-TIME</span>
                </div>
                <div className="flex-1 overflow-y-auto p-4 space-y-3 font-mono text-xs">
                    {logs.length === 0 && (
                        <div className="text-slate-600 text-center mt-10 italic">System ready. Waiting for input...</div>
                    )}
                    {logs.map((log) => (
                        <div key={log.id} className={`flex gap-2 animate-in fade-in duration-300 items-start ${log.is_local ? 'opacity-80' : ''}`}>
                            <span className="text-slate-600 shrink-0 mt-0.5">[{log.timestamp}]</span>
                            <div className="flex-1 min-w-0">
                                <span className={`font-bold uppercase tracking-wider text-[10px] mr-2 px-1.5 py-0.5 rounded inline-block mb-1
                                    ${log.type === 'vision' ? 'bg-purple-900/50 text-purple-400' : ''}
                                    ${log.type === 'sensor' ? 'bg-indigo-900/50 text-indigo-400' : ''}
                                    ${log.type === 'orchestrator' ? 'bg-blue-900/50 text-blue-400' : ''}
                                    ${log.type === 'edge' ? 'bg-emerald-900/50 text-emerald-400 border border-emerald-800' : ''}
                                    ${log.type === 'system' ? 'bg-slate-800 text-slate-400' : ''}
                                `}>
                                    {log.is_local ? <Shield size={8} className="inline mr-1"/> : null}
                                    {log.type}
                                </span>
                                <div className={`text-slate-300 break-words ${log.is_local ? 'italic' : ''}`}>{log.message}</div>
                                
                                {log.details && log.type === 'orchestrator' && log.details.reasoning && (
                                    <div className="mt-1 pl-2 border-l-2 border-blue-500/30 text-slate-500 text-[10px] leading-relaxed">
                                        <Zap size={10} className="inline mr-1 text-yellow-500/50"/>
                                        {log.details.reasoning}
                                    </div>
                                )}
                            </div>
                        </div>
                    ))}
                    <div ref={logsEndRef} />
                </div>
                </div>
        </div>
    </div>
  );
};

export default LiveMonitor;
