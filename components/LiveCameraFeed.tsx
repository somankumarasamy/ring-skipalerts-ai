import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, Film, Video } from 'lucide-react';

interface LiveCameraFeedProps {
  isMonitoring: boolean;
  captureIntervalMs: number;
  onFrameCaptured: (base64: string) => void;
  videoSrc?: string | null; // NEW: Optional video source for file injection
}

const LiveCameraFeed: React.FC<LiveCameraFeedProps> = ({ 
  isMonitoring, 
  captureIntervalMs, 
  onFrameCaptured,
  videoSrc
}) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [error, setError] = useState<string>('');

  useEffect(() => {
    let stream: MediaStream | null = null;

    const startCamera = async () => {
      try {
        if (videoSrc) {
            // Case 1: Video File Injection
            if (videoRef.current) {
                videoRef.current.srcObject = null; // Clear any webcam stream
                videoRef.current.src = videoSrc;
                videoRef.current.loop = true;
                videoRef.current.muted = true;
                await videoRef.current.play();
                setError('');
            }
        } else {
            // Case 2: Webcam
            stream = await navigator.mediaDevices.getUserMedia({ video: true });
            if (videoRef.current) {
                videoRef.current.src = ''; // Clear src
                videoRef.current.srcObject = stream;
                setError('');
            }
        }
      } catch (err) {
        setError('Camera/Video access error. Please check permissions.');
        console.error(err);
      }
    };

    startCamera();

    return () => {
      if (stream) {
        stream.getTracks().forEach(track => track.stop());
      }
    };
  }, [videoSrc]); // Re-run if videoSrc changes

  useEffect(() => {
    let intervalId: number;

    if (isMonitoring && !error) {
      intervalId = window.setInterval(() => {
        if (videoRef.current && canvasRef.current) {
          const video = videoRef.current;
          const canvas = canvasRef.current;
          
          if (video.videoWidth === 0 || video.videoHeight === 0) return;

          // Set canvas dimensions to match video
          canvas.width = video.videoWidth;
          canvas.height = video.videoHeight;
          
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
            // Get base64 string (remove data URL prefix)
            const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
            const base64 = dataUrl.split(',')[1];
            onFrameCaptured(base64);
          }
        }
      }, captureIntervalMs);
    }

    return () => clearInterval(intervalId);
  }, [isMonitoring, captureIntervalMs, error, onFrameCaptured]);

  return (
    <div className="relative rounded-xl overflow-hidden border border-blue-500/50 bg-black aspect-video shadow-lg shadow-blue-500/10 h-full w-full">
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
            className="w-full h-full object-cover"
            crossOrigin="anonymous"
          />
          <canvas ref={canvasRef} className="hidden" />
          
          {/* Live Indicator */}
          <div className="absolute top-3 left-3 flex items-center gap-2 z-10">
             <span className="bg-red-600 text-white text-[10px] px-1.5 py-0.5 rounded font-bold animate-pulse tracking-wider">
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
          {isMonitoring && (
            <div className="absolute top-3 right-3 z-10">
               <div className="flex items-center gap-2 px-2 py-1 bg-black/60 backdrop-blur rounded-full border border-green-500/30 shadow-sm">
                 <div className="w-1.5 h-1.5 bg-green-500 rounded-full animate-pulse" />
                 <span className="text-[10px] text-green-300 font-medium tracking-wide">AI MONITORING ACTIVE</span>
               </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default LiveCameraFeed;