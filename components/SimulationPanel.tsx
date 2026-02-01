import React, { useState } from 'react';
import { Play, Upload, Image as ImageIcon, Loader2, Calendar } from 'lucide-react';
import { MOCK_SCENARIOS } from '../constants';
import { Scenario } from '../types';

interface SimulationPanelProps {
  onRunScenario: (scenario: Scenario) => void;
  onCustomImage: (file: File) => void;
  isProcessing: boolean;
  processingStatus?: string; // New prop for status text
}

const SimulationPanel: React.FC<SimulationPanelProps> = ({ 
  onRunScenario, 
  onCustomImage, 
  isProcessing,
  processingStatus 
}) => {
  const [activeScenarioId, setActiveScenarioId] = useState<string | null>(null);

  const handleScenarioClick = (scenario: Scenario) => {
    setActiveScenarioId(scenario.id);
    onRunScenario(scenario);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      onCustomImage(e.target.files[0]);
    }
  };

  return (
    <div className="h-full flex flex-col bg-slate-900 border-r border-slate-800 w-80 shrink-0">
      <div className="p-4 border-b border-slate-800">
        <h2 className="text-lg font-bold text-white flex items-center gap-2">
          <Play size={20} className="text-blue-500" /> Simulator
        </h2>
        <p className="text-sm text-slate-400 mt-1">Inject events to test agent reasoning.</p>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        <div className="space-y-2">
            <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Scenarios</h3>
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

        <div className="pt-4 border-t border-slate-800">
            <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-3">Custom Input</h3>
            <label className="flex flex-col items-center justify-center w-full h-32 border-2 border-dashed border-slate-700 rounded-lg cursor-pointer hover:border-slate-500 hover:bg-slate-800/50 transition-colors relative">
                <div className="flex flex-col items-center justify-center pt-5 pb-6">
                    <ImageIcon className="w-8 h-8 text-slate-400 mb-2" />
                    <p className="text-sm text-slate-400"><span className="font-semibold">Upload Snapshot</span></p>
                    <p className="text-xs text-slate-500">JPG, PNG (Max 5MB)</p>
                </div>
                <input type="file" className="hidden" accept="image/*" onChange={handleFileUpload} disabled={isProcessing} />
                
                {isProcessing && activeScenarioId === null && (
                    <div className="absolute inset-0 bg-slate-900/80 flex flex-col items-center justify-center rounded-lg backdrop-blur-[1px]">
                        <Loader2 className="animate-spin text-blue-500 mb-2" />
                        <span className="text-xs text-blue-300">{processingStatus || 'Analyzing...'}</span>
                    </div>
                )}
            </label>
        </div>
      </div>
    </div>
  );
};

export default SimulationPanel;