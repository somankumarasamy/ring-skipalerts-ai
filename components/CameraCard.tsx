import React from 'react';
import { Camera, Maximize2 } from 'lucide-react';
import { CameraConfig } from '../types';

interface CameraCardProps {
  camera: CameraConfig;
  isActive?: boolean;
  onSelect?: (id: string) => void;
}

const CameraCard: React.FC<CameraCardProps> = ({ camera, isActive, onSelect }) => {
  return (
    <div 
      className={`relative group rounded-xl overflow-hidden border transition-all cursor-pointer bg-slate-800 ${
        isActive ? 'border-blue-500 shadow-lg shadow-blue-500/20' : 'border-slate-700 hover:border-slate-500'
      }`}
      onClick={() => onSelect?.(camera.id)}
    >
      <div className="aspect-video relative bg-black">
        <img 
          src={camera.thumbnailUrl} 
          alt={camera.name} 
          className="w-full h-full object-cover opacity-80 group-hover:opacity-100 transition-opacity"
        />
        
        {/* Overlays */}
        <div className="absolute top-3 left-3 flex items-center gap-2">
            <span className="bg-black/60 backdrop-blur-sm text-xs text-white px-2 py-1 rounded flex items-center gap-1">
                <Camera size={12} /> {camera.name}
            </span>
            {camera.status === 'online' && (
                <span className="flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-2 w-2 rounded-full bg-green-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-green-500"></span>
                </span>
            )}
        </div>

        <div className="absolute bottom-3 right-3 opacity-0 group-hover:opacity-100 transition-opacity">
            <button className="bg-black/60 p-1.5 rounded-lg text-white hover:bg-black/80">
                <Maximize2 size={16} />
            </button>
        </div>
      </div>
    </div>
  );
};

export default CameraCard;