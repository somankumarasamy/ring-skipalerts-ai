
import React, { useState } from 'react';
import { Play, Upload, Loader2, Calendar, Film, Clock, CheckCircle, Video, ChevronDown, ChevronRight, PlayCircle, MonitorPlay, Timer, Cloud, Lock } from 'lucide-react';
import { DEMO_CLIPS } from '../simulation/demoClips';
import { MOCK_SCENARIOS } from '../simulation/mockScenarios';
import { Scenario, SimulationContext, DemoClip } from '../types';
import { GCS_BASE_URL } from '../constants';

interface SimulationPanelProps {
  onRunScenario: (scenario: Scenario) => void;
  onCustomImage: (file: File) => void;
  onInjectVideo: (fileOrUrl: File | string, context: SimulationContext) => void;
  isProcessing: boolean;
  processingStatus?: string;
  isPrivacyMode?: boolean;
  onSwitchToCloud?: () => void;
}

const SimulationPanel: React.FC<SimulationPanelProps> = ({ 
  onRunScenario, 
  onCustomImage, 
  onInjectVideo,
  isProcessing,
  processingStatus,
  isPrivacyMode,
  onSwitchToCloud
}) => {
  const [activeScenarioId, setActiveScenarioId] = useState<string | null>(null);
  const [activeClipId, setActiveClipId] = useState<string | null>(null); 
  
  // Video Injection State
  const [simDay, setSimDay] = useState<string>('Friday');
  const [simTime, setSimTime] = useState<string>('08:00');
  const [simDuration, setSimDuration] = useState<string>('Just started'); 

  const [videoFile, setVideoFile] = useState<File | null>(null);
  
  // DEFAULT COLLAPSED
  const [openCategory, setOpenCategory] = useState<string | null>(null);

  const handleScenarioClick = (scenario: Scenario) => {
    setActiveScenarioId(scenario.id);
    setActiveClipId(null);
    onRunScenario(scenario);
  };

  const handleVideoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
      if (e.target.files && e.target.files[0]) {
          const file = e.target.files[0];
          setVideoFile(file);
          setActiveClipId('manual_upload');
          setActiveScenarioId(null);
          // Auto-inject immediately
          onInjectVideo(file, {
              isActive: true,
              dayOfWeek: simDay,
              timeOfDay: simTime,
              simulatedDuration: simDuration
          });
      }
  };

  const handleDemoClipClick = (clip: DemoClip) => {
      // Use the static path from public folder
      const videoPath = `${GCS_BASE_URL}/videos/${clip.filename}`;
      setActiveClipId(clip.id);
      setActiveScenarioId(null);
      onInjectVideo(videoPath, clip.context);
  };

  const updateVideoContext = (newDay: string, newTime: string, newDuration: string) => {
      setSimDay(newDay);
      setSimTime(newTime);
      setSimDuration(newDuration);
      
      // If video is already loaded, update context immediately
      if (videoFile) {
           onInjectVideo(videoFile, {
              isActive: true,
              dayOfWeek: newDay,
              timeOfDay: newTime,
              simulatedDuration: newDuration
          });
      }
  };

  // Group clips by category
  const groupedClips = DEMO_CLIPS.reduce((acc, clip) => {
      if (!acc[clip.category]) acc[clip.category] = [];
      acc[clip.category].push(clip);
      return acc;
  }, {} as Record<string, DemoClip[]>);

  const getClipRuntimeLabel = (clip: DemoClip): string | null => {
      if (clip.category === 'Garage') return '40 seconds simulation';
      if (clip.category === 'Trash' || clip.category === 'Mail' || clip.category === 'Kids') return '30 seconds simulation';
      if (clip.id.startsWith('lawn_')) return '30 seconds simulation';
      return null;
  };

  return (
    <div className="h-full flex flex-col bg-slate-900 border-r border-slate-800 w-80 shrink-0">
      <div className="p-4 border-b border-slate-800">
        <h2 className="text-lg font-bold text-white flex items-center gap-2">
          <MonitorPlay size={20} className="text-blue-500" /> Simulator
        </h2>
        <p className="text-sm text-slate-400 mt-1">Inject events to test agent reasoning.</p>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-6 flex flex-col">
        
        {isPrivacyMode ? (
            <div className="bg-slate-950/50 p-6 rounded-xl border border-slate-800 flex flex-col items-center text-center space-y-4 my-auto">
                <div className="p-3 bg-slate-800 rounded-full border border-slate-700">
                    <Lock size={24} className="text-slate-400" />
                </div>
                <h3 className="text-white font-semibold">Simulator Disabled</h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                    Simulator is disabled for privacy mode as it is limited due to hardware capabilities required for Gemini Nano. 
                    This demo only leverages Gemini Pro 3 capabilities.
                </p>
                <button 
                    onClick={onSwitchToCloud}
                    className="flex items-center gap-2 bg-blue-600 hover:bg-blue-500 text-white px-4 py-2 rounded-lg text-xs font-bold transition-colors shadow-lg w-full justify-center"
                >
                    <Cloud size={14} /> Switch to Cloud Mode
                </button>
            </div>
        ) : (
            <>
                {/* SECTION 1: JUDGES DEMO GALLERY (Grouped) */}
                <div>
                    <h3 className="text-xs font-bold text-emerald-400 uppercase tracking-wider mb-3 flex items-center gap-2">
                        <Video size={12}/> Judges' Demo Gallery
                    </h3>
                    <div className="space-y-3">
                        {Object.entries(groupedClips).map(([category, clips]) => (
                            <div key={category} className={`border rounded-xl overflow-hidden transition-colors ${openCategory === category ? 'border-emerald-500/30 bg-slate-900' : 'border-slate-800 bg-slate-900/50'}`}>
                                <button 
                                    onClick={() => setOpenCategory(openCategory === category ? null : category)}
                                    className="w-full flex items-center justify-between p-3 hover:bg-slate-800 transition-colors"
                                >
                                    <span className="text-sm font-bold text-slate-200 flex items-center gap-2">
                                        {openCategory === category ? <ChevronDown size={14} className="text-emerald-500"/> : <ChevronRight size={14}/>}
                                        {category} Test Suite
                                    </span>
                                    <span className="text-[10px] bg-slate-950 px-2 py-0.5 rounded-full text-slate-400 border border-slate-800 font-mono">
                                        {clips.length} Steps
                                    </span>
                                </button>
                                
                                {openCategory === category && (
                                    <div className="p-2 space-y-1 bg-slate-950/30 border-t border-slate-800">
                                        {clips.map((clip, idx) => {
                                            const isActive = activeClipId === clip.id;
                                            return (
                                                <button
                                                    key={clip.id}
                                                    disabled={isProcessing && !isActive} 
                                                    onClick={() => handleDemoClipClick(clip)}
                                                    className={`w-full text-left p-2.5 rounded-lg border transition-all group flex items-start gap-3 relative overflow-hidden ${
                                                        isActive 
                                                        ? 'bg-emerald-900/20 border-emerald-500/50 shadow-[0_0_15px_rgba(16,185,129,0.1)]' 
                                                        : 'bg-transparent border-transparent hover:bg-slate-800 hover:border-slate-700'
                                                    }`}
                                                >
                                                    {/* Sequence Number */}
                                                    <div className={`flex flex-col items-center justify-center w-6 shrink-0 mt-0.5 ${isActive ? 'text-emerald-400' : 'text-slate-600'}`}>
                                                        <span className="text-[10px] font-mono font-bold">0{idx + 1}</span>
                                                        <div className={`h-full w-px my-1 ${idx === clips.length - 1 ? 'bg-transparent' : isActive ? 'bg-emerald-500/30' : 'bg-slate-800'}`} />
                                                    </div>

                                                    <div className="flex-1 min-w-0">
                                                        <div className="flex justify-between items-start">
                                                            <div className={`text-xs font-semibold transition-colors ${isActive ? 'text-emerald-300' : 'text-slate-300 group-hover:text-white'}`}>
                                                                {clip.title}
                                                            </div>
                                                            {isActive && (
                                                                <span className="text-[9px] font-bold text-emerald-400 animate-pulse uppercase tracking-wider flex items-center gap-1">
                                                                    Running <Loader2 size={8} className="animate-spin"/>
                                                                </span>
                                                            )}
                                                        </div>
                                                        <div className="text-[10px] text-slate-500 mt-0.5 leading-tight truncate">
                                                            {clip.description}
                                                        </div>
                                                        <div className="mt-1.5 flex items-center gap-2">
                                                            <span className={`text-[9px] px-1.5 py-0.5 rounded border ${
                                                                isActive 
                                                                ? 'bg-emerald-950 text-emerald-400 border-emerald-900' 
                                                                : 'bg-slate-900 text-slate-500 border-slate-800'
                                                            }`}>
                                                                {clip.context.dayOfWeek} | {clip.context.timeOfDay}
                                                                {clip.context.simulatedDuration ? ` | ${clip.context.simulatedDuration}` : ''}
                                                            </span>
                                                            {getClipRuntimeLabel(clip) && (
                                                                <span className="text-[9px] px-1.5 py-0.5 rounded border bg-emerald-900/30 text-emerald-300 border-emerald-700/50">
                                                                    {getClipRuntimeLabel(clip)}
                                                                </span>
                                                            )}
                                                        </div>
                                                    </div>

                                                    {/* Play Icon */}
                                                    {!isActive && (
                                                        <div className="mt-2 text-slate-600 group-hover:text-emerald-400 opacity-0 group-hover:opacity-100 transition-all">
                                                            <PlayCircle size={16} />
                                                        </div>
                                                    )}
                                                </button>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>
                </div>

                {/* SECTION 2: SCENARIOS */}
                <div className="space-y-2">
                    <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Static Scenarios(no Videos required)</h3>
                    {MOCK_SCENARIOS.map((scenario) => (
                        <button
                            key={scenario.id}
                            disabled={isProcessing}
                            onClick={() => handleScenarioClick(scenario)}
                            className={`w-full text-left p-3 rounded-lg border transition-all group relative overflow-hidden ${
                                activeScenarioId === scenario.id 
                                    ? 'bg-blue-900/20 border-blue-500/50' 
                                    : 'bg-slate-800 border-slate-700 hover:border-slate-500'
                            }`}
                        >
                            <div className="flex items-start justify-between">
                                <div>
                                    <div className="font-medium text-slate-200 text-sm group-hover:text-blue-300 transition-colors flex items-center gap-2">
                                        {scenario.mockData.context?.is_holiday && <Calendar size={14} className="text-amber-400"/>}
                                        {scenario.name}
                                    </div>
                                    <div className="text-xs text-slate-400 mt-1 leading-relaxed">
                                        {scenario.description}
                                    </div>
                                </div>
                            </div>
                            {activeScenarioId === scenario.id && isProcessing && (
                                <div className="absolute inset-0 bg-slate-900/80 flex flex-col items-center justify-center backdrop-blur-[1px] p-2 text-center">
                                    <Loader2 className="animate-spin text-blue-500 mb-2" />
                                    <span className="text-[10px] font-mono text-blue-300 animate-pulse">
                                        {processingStatus || 'Processing...'}
                                    </span>
                                </div>
                            )}
                        </button>
                    ))}
                </div>

                {/* SECTION 3: MANUAL VIDEO UPLOAD (Moved to bottom) */}
                <div className="bg-slate-950/50 p-3 rounded-xl border border-blue-900/30 mt-auto">
                    <h3 className="text-xs font-bold text-blue-400 uppercase tracking-wider mb-3 flex items-center gap-2">
                        <Upload size={12}/> Manual Upload
                    </h3>
                    
                    <div className="space-y-3 mb-4">
                        <div className="grid grid-cols-2 gap-2">
                            <div className="space-y-1">
                                <label className="text-[10px] text-slate-500 uppercase font-semibold">Simulated Day</label>
                                <select 
                                    className="w-full bg-slate-800 text-xs text-white p-2 rounded border border-slate-700 outline-none"
                                    value={simDay}
                                    onChange={(e) => updateVideoContext(e.target.value, simTime, simDuration)}
                                >
                                    {['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].map(d => (
                                        <option key={d} value={d}>{d}</option>
                                    ))}
                                </select>
                            </div>
                            <div className="space-y-1">
                                <label className="text-[10px] text-slate-500 uppercase font-semibold">Simulated Time</label>
                                <input 
                                    type="time" 
                                    className="w-full bg-slate-800 text-xs text-white p-2 rounded border border-slate-700 outline-none"
                                    value={simTime}
                                    onChange={(e) => updateVideoContext(simDay, e.target.value, simDuration)}
                                />
                            </div>
                            {/* Duration Field */}
                            <div className="space-y-1 col-span-2">
                                <label className="text-[10px] text-slate-500 uppercase font-semibold flex items-center gap-1">
                                <Timer size={10} /> State Duration (Time Warp)
                                </label>
                                <select 
                                    className="w-full bg-slate-800 text-xs text-white p-2 rounded border border-slate-700 outline-none"
                                    value={simDuration}
                                    onChange={(e) => updateVideoContext(simDay, simTime, e.target.value)}
                                >
                                    <option value="Just started">Just started (Real-time)</option>
                                    <option value="15 minutes">15 Minutes</option>
                                    <option value="1 hour">1 Hour</option>
                                    <option value="4 hours">4 Hours</option>
                                    <option value="1 day">1 Day</option>
                                    <option value="3 days">3 Days</option>
                                    <option value="4 days">4 Days</option>
                                </select>
                                <p className="text-[9px] text-slate-500 italic">Simulate how long this state has been active.</p>
                            </div>
                        </div>
                    </div>

                    <label className={`flex flex-col items-center justify-center w-full h-24 border-2 border-dashed rounded-lg cursor-pointer transition-colors relative ${videoFile ? 'border-green-500/50 bg-green-900/10' : 'border-slate-700 hover:border-blue-500/50 hover:border-slate-500 hover:bg-slate-800'}`}>
                        <div className="flex flex-col items-center justify-center pt-2 pb-3">
                            {videoFile ? (
                                <>
                                    <CheckCircle className="w-6 h-6 text-green-500 mb-1" />
                                    <p className="text-xs text-green-300 font-medium truncate max-w-[180px]">{videoFile.name}</p>
                                    <p className="text-[10px] text-green-500/70">Playing & Analyzing...</p>
                                </>
                            ) : (
                                <>
                                    <Film className="w-6 h-6 text-blue-400 mb-2" />
                                    <p className="text-xs text-slate-400 font-medium">Select Video File</p>
                                </>
                            )}
                        </div>
                        <input type="file" className="hidden" accept="video/*" onChange={handleVideoUpload} />
                    </label>
                </div>
            </>
        )}
      </div>
    </div>
  );
};

export default SimulationPanel;
