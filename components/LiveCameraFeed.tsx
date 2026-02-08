import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, Film, Video, ScanEye, Zap, Pause } from 'lucide-react';

interface LiveCameraFeedProps {
  isMonitoring: boolean;
  captureIntervalMs: number;
  onFrameCaptured: (base64: string) => void;
  videoSrc?: string | null;
  onSourceError?: (message: string) => void;
}

const LiveCameraFeed: React.FC<LiveCameraFeedProps> = ({ 
  isMonitoring, 
  captureIntervalMs, 
  onFrameCaptured,
  videoSrc,
  onSourceError
}) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [error, setError] = useState<string>('');
  const [progress, setProgress] = useState(0);
  const [isScanning, setIsScanning] = useState(false);

  // 1. Initialize Camera/Video Source
  useEffect(() => {
    let stream: MediaStream | null = null;
    let isCancelled = false;

    const startCamera = async () => {
      try {
        const videoElement = videoRef.current;
        if (!videoElement) return;

        setError('');

        if (videoSrc) {
          videoElement.pause();
          videoElement.srcObject = null;
          videoElement.src = videoSrc;
          videoElement.loop = true;
          videoElement.muted = true;

          await new Promise<void>((resolve, reject) => {
            const handleLoaded = () => resolve();
            const handleError = () => reject(new Error('demo_clip_load_failed'));
            videoElement.addEventListener('loadeddata', handleLoaded, { once: true });
            videoElement.addEventListener('error', handleError, { once: true });
            videoElement.load();
          });

          await videoElement.play();
          return;
        }

        if (!navigator.mediaDevices?.getUserMedia) {
          throw new Error('webcam_not_supported');
        }

        stream = await navigator.mediaDevices.getUserMedia({ video: true });
        videoElement.pause();
        videoElement.src = '';
        videoElement.srcObject = stream;
        await videoElement.play();
      } catch (err) {
        if (isCancelled) return;
        const clipName = videoSrc ? videoSrc.split('/').pop() || 'unknown_clip' : '';
        const message = videoSrc
          ? `Demo clip failed to load: ${clipName}. Check public/videos filename and extension.`
          : 'Webcam access failed. Check browser camera permissions.';
        setError(message);
        onSourceError?.(message);
        console.error(err);
      }
    };

    startCamera();

    return () => {
      isCancelled = true;
      if (stream) {
        stream.getTracks().forEach(track => track.stop());
      }
    };
  }, [videoSrc]);

  // 2. Interval & Progress Logic (The "Marathon" Heartbeat)
  useEffect(() => {
    let animationFrameId: number;
    let lastTime = Date.now();
    let accumulatedTime = 0;

    const tick = () => {
      if (!isMonitoring || error) {
        setProgress(0);
        setIsScanning(false);
        return;
      }

      const now = Date.now();
      const delta = now - lastTime;
      lastTime = now;
      accumulatedTime += delta;

      // Calculate progress percentage (0 to 100)
      // Use an integer percent to avoid excessive re-renders from high-frequency RAF updates.
      const newProgress = Math.min(Math.floor((accumulatedTime / captureIntervalMs) * 100), 100);
      setProgress(newProgress);

      if (accumulatedTime >= captureIntervalMs) {
        // TRIGGER CAPTURE
        captureFrame();
        accumulatedTime = 0;
        setProgress(0);
      }

      animationFrameId = requestAnimationFrame(tick);
    };

    if (isMonitoring) {
        lastTime = Date.now();
        animationFrameId = requestAnimationFrame(tick);
    } else {
        setProgress(0);
    }

    return () => cancelAnimationFrame(animationFrameId);
  }, [isMonitoring, captureIntervalMs, error]); 

  const captureFrame = () => {
    if (videoRef.current && canvasRef.current) {
        const video = videoRef.current;
        const canvas = canvasRef.current;
        
        if (video.videoWidth === 0 || video.videoHeight === 0) return;

        // Visual Feedback
        setIsScanning(true);
        setTimeout(() => setIsScanning(false), 800);

        // Downscale to reduce payload size/cost while keeping enough detail for grounding.
        const maxWidth = 1024;
        const scale = Math.min(1, maxWidth / video.videoWidth);
        canvas.width = Math.floor(video.videoWidth * scale);
        canvas.height = Math.floor(video.videoHeight * scale);
        
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          const dataUrl = canvas.toDataURL('image/jpeg', 0.75);
          const base64 = dataUrl.split(',')[1];
          onFrameCaptured(base64);
        }
    }
  };

  return (
    <div className="relative rounded-xl overflow-hidden border border-blue-500/50 bg-black aspect-video shadow-lg shadow-blue-500/10 h-full w-full group">
      {error ? (
        <div className="absolute inset-0 flex items-center justify-center text-red-400 bg-slate-900 gap-2 p-4 text-center">
          <AlertCircle size={20} /> <span className="text-sm">{error}</span>
        </div>
      ) : (
        <>
          <video 
            ref={videoRef} 
            autoPlay 
            playsInline 
            muted 
            loop
            className={`w-full h-full object-cover transition-opacity duration-300 ${isScanning ? 'opacity-80' : 'opacity-100'}`}
            crossOrigin="anonymous"
          />
          <canvas ref={canvasRef} className="hidden" />
          
          {/* Scan Overlay Effect */}
          {isScanning && (
              <div className="absolute inset-0 bg-blue-500/10 z-0 pointer-events-none animate-pulse">
                  <div className="absolute inset-x-0 top-0 h-1 bg-blue-400 shadow-[0_0_20px_rgba(96,165,250,0.8)] animate-[scan_1s_ease-in-out_infinite]" />
              </div>
          )}
          
          {/* Live Indicator */}
          <div className="absolute top-3 left-3 flex items-center gap-2 z-10">
             <span className="bg-red-600 text-white text-[10px] px-1.5 py-0.5 rounded font-bold animate-pulse tracking-wider shadow-sm">
               LIVE
             </span>
             {videoSrc ? (
                 <span className="text-white text-xs drop-shadow-md font-mono bg-blue-600/80 px-1 rounded flex items-center gap-1">
                    <Film size={10} /> Injected Feed
                 </span>
             ) : (
                 <span className="text-white text-xs drop-shadow-md font-mono bg-black/40 px-1 rounded flex items-center gap-1">
                    <Video size={10} /> Webcam
                 </span>
             )}
          </div>

          {/* Monitoring Status Overlay */}
          <div className="absolute top-3 right-3 z-10 flex flex-col items-end gap-2">
            {isMonitoring && (
               <div className="flex items-center gap-2 px-2 py-1 bg-black/60 backdrop-blur rounded-full border border-green-500/30 shadow-sm">
                 <div className="w-1.5 h-1.5 bg-green-500 rounded-full animate-pulse" />
                 <span className="text-[10px] text-green-300 font-medium tracking-wide">AI ACTIVE</span>
               </div>
            )}
          </div>

          {/* AI Pulse / Progress Bar (Marathon Pacing) */}
          <div className="absolute bottom-0 left-0 right-0 h-1.5 bg-slate-900/90 z-20 border-t border-slate-800">
              {isMonitoring ? (
                  <div 
                    className="h-full bg-blue-500 shadow-[0_0_10px_rgba(59,130,246,0.8)] transition-all duration-100 ease-linear"
                    style={{ width: `${progress}%` }}
                  />
              ) : (
                  <div className="h-full w-full bg-slate-800/20" />
              )}
          </div>
          
          {/* Progress Label */}
          <div className="absolute bottom-3 left-3 flex items-center gap-1.5 z-20">
              {isMonitoring ? (
                  isScanning ? (
                       <span className="text-[10px] font-mono font-bold text-blue-400 flex items-center gap-1 bg-black/80 px-2 py-0.5 rounded animate-pulse border border-blue-500/30">
                           <ScanEye size={12} /> ANALYZING...
                       </span>
                  ) : (
                       <span className="text-[10px] font-mono text-white/90 flex items-center gap-1 bg-black/60 backdrop-blur-sm px-2 py-0.5 rounded border border-white/10">
                           <Zap size={10} className={progress > 90 ? 'text-yellow-400' : 'text-slate-400'} /> 
                           NEXT SCAN
                       </span>
                  )
              ) : (
                  <span className="text-[10px] font-mono text-slate-400 flex items-center gap-1 bg-black/80 backdrop-blur-sm px-2 py-0.5 rounded border border-slate-700">
                       <Pause size={10} /> PAUSED
                  </span>
              )}
          </div>
        </>
      )}
    </div>
  );
};

export default LiveCameraFeed;
