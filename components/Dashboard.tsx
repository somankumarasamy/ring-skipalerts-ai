import React, { useState, useEffect, useRef } from 'react';
import { 
  ShieldCheck, 
  Trash2, 
  Activity, 
  List, 
  Radio,
  BrainCircuit,
  Settings,
  Zap
} from 'lucide-react';
import { INITIAL_CAMERAS, generateRoutines, IS_DEMO_MODE, DEMO_INTERVAL_MS, PROD_INTERVAL_MS } from '../constants';
import { OrchestratorOutput, SystemLog, Scenario, Routine, UserProfile, VisionAgentOutput, SimulationContext, AgentMemory } from '../types';
import { runVisionAgent, runSensorAgent, runMissedItEngine, hasSignificantVisualChange } from '../services/missedItEngine';
import SimulationPanel from './SimulationPanel';
import RoutinesView from './RoutinesView';
import AlertsView from './AlertsView';
import LiveMonitor from './LiveMonitor';
import OnboardingWizard from './OnboardingWizard';
import NotificationToast, { SimulatedNotification } from './NotificationToast';

type ActiveTab = 'routines' | 'alerts' | 'live';

const Dashboard: React.FC = () => {
  // --- USER PROFILE & ONBOARDING ---
  const [userProfile, setUserProfile] = useState<UserProfile | null>(() => {
    const saved = localStorage.getItem('skipAlert_profile');
    return saved ? JSON.parse(saved) : null;
  });

  const [activeTab, setActiveTab] = useState<ActiveTab>('routines');
  const [cameras] = useState(INITIAL_CAMERAS);
  
  // State for Routines
  const [routines, setRoutines] = useState<Routine[]>(() => {
    const saved = localStorage.getItem('skipAlert_routines');
    return saved ? JSON.parse(saved) : []; // Empty initially, populated by onboarding
  });

  // Initialize logs
  const [logs, setLogs] = useState<SystemLog[]>(() => {
    const saved = localStorage.getItem('skipAlert_logs');
    return saved ? JSON.parse(saved) : [];
  });
  
  const [alerts, setAlerts] = useState<OrchestratorOutput[]>(() => {
    const saved = localStorage.getItem('skipAlert_alerts');
    return saved ? JSON.parse(saved) : [];
  });
  
  // MARATHON AGENT STATE (Continuity)
  const [agentMemory, setAgentMemory] = useState<AgentMemory | undefined>(undefined);

  const [simulatedNotifications, setSimulatedNotifications] = useState<SimulatedNotification[]>([]);

  const [isProcessing, setIsProcessing] = useState(false);
  const [processingStatus, setProcessingStatus] = useState<string>(''); // NEW: Granular status
  const [isWebcamMode, setIsWebcamMode] = useState(false);
  const [isMonitoring, setIsMonitoring] = useState(false);
  
  // --- VIDEO INJECTION STATE ---
  const [injectedVideoUrl, setInjectedVideoUrl] = useState<string | null>(null);
  const [simulationContext, setSimulationContext] = useState<SimulationContext | null>(null);

  // --- COST OPTIMIZATION REFS ---
  const lastVisionOutputRef = useRef<VisionAgentOutput | null>(null);
  const lastOrchestratorRunRef = useRef<number>(0);
  const ORCHESTRATOR_FORCE_INTERVAL_MS = IS_DEMO_MODE ? (30 * 1000) : (15 * 60 * 1000); // 30s in Demo, 15m in Prod
  
  const logsEndRef = useRef<HTMLDivElement>(null);

  // Persistence Effects
  useEffect(() => {
    localStorage.setItem('skipAlert_logs', JSON.stringify(logs));
  }, [logs]);

  useEffect(() => {
    localStorage.setItem('skipAlert_alerts', JSON.stringify(alerts));
  }, [alerts]);

  useEffect(() => {
    localStorage.setItem('skipAlert_routines', JSON.stringify(routines));
  }, [routines]);
  
  useEffect(() => {
    if (userProfile) {
        localStorage.setItem('skipAlert_profile', JSON.stringify(userProfile));
    }
  }, [userProfile]);

  useEffect(() => {
    if (activeTab === 'live') {
        logsEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [logs, activeTab]);

  const addLog = (type: SystemLog['type'], message: string, details?: any) => {
    setLogs(prev => [...prev, {
      id: Math.random().toString(36).substr(2, 9),
      timestamp: new Date().toLocaleTimeString(),
      type,
      message,
      details
    }]);
  };

  const handleOnboardingComplete = (profile: UserProfile) => {
    setUserProfile(profile);
    const generated = generateRoutines(profile);
    setRoutines(generated);
    addLog('system', 'System configured with new user profile.');
  };

  const handleReset = () => {
    if (confirm('Clear all history, routines, and user profile? This will restart onboarding.')) {
      setLogs([]);
      setAlerts([]);
      setRoutines([]);
      setUserProfile(null);
      setAgentMemory(undefined); // Reset memory
      localStorage.removeItem('skipAlert_logs');
      localStorage.removeItem('skipAlert_alerts');
      localStorage.removeItem('skipAlert_routines');
      localStorage.removeItem('skipAlert_profile');
    }
  };

  const handleDismissAlert = (index: number) => {
      setAlerts(prev => prev.filter((_, i) => i !== index));
  };
  
  const handleAlertAction = (index: number, action: string) => {
      const alert = alerts[index];
      addLog('system', `User Action on Alert: ${action}`, { alertId: index });
      
      if (action === 'mark_ok') {
          // Resolve alert
          handleDismissAlert(index);
          addLog('orchestrator', `Resolved: User confirmed routine override (Friend's House).`);
      } else if (action === 'snooze_30') {
          // Temporarily dismiss
          handleDismissAlert(index);
          addLog('orchestrator', `Snoozed: Alert hidden for 30 minutes.`);
      } else if (action === 'call_kid') {
          // Initiate Call simulation
          addLog('notification', `Initiating call to child's device...`);
          setSimulatedNotifications(prev => [...prev, {
              id: Math.random().toString(),
              type: 'call',
              title: "Calling Kid...",
              message: "Connecting to child's phone.",
              timestamp: new Date().toLocaleTimeString()
          }]);
      }
  };
  
  const handleDismissNotification = (id: string) => {
      setSimulatedNotifications(prev => prev.filter(n => n.id !== id));
  };

  const handleRoutineUpdate = (id: string, updates: Partial<Routine>) => {
      setRoutines(prev => prev.map(r => r.id === id ? { ...r, ...updates, lastUpdated: 'Manually updated' } : r));
      addLog('system', `Routine manually updated: ${updates.status}`);
  };

  // --- NOTIFICATION DISPATCHER ---
  const dispatchSimulatedNotifications = (alert: OrchestratorOutput, profile: UserProfile) => {
      const { urgency, message, category } = alert;
      const config = profile.notifications;
      const newNotifs: SimulatedNotification[] = [];
      const time = new Date().toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'});

      // Prepare safe title/body to avoid "undefined" strings
      const safeTitle = message?.title || `${(urgency || 'System').toUpperCase()} Alert`;
      const safeBody = message?.body || alert.reasoning || "Anomaly detected in routine.";

      // Helper to safely truncate text
      const truncate = (text: string, maxLength: number) => {
        if (!text) return '';
        if (text.length <= maxLength) return text;
        return text.substring(0, maxLength - 3) + '...';
      };

      // 1. Push Notification (Limit: 150 chars)
      if (config.enablePush) {
          const pushBody = truncate(safeBody, 150);
          
          newNotifs.push({
              id: Math.random().toString(),
              type: 'push',
              title: safeTitle,
              message: pushBody,
              timestamp: time
          });
          addLog('notification', `Sent Push Notification: ${safeTitle}`);
      }

      // 2. SMS (Limit: 160 chars total)
      if (config.enableSMS && ['medium', 'high', 'critical'].includes(urgency)) {
           const smsHeader = `SkipAlert: ${safeTitle}. `;
           // Calculate remaining space for body
           const availableSpace = 160 - smsHeader.length;
           const smsBody = truncate(safeBody, Math.max(0, availableSpace));

           newNotifs.push({
              id: Math.random().toString(),
              type: 'sms',
              title: config.phoneNumber,
              message: smsHeader + smsBody,
              timestamp: time
          });
          addLog('notification', `Sent SMS to ${config.phoneNumber}`);
      }

      // 3. Phone Call (Critical & Life Safety Only)
      // Rule: Only call for Critical urgency involving Kids, Elderly, or Pets.
      const isLifeSafetyCategory = ['kids', 'elderly', 'pets'].includes(category || '');
      
      if (config.enableCalls && urgency === 'critical' && isLifeSafetyCategory) {
           newNotifs.push({
              id: Math.random().toString(),
              type: 'call',
              title: `SkipAlert Security`,
              message: "ESCALATION LEVEL 3: Unacknowledged Critical Alert. Initiating call...",
              timestamp: time
          });
          addLog('notification', `Initiating Critical Safety Call to ${config.phoneNumber} (Category: ${category})`);
      }
      
      setSimulatedNotifications(prev => [...prev, ...newNotifs]);
  };

  // --- CORE LOGIC: Handle MissedIt Engine Output ---
  const handleEngineDecision = (decision: OrchestratorOutput) => {
      // 1. Update Routines
      if (decision.routine_updates) {
          setRoutines(prev => prev.map(r => {
              const update = decision.routine_updates?.find(u => u.routine_id === r.id);
              if (update) {
                  return { 
                      ...r, 
                      status: update.new_status, 
                      reason: update.reason,
                      lastUpdated: 'Just now' 
                  };
              }
              return r;
          }));
          addLog('orchestrator', `MissedIt Engine: Updated ${decision.routine_updates.length} routines.`);
      }
      
      // 2. Update Memory (Marathon Agent)
      if (decision.updated_memory) {
          setAgentMemory(decision.updated_memory);
      }

      // 3. Add Alert if necessary
      if (decision.decision === 'ALERT') {
          setAlerts(prev => [decision, ...prev]);
          addLog('orchestrator', `ALERT: ${decision.message?.title || 'System Alert'}`, decision);
          
          // Trigger Notification Simulation
          if (userProfile) {
              dispatchSimulatedNotifications(decision, userProfile);
          }

          // If priority alert, switch tab to Alerts
          if (['high', 'critical'].includes(decision.urgency)) {
              setActiveTab('alerts');
          }
      } else {
          addLog('orchestrator', `MissedIt Engine Check: ${decision.decision}`, decision);
      }
  };

  const handleWebcamFrame = async (base64: string) => {
    if (isProcessing || !userProfile) return; 
    setIsProcessing(true);
    setProcessingStatus('Analyzing live feed...');
    addLog('vision', 'Analyzing live webcam frame (Flash 3)...');

    try {
        // 1. VISION (Cheap) - Always Run
        const visionOutput = await runVisionAgent(base64, undefined);
        addLog('vision', `Live Obs: ${visionOutput.observations.map(o => o.object).join(', ')}`);

        // 2. GATEKEEPER (Diffing & Timer)
        let shouldRunEngine = false;
        let triggerReason = '';

        if (IS_DEMO_MODE) {
            // HACKATHON MODE: Always run engine to show off features!
            shouldRunEngine = true;
            triggerReason = 'DEMO_MODE_FORCE';
            // Optional: Still log if visual change happened for debugging
            const changed = hasSignificantVisualChange(lastVisionOutputRef.current, visionOutput);
            if(changed) console.log("Visual change detected (Demo Mode)");
        } else {
            // PRODUCTION MODE: Strict cost saving
            const hasChanged = hasSignificantVisualChange(lastVisionOutputRef.current, visionOutput);
            const timeSinceRun = Date.now() - lastOrchestratorRunRef.current;
            const isTimeDue = timeSinceRun > ORCHESTRATOR_FORCE_INTERVAL_MS;
            
            shouldRunEngine = hasChanged || isTimeDue;
            triggerReason = hasChanged ? 'VISUAL_CHANGE' : 'SCHEDULE_TIMER';
        }

        // Save current vision for next diff
        lastVisionOutputRef.current = visionOutput;

        if (shouldRunEngine) {
            setProcessingStatus('Checking routines (Pro 3)...');
            addLog('system', `${triggerReason}: Waking Pro Engine.`);
            
            // DETERMINE CONTEXT (Use Simulated if available, else Real Time)
            const context = {
                system_time: new Date().toISOString(),
                mode: "LIVE_MONITORING",
                day_of_week: simulationContext?.isActive 
                    ? simulationContext.dayOfWeek 
                    : new Date().toLocaleDateString('en-US', { weekday: 'long' }),
                time_of_day: simulationContext?.isActive
                    ? simulationContext.timeOfDay
                    : new Date().toLocaleTimeString('en-US', { hour12: false, hour: '2-digit', minute: '2-digit' }),
                trigger: triggerReason,
                is_simulation: !!simulationContext?.isActive
            };
            
            if (simulationContext?.isActive) {
                addLog('system', `Using SIMULATED Context: ${context.day_of_week} at ${context.time_of_day}`);
            }

            // 3. ORCHESTRATOR (Expensive) - Conditional Run
            // INJECT MEMORY HERE
            const decision = await runMissedItEngine(visionOutput, null, routines, userProfile, context, agentMemory);
            handleEngineDecision(decision);
            lastOrchestratorRunRef.current = Date.now();
        } else {
            addLog('system', 'Scene stable. Skipping Pro Engine check (Cost Saving).');
        }

    } catch (e) {
        console.error("Live processing error", e);
        addLog('system', 'Error in live monitoring loop.');
    } finally {
        setIsProcessing(false);
        setProcessingStatus('');
    }
  };

  const handleInjectVideo = (fileOrUrl: File | string, context: SimulationContext) => {
      let url: string;

      if (typeof fileOrUrl === 'string') {
          // It's a static path (from constants)
          url = fileOrUrl;
          addLog('system', `Static Video Loaded: ${url}`);
      } else {
          // It's a file upload
          url = URL.createObjectURL(fileOrUrl);
          addLog('system', `Video Uploaded: ${fileOrUrl.name}`);
      }

      setInjectedVideoUrl(url);
      setSimulationContext(context);
      
      // 2. Auto-switch to Live View
      setActiveTab('live');
      setIsWebcamMode(true); 
      setIsMonitoring(true);
      
      addLog('system', `Simulating Context: ${context.dayOfWeek} @ ${context.timeOfDay}`);
  };

  const handleRunScenario = async (scenario: Scenario) => {
    if (!userProfile) return;
    setIsProcessing(true);
    setProcessingStatus('Initializing agents...');
    addLog('system', `Starting Scenario: ${scenario.name}`);

    // Create a timeout promise (Increased to 120s for stability with Search tools)
    const timeoutPromise = new Promise((_, reject) => 
      setTimeout(() => reject(new Error("Analysis request timed out")), 120000)
    );

    const scenarioPromise = (async () => {
      setProcessingStatus('Running multi-agent analysis...');
      
      // Parallelize Agent Execution
      const agentTasks: Promise<any>[] = [];
      
      let sensorTask: Promise<any> | null = null;
      if (scenario.mockData.sensor) {
        addLog('sensor', `Processing event from ${scenario.mockData.sensor.device_id}...`);
        sensorTask = runSensorAgent(scenario.mockData.sensor);
        agentTasks.push(sensorTask);
      }

      let visionTask: Promise<any> | null = null;
      if (scenario.mockData.vision) {
        addLog('vision', `Analyzing visual input...`);
        visionTask = runVisionAgent(undefined, scenario.mockData.vision.description);
        agentTasks.push(visionTask);
      }

      // Wait for both agents to finish
      await Promise.all(agentTasks);

      // Retrieve results
      const sensorOutput = sensorTask ? await sensorTask : null;
      const visionOutput = visionTask ? await visionTask : null;

      if (visionOutput) {
         addLog('vision', `Observation: ${visionOutput.observations.map((o: any) => o.object).join(', ')}`);
      }

      setProcessingStatus('MissedIt Engine reasoning...');
      addLog('orchestrator', 'MissedIt Engine: Reasoning...');
      const context = {
        ...scenario.mockData.context,
        system_time: new Date().toISOString()
      };
      
      // INJECT MEMORY
      const decision = await runMissedItEngine(visionOutput, sensorOutput, routines, userProfile, context, agentMemory);
      return decision;
    })();

    try {
      const decision = await Promise.race([scenarioPromise, timeoutPromise]) as OrchestratorOutput;
      handleEngineDecision(decision);
    } catch (error) {
      console.error(error);
      addLog('system', `Error: ${error instanceof Error ? error.message : 'Unknown error during simulation'}`);
    } finally {
      setIsProcessing(false);
      setProcessingStatus('');
    }
  };

  const handleCustomImage = async (file: File) => {
    if (!userProfile) return;
    setIsProcessing(true);
    setProcessingStatus('Uploading & analyzing...');
    addLog('system', `Processing uploaded image: ${file.name}`);
    
    try {
      const reader = new FileReader();
      reader.onloadend = async () => {
        const base64 = (reader.result as string).split(',')[1];
        setProcessingStatus('Vision Agent analyzing...');
        addLog('vision', 'Analyzing uploaded frame...');
        const visionOutput = await runVisionAgent(base64, undefined);
        addLog('vision', `Found: ${visionOutput.observations.length} objects`);

        setProcessingStatus('Checking context...');
        const context = {
           day_of_week: "Tuesday", // Default for uploads if not specified
           time_of_day: "12:00"
        };
        // INJECT MEMORY
        const decision = await runMissedItEngine(visionOutput, null, routines, userProfile, context, agentMemory);
        handleEngineDecision(decision);
        
        setIsProcessing(false);
        setProcessingStatus('');
      };
      reader.readAsDataURL(file);
    } catch (e) {
      console.error(e);
      setIsProcessing(false);
      setProcessingStatus('');
    }
  };

  // Tab Button Component
  const TabButton: React.FC<{ id: ActiveTab; icon: React.ReactNode; label: string; count?: number }> = ({ id, icon, label, count }) => (
    <button
        onClick={() => setActiveTab(id)}
        className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors relative ${
            activeTab === id 
                ? 'bg-blue-600 text-white shadow-lg shadow-blue-500/20' 
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
        }`}
    >
        {icon}
        {label}
        {count !== undefined && count > 0 && (
            <span className="bg-red-500 text-white text-[10px] px-1.5 rounded-full absolute -top-1 -right-1 animate-pulse border border-slate-900">
                {count}
            </span>
        )}
    </button>
  );

  if (!userProfile) {
    return <OnboardingWizard onComplete={handleOnboardingComplete} />;
  }

  return (
    <div className="flex h-screen w-full bg-slate-950 text-slate-200 overflow-hidden">
      
      {/* Notification Overlay */}
      <NotificationToast 
        notifications={simulatedNotifications} 
        onDismiss={handleDismissNotification} 
      />
      
      <SimulationPanel 
        onRunScenario={handleRunScenario} 
        onCustomImage={handleCustomImage}
        onInjectVideo={handleInjectVideo}
        isProcessing={isProcessing}
        processingStatus={processingStatus}
      />

      <div className="flex-1 flex flex-col h-full overflow-hidden">
        {/* Header */}
        <header className="h-16 border-b border-slate-800 bg-slate-900/50 backdrop-blur flex items-center justify-between px-6 shrink-0 z-20">
          <div className="flex flex-col">
            <div className="flex items-center gap-2">
                <ShieldCheck className="text-blue-500" size={20} />
                <h1 className="text-xl font-bold tracking-tight text-white">SkipAlerts <span className="text-blue-500">AI</span></h1>
                {IS_DEMO_MODE && (
                    <span className="bg-indigo-500/20 text-indigo-300 text-[10px] font-bold px-2 py-0.5 rounded border border-indigo-500/30 flex items-center gap-1">
                        <Zap size={10} className="fill-indigo-400" /> HACKATHON DEMO MODE
                    </span>
                )}
            </div>
            <div className="flex items-center gap-1.5 ml-7 mt-0.5">
                <BrainCircuit size={10} className="text-indigo-400" />
                <span className="text-[10px] font-mono text-indigo-400 uppercase tracking-widest">Powered by MissedIt Engine</span>
            </div>
          </div>

          {/* Tab Navigation */}
          <div className="flex items-center bg-slate-900/50 p-1 rounded-xl border border-slate-800">
             <TabButton id="routines" icon={<Activity size={16}/>} label="Routines" />
             <TabButton id="alerts" icon={<List size={16}/>} label="Alerts" count={alerts.length} />
             <TabButton id="live" icon={<Radio size={16}/>} label="Live Monitor" />
          </div>

          <div className="flex items-center gap-4">
             <button 
                onClick={handleReset}
                className="flex items-center gap-2 px-3 py-1.5 text-xs font-medium text-slate-400 hover:text-red-400 transition-colors border border-transparent hover:border-red-900/50 rounded-lg hover:bg-red-950/30"
             >
                <Trash2 size={14} /> Reset
             </button>
             <button className="p-2 text-slate-400 hover:text-white transition-colors">
                <Settings size={18} />
             </button>
          </div>
        </header>

        {/* Main Content Area */}
        <div className="flex-1 overflow-y-auto bg-slate-950 relative">
            {activeTab === 'routines' && (
                <RoutinesView 
                    routines={routines} 
                    onUpdateRoutine={handleRoutineUpdate}
                />
            )}
            
            {activeTab === 'alerts' && (
                <AlertsView 
                    alerts={alerts} 
                    onDismiss={handleDismissAlert} 
                    onAction={handleAlertAction}
                />
            )}
            
            {activeTab === 'live' && (
                <LiveMonitor 
                    cameras={cameras} 
                    logs={logs}
                    isWebcamMode={isWebcamMode}
                    isMonitoring={isMonitoring}
                    onToggleWebcam={() => setIsWebcamMode(!isWebcamMode)}
                    onToggleMonitoring={() => setIsMonitoring(!isMonitoring)}
                    onFrameCaptured={handleWebcamFrame}
                    logsEndRef={logsEndRef}
                    videoSrc={injectedVideoUrl}
                />
            )}
        </div>
      </div>
    </div>
  );
};

export default Dashboard;