
import React, { useState, useEffect, useRef } from 'react';
import { 
  ShieldCheck, 
  Trash2, 
  Activity, 
  List, 
  Radio,
  BrainCircuit,
  Zap,
  Cloud,
  Cpu,
  Info,
  LogOut
} from 'lucide-react';
import { INITIAL_CAMERAS, generateRoutines, IS_DEMO_MODE } from '../constants';
import { OrchestratorOutput, SystemLog, Scenario, Routine, UserProfile, VisionAgentOutput, SimulationContext, AgentMemory, ExecutionState } from '../types';
import { runVisionAgent, runSensorAgent, runMissedItEngine, hasSignificantVisualChange } from '../services/missedItEngine';
import SimulationPanel from './SimulationPanel';
import RoutinesView from './RoutinesView';
import AlertsView from './AlertsView';
import LiveMonitor from './LiveMonitor';
import OnboardingWizard from './OnboardingWizard';
import NotificationToast, { SimulatedNotification } from './NotificationToast';

type ActiveTab = 'routines' | 'alerts' | 'live';

interface DashboardProps {
  onLogout?: () => void | Promise<void>;
}

const Dashboard: React.FC<DashboardProps> = ({ onLogout }) => {
  const LOG_STATIC_VISION_OUTPUTS = false;
  const ALERT_COOLDOWN_MS_BY_CATEGORY: Record<string, number> = {
    kids: 10 * 60 * 1000,
    elderly: 10 * 60 * 1000,
    security: 5 * 60 * 1000,
    pets: 5 * 60 * 1000,
    trash: 30 * 60 * 1000,
    deliveries: 30 * 60 * 1000,
    maintenance: 60 * 60 * 1000,
    vehicles: 60 * 60 * 1000,
    utilities: 60 * 60 * 1000,
    automation: 60 * 60 * 1000
  };
  const DEFAULT_ALERT_COOLDOWN_MS = 10 * 60 * 1000;
  const [userProfile, setUserProfile] = useState<UserProfile | null>(() => {
    const saved = localStorage.getItem('skipAlert_profile');
    return saved ? JSON.parse(saved) : null;
  });

  const [activeTab, setActiveTab] = useState<ActiveTab>('routines');
  const [cameras] = useState(INITIAL_CAMERAS);
  const [isPrivacyMode, setIsPrivacyMode] = useState(false); 
  
  const [routines, setRoutines] = useState<Routine[]>(() => {
    const saved = localStorage.getItem('skipAlert_routines');
    return saved ? JSON.parse(saved) : [];
  });

  const [logs, setLogs] = useState<SystemLog[]>(() => {
    const saved = localStorage.getItem('skipAlert_logs');
    return saved ? JSON.parse(saved) : [];
  });
  
  const [alerts, setAlerts] = useState<OrchestratorOutput[]>(() => {
    const saved = localStorage.getItem('skipAlert_alerts');
    if (!saved) return [];
    try {
        return JSON.parse(saved).filter((a: OrchestratorOutput) => 
            !a.message?.title?.includes('API Quota') && 
            !a.message?.title?.includes('API Error')
        );
    } catch (e) { return []; }
  });
  
  const [agentMemory, setAgentMemory] = useState<AgentMemory | undefined>(undefined);
  const [executionState, setExecutionState] = useState<ExecutionState | undefined>(undefined);
  const [simulatedNotifications, setSimulatedNotifications] = useState<SimulatedNotification[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [processingStatus, setProcessingStatus] = useState<string>('');
  const [processingStartTime, setProcessingStartTime] = useState<number>(0);
  
  const [isWebcamMode, setIsWebcamMode] = useState(false);
  const [isMonitoring, setIsMonitoring] = useState(false);
  
  const [injectedVideoUrl, setInjectedVideoUrl] = useState<string | null>(null);
  const [simulationContext, setSimulationContext] = useState<SimulationContext | null>(null);
  const injectedVideoObjectUrlRef = useRef<string | null>(null);
  const recentAlertSignaturesRef = useRef<Record<string, number>>({});

  const lastVisionOutputRef = useRef<VisionAgentOutput | null>(null);
  const lastOrchestratorRunRef = useRef<number>(0);
  const ORCHESTRATOR_FORCE_INTERVAL_MS = IS_DEMO_MODE ? (5 * 60 * 1000) : (15 * 60 * 1000);
  
  const logsEndRef = useRef<HTMLDivElement>(null);

  // Timer Effect for Processing Status
  useEffect(() => {
    let interval: any;
    if (isProcessing && processingStartTime > 0) {
        interval = setInterval(() => {
            const elapsed = Math.floor((Date.now() - processingStartTime) / 1000);
            if (processingStatus.includes('Reasoning')) {
                setProcessingStatus(`Reasoning (Gemini 3 Pro)... ${elapsed}s`);
            } else if (processingStatus.includes('Simulating')) {
                setProcessingStatus(`Simulating Agents... ${elapsed}s`);
            }
        }, 1000);
    }
    return () => clearInterval(interval);
  }, [isProcessing, processingStartTime, processingStatus]);

  useEffect(() => { localStorage.setItem('skipAlert_logs', JSON.stringify(logs)); }, [logs]);
  useEffect(() => { localStorage.setItem('skipAlert_alerts', JSON.stringify(alerts)); }, [alerts]);
  useEffect(() => { localStorage.setItem('skipAlert_routines', JSON.stringify(routines)); }, [routines]);
  useEffect(() => { if (userProfile) localStorage.setItem('skipAlert_profile', JSON.stringify(userProfile)); }, [userProfile]);
  useEffect(() => { if (activeTab === 'live') logsEndRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [logs, activeTab]);
  useEffect(() => {
    return () => {
      if (injectedVideoObjectUrlRef.current) {
        URL.revokeObjectURL(injectedVideoObjectUrlRef.current);
        injectedVideoObjectUrlRef.current = null;
      }
    };
  }, []);

  const addLog = (type: SystemLog['type'], message: string, details?: any, isLocal?: boolean) => {
    setLogs(prev => [...prev, {
      id: Math.random().toString(36).substr(2, 9),
      timestamp: new Date().toLocaleTimeString(),
      type,
      message,
      details,
      is_local: isLocal
    }]);
  };

  const handleOnboardingComplete = (profile: UserProfile) => {
    setUserProfile(profile);
    setRoutines(generateRoutines(profile));
    addLog('system', 'System configured with new user profile.');
  };

  const clearAlertSuppression = () => {
    recentAlertSignaturesRef.current = {};
  };

  const buildAlertSignature = (decision: OrchestratorOutput): string => {
    const category = String(decision.category || 'uncategorized').toLowerCase();
    const urgency = String(decision.urgency || 'low').toLowerCase();
    const routineIds = (decision.routine_updates || [])
      .map((update) => update.routine_id)
      .filter(Boolean)
      .sort()
      .join('|');
    const title = String(decision.message?.title || '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, ' ')
      .trim();
    const body = String(decision.message?.body || '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, ' ')
      .trim()
      .slice(0, 80);

    return `${category}::${urgency}::${routineIds || title || body || 'generic'}`;
  };

  const shouldSuppressAlert = (decision: OrchestratorOutput): { suppress: boolean; signature: string; ttlMs: number } => {
    const now = Date.now();
    const signature = buildAlertSignature(decision);
    const category = String(decision.category || '').toLowerCase();
    const ttlMs = ALERT_COOLDOWN_MS_BY_CATEGORY[category] || DEFAULT_ALERT_COOLDOWN_MS;
    const previousTimestamp = recentAlertSignaturesRef.current[signature];

    if (previousTimestamp && (now - previousTimestamp) < ttlMs) {
      return { suppress: true, signature, ttlMs };
    }

    recentAlertSignaturesRef.current[signature] = now;
    return { suppress: false, signature, ttlMs };
  };

  const handleReset = () => {
    if (confirm('Clear all history, routines, and user profile? This will reload the application.')) {
      // Clear state immediately to prevent race conditions with useEffects
      setUserProfile(null);
      setRoutines([]);
      setAlerts([]);
      setLogs([]);
      clearAlertSuppression();
      
      setTimeout(() => {
          localStorage.clear();
          window.location.reload();
      }, 50);
    }
  };

  const handleDismissAlert = (index: number) => {
      setAlerts(prev => prev.filter((_, i) => i !== index));
  };

  const handleClearAllAlerts = () => {
      setAlerts([]);
      addLog('system', 'All alerts cleared by user.');
  };

  const handleDismissNotification = (id: string) => {
    setSimulatedNotifications(prev => prev.filter(n => n.id !== id));
  };
  
  const handleAlertAction = (index: number, action: string) => {
      const alert = alerts[index];
      addLog('system', `User Action on Alert: ${action}`, { alertId: index });
      if (action === 'mark_ok') handleDismissAlert(index);
      else if (action === 'snooze_30') handleDismissAlert(index);
  };

  const dispatchSimulatedNotifications = (alert: OrchestratorOutput, profile: UserProfile) => {
      const { urgency, message } = alert;
      const config = profile.notifications;
      const safeTitle = message?.title || `${(urgency || 'System').toUpperCase()} Alert`;
      const safeBody = message?.body || alert.reasoning || "Anomaly detected.";
      const time = new Date().toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'});

      const urgencyLevels: Record<string, number> = { info: 0, low: 1, medium: 2, high: 3, critical: 4 };
      const currentLevel = urgencyLevels[urgency] || 0;

      // 1. PUSH (Always if enabled)
      if (config.enablePush) {
          setSimulatedNotifications(prev => [...prev, {
              id: Math.random().toString(), type: 'push', title: safeTitle, message: safeBody, timestamp: time
          }]);
          addLog('notification', `Sent Push: ${safeTitle}`);
      }

      // 2. SMS
      const smsThreshold = urgencyLevels[config.minUrgencyForSMS] || 2; // Default Medium
      if (config.enableSMS && currentLevel >= smsThreshold) {
           setSimulatedNotifications(prev => [...prev, {
              id: Math.random().toString(), type: 'sms', title: safeTitle, message: safeBody, timestamp: time
          }]);
          addLog('notification', `Sent SMS to ${config.phoneNumber}: ${safeTitle}`);
      }

      // 3. CALL - RESTRICTED LOGIC
      // Only critical alerts.
      // Only for security, kids, pets, or elderly.
      const allowedCallCategories = ['security', 'kids', 'pets', 'elderly'];
      const isCallCategory = alert.category ? allowedCallCategories.includes(alert.category.toLowerCase()) : false;
      const isCritical = urgency === 'critical';

      if (config.enableCalls && isCritical && isCallCategory) {
           setSimulatedNotifications(prev => [...prev, {
              id: Math.random().toString(), 
              type: 'call', 
              title: `Incoming Call: ${safeTitle}`, 
              message: `ESCALATION LEVEL 3: Unacknowledged Critical Alert. Initiating call...`, 
              timestamp: time
          }]);
          addLog('notification', `Initiated Critical Call to ${config.phoneNumber}`);
      }
  };

  const handleEngineDecision = (decision: OrchestratorOutput) => {
      if (!decision) return;
      if (decision.updated_execution_state) setExecutionState(decision.updated_execution_state);
      if (decision.decision === 'SKIPPED_NO_CHANGE') return;

      if (decision.routine_updates) {
          setRoutines(prev => prev.map(r => {
              const update = decision.routine_updates?.find(u => u.routine_id === r.id);
              return update ? { ...r, status: update.new_status, reason: update.reason, lastUpdated: 'Just now' } : r;
          }));
      }
      if (decision.updated_memory) setAgentMemory(decision.updated_memory);

      // ROBUST CHECK: Handle 'ALERT' or 'alert' or 'critical' strings
      const decisionStr = String(decision.decision).toUpperCase();
      const isAlert = decisionStr === 'ALERT' || decisionStr.includes('ALERT');

      if (isAlert) {
          const suppression = shouldSuppressAlert(decision);
          if (suppression.suppress) {
              addLog(
                  'system',
                  `Duplicate alert suppressed (${Math.ceil(suppression.ttlMs / 60000)}m cooldown): ${decision.message?.title || decision.category || 'alert'}`
              );
              return;
          }

          // Normalize for UI
          decision.decision = 'ALERT'; 
          
          setAlerts(prev => [decision, ...prev]);
          addLog('orchestrator', `ALERT: ${decision.message?.title}`, decision, decision.is_local);
          if (userProfile) dispatchSimulatedNotifications(decision, userProfile);
          if (['high', 'critical'].includes(decision.urgency)) setActiveTab('alerts');
      } else {
          // Robust logging for non-alert decisions
          const logTitle = decision.message?.title 
               ? decision.message.title 
               : typeof decision.decision === 'string' ? decision.decision : 'Engine processed event';
               
          addLog(
              decision.is_local ? 'edge' : 'orchestrator', 
              `Check Result: ${logTitle}`, 
              decision, 
              decision.is_local
          );
      }
  };

  const handleWebcamFrame = async (base64: string) => {
    if (isProcessing || !userProfile) return; 
    setIsProcessing(true);
    setProcessingStartTime(Date.now());
    setProcessingStatus(isPrivacyMode ? 'Edge processing...' : 'Analyzing live feed...');
    
    try {
        const visionOutput = await runVisionAgent(base64, undefined);
        addLog('vision', `Scanned: ${visionOutput.observations.length} objects found`, null, isPrivacyMode);

        const shouldRunEngine = !lastVisionOutputRef.current || hasSignificantVisualChange(lastVisionOutputRef.current, visionOutput) || (Date.now() - lastOrchestratorRunRef.current > ORCHESTRATOR_FORCE_INTERVAL_MS);
        lastVisionOutputRef.current = visionOutput;

        if (shouldRunEngine) {
            setProcessingStatus(isPrivacyMode ? 'Edge Gatekeeper check...' : 'Reasoning (Gemini 3 Pro)...');
            const context = {
                system_time: new Date().toISOString(),
                day_of_week: simulationContext?.isActive ? simulationContext.dayOfWeek : new Date().toLocaleDateString('en-US', { weekday: 'long' }),
                time_of_day: simulationContext?.isActive ? simulationContext.timeOfDay : new Date().toLocaleTimeString('en-US', { hour12: false, hour: '2-digit', minute: '2-digit' }),
                trigger: 'LIVE_FEED',
                state_duration_hint: simulationContext?.simulatedDuration
            };
            
            const decision = await runMissedItEngine(visionOutput, null, routines, userProfile, context, agentMemory, executionState, isPrivacyMode);
            handleEngineDecision(decision);
            lastOrchestratorRunRef.current = Date.now();
        }
    } catch (e: any) {
        addLog('system', `Error: ${e.message}`);
    } finally {
        setIsProcessing(false);
        setProcessingStatus('');
        setProcessingStartTime(0);
    }
  };

  const handleInjectVideo = (fileOrUrl: File | string, context: SimulationContext) => {
      if (typeof fileOrUrl === 'string') {
          if (injectedVideoObjectUrlRef.current) {
              URL.revokeObjectURL(injectedVideoObjectUrlRef.current);
              injectedVideoObjectUrlRef.current = null;
          }
          setInjectedVideoUrl(fileOrUrl);
      } else {
          if (injectedVideoObjectUrlRef.current) {
              URL.revokeObjectURL(injectedVideoObjectUrlRef.current);
          }
          const url = URL.createObjectURL(fileOrUrl);
          injectedVideoObjectUrlRef.current = url;
          setInjectedVideoUrl(url);
      }
      setSimulationContext(context);
      setActiveTab('live');
      setIsWebcamMode(false);
      setIsMonitoring(true);
      lastVisionOutputRef.current = null;
      lastOrchestratorRunRef.current = 0;
      clearAlertSuppression();
  };

  const handleToggleWebcamSource = () => {
      setIsWebcamMode((previous) => {
          const next = !previous;
          if (next) {
              setSimulationContext(null);
              setIsMonitoring(true);
          } else {
              setIsMonitoring(false);
          }
          return next;
      });
  };

  const handleClearInjectedVideo = () => {
      if (injectedVideoObjectUrlRef.current) {
          URL.revokeObjectURL(injectedVideoObjectUrlRef.current);
          injectedVideoObjectUrlRef.current = null;
      }
      setInjectedVideoUrl(null);
      setSimulationContext(null);
      setIsMonitoring(false);
      lastVisionOutputRef.current = null;
      lastOrchestratorRunRef.current = 0;
  };

  const handleLiveSourceError = (message: string) => {
      addLog('system', `Source Error: ${message}`);
      setIsMonitoring(false);
      setIsWebcamMode(false);
  };

  const handleRunScenario = async (scenario: Scenario) => {
    if (!userProfile) return;
    setIsProcessing(true);
    setProcessingStartTime(Date.now());
    setProcessingStatus('Simulating Agents...');
    clearAlertSuppression();
    try {
      const visionOutput = await runVisionAgent(undefined, scenario.mockData.vision?.description);
      if (LOG_STATIC_VISION_OUTPUTS) {
        console.log('[Static Scenario Vision Output]', scenario.id, visionOutput);
        addLog('vision', `Scenario vision output captured: ${scenario.name}`, visionOutput, isPrivacyMode);
      }
      const sensorOutput = scenario.mockData.sensor ? await runSensorAgent(scenario.mockData.sensor) : null;
      const decision = await runMissedItEngine(visionOutput, sensorOutput, routines, userProfile, { ...scenario.mockData.context, system_time: new Date().toISOString() }, agentMemory, executionState, isPrivacyMode);
      handleEngineDecision(decision);
    } catch (e: any) { addLog('system', `Scenario Error: ${e.message}`); }
    finally { setIsProcessing(false); setProcessingStatus(''); setProcessingStartTime(0); }
  };

  const TabButton: React.FC<{ id: ActiveTab; icon: React.ReactNode; label: string; count?: number }> = ({ id, icon, label, count }) => (
    <button
        onClick={() => setActiveTab(id)}
        className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors relative ${count !== undefined && count > 0 ? 'pr-8' : ''} ${
            activeTab === id ? 'bg-blue-600 text-white shadow-lg shadow-blue-500/20' : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
        }`}
    >
        {icon} {label}
        {count !== undefined && count > 0 && <span className="bg-red-500 text-white text-[10px] px-1.5 rounded-full absolute top-1 right-1 animate-pulse border border-slate-900">{count}</span>}
    </button>
  );

  // New Toggle Mode Logic with strict monitoring cleanup
  const toggleMode = (mode: 'cloud' | 'edge') => {
      if (mode === 'edge') {
          setIsPrivacyMode(true);
          // FORCE STOP MONITORING
          setIsMonitoring(false);
          setIsWebcamMode(false);
          addLog('system', 'Switching to Edge-Privacy Mode. Monitoring stopped.', null, true);
      } else {
          setIsPrivacyMode(false);
          addLog('system', 'Switching to Cloud Mode.');
      }
  };

  return (
    <div className="flex h-screen w-full bg-slate-950 text-slate-200 overflow-hidden relative">
      <NotificationToast notifications={simulatedNotifications} onDismiss={handleDismissNotification} />
      
      {/* Privacy Mode Overlay - Replaces the content when active */}
      {isPrivacyMode && (
          <div className="absolute top-16 left-80 right-0 z-30 bg-emerald-950/95 border-b border-emerald-500/30 text-emerald-100 px-6 py-4 flex items-center justify-center shadow-2xl backdrop-blur-md">
              <div className="max-w-4xl flex items-start gap-4 text-center md:text-left">
                  <div className="p-2 bg-emerald-900 rounded-lg shrink-0 border border-emerald-700">
                      <Cpu size={24} className="text-emerald-400" />
                  </div>
                  <div>
                    <h3 className="font-bold text-emerald-300 text-sm mb-1 uppercase tracking-wide">Edge Simulator Active(Roadmap)</h3>
                    <p className="text-sm leading-relaxed text-emerald-100/80">
                        To save cost and ensure privacy, our 'Edge Simulator' only wakes up the Pro Reasoning Brain when the visual scene changes. 
                        In a production Nest/IoT device, this 'Edge' layer would be Gemini Nano.
                    </p>
                  </div>
              </div>
          </div>
      )}

      <SimulationPanel 
        onRunScenario={handleRunScenario} 
        onCustomImage={() => {}} 
        onInjectVideo={handleInjectVideo} 
        isProcessing={isProcessing} 
        processingStatus={processingStatus}
        isPrivacyMode={isPrivacyMode}
        onSwitchToCloud={() => toggleMode('cloud')}
      />

      <div className="flex-1 flex flex-col h-full overflow-hidden">
        <header className="h-16 border-b border-slate-800 bg-slate-900/50 backdrop-blur flex items-center justify-between px-6 shrink-0 z-20">
          <div className="flex flex-col">
            <div className="flex items-center gap-2">
                <ShieldCheck className="text-blue-500" size={20} />
                <h1 className="text-xl font-bold tracking-tight text-white">SkipAlerts <span className="text-blue-500">AI</span></h1>
            </div>
            <div className="flex items-center gap-1.5 ml-7 mt-0.5">
                <BrainCircuit size={10} className="text-indigo-400" />
                <span className="text-[10px] font-mono text-indigo-400 uppercase tracking-widest">Powered by MissedIt Engine</span>
            </div>
          </div>

          <div className="flex items-center bg-slate-900/50 p-1 rounded-xl border border-slate-800">
             <TabButton id="routines" icon={<Activity size={16}/>} label="Routines" />
             <TabButton id="alerts" icon={<List size={16}/>} label="Alerts" count={alerts.length} />
             <TabButton id="live" icon={<Radio size={16}/>} label="Live Monitor" />
          </div>

          <div className="flex items-center gap-4">
             {/* Cloud vs Edge Toggle - Segmented Control Style */}
             <div className="flex bg-slate-800 rounded-lg p-1 border border-slate-700">
                <button 
                    onClick={() => toggleMode('cloud')}
                    className={`flex items-center gap-2 px-3 py-1.5 text-xs font-bold rounded-md transition-all ${
                        !isPrivacyMode 
                            ? 'bg-blue-600 text-white shadow-sm' 
                            : 'text-slate-400 hover:text-slate-200'
                    }`}
                >
                    <Cloud size={14} /> Cloud
                </button>
                <button 
                    onClick={() => toggleMode('edge')}
                    className={`flex items-center gap-2 px-3 py-1.5 text-xs font-bold rounded-md transition-all ${
                        isPrivacyMode 
                            ? 'bg-emerald-600 text-white shadow-sm' 
                            : 'text-slate-400 hover:text-slate-200'
                    }`}
                >
                    <Cpu size={14} /> Edge-Privacy (Roadmap)
                </button>
             </div>

             <button onClick={handleReset} className="text-slate-400 hover:text-red-400 transition-colors p-2 rounded-lg hover:bg-slate-800">
                <Trash2 size={16} />
             </button>
             {onLogout && (
                <button onClick={onLogout} className="flex items-center gap-1.5 text-slate-300 hover:text-white transition-colors px-3 py-1.5 rounded-lg hover:bg-slate-800 border border-slate-700 text-xs font-semibold">
                    <LogOut size={13} />
                    Logout
                </button>
             )}
          </div>
        </header>

        <div className="flex-1 overflow-y-auto bg-slate-950 relative">
            {activeTab === 'routines' && <RoutinesView routines={routines} onUpdateRoutine={() => {}} />}
            {activeTab === 'alerts' && (
                <AlertsView
                    alerts={alerts}
                    onDismiss={handleDismissAlert}
                    onAction={handleAlertAction}
                    onClearAll={handleClearAllAlerts}
                />
            )}
            {activeTab === 'live' && (
                <LiveMonitor 
                    cameras={cameras} 
                    logs={logs} 
                    isWebcamMode={isWebcamMode} 
                    isMonitoring={isMonitoring} 
                    onToggleWebcam={handleToggleWebcamSource}
                    onClearVideo={handleClearInjectedVideo}
                    onSourceError={handleLiveSourceError}
                    onToggleMonitoring={() => setIsMonitoring(!isMonitoring)} 
                    onFrameCaptured={handleWebcamFrame} 
                    logsEndRef={logsEndRef} 
                    videoSrc={injectedVideoUrl} 
                    isPrivacyMode={isPrivacyMode}
                /> 
            )}
        </div>
      </div>
      {!userProfile && <OnboardingWizard onComplete={handleOnboardingComplete} />}
    </div>
  );
};

export default Dashboard;
