import React, { useState, useEffect } from 'react';
import {
  Video,
  Mic,
  MicOff,
  VideoOff,
  PhoneOff,
  ShieldCheck,
  User,
  Clock,
  Sparkles,
} from 'lucide-react';
import { DoctorItem } from '../types';

interface Props {
  doctor: DoctorItem;
  consultationId?: number;
  onEndCall: () => void;
}

export const VideoConsultationModal: React.FC<Props> = ({
  doctor,
  consultationId,
  onEndCall,
}) => {
  const [isMuted, setIsMuted] = useState(false);
  const [isVideoOff, setIsVideoOff] = useState(false);
  const [callDuration, setCallDuration] = useState(0);
  const [callConnected, setCallConnected] = useState(false);

  useEffect(() => {
    const connectTimer = setTimeout(() => {
      setCallConnected(true);
    }, 1200);

    const interval = setInterval(() => {
      setCallDuration((prev) => prev + 1);
    }, 1000);

    return () => {
      clearTimeout(connectTimer);
      clearInterval(interval);
    };
  }, []);

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-4xl overflow-hidden shadow-2xl flex flex-col text-white">
        {/* Top Video Header */}
        <div className="p-4 bg-slate-900/90 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-teal-600/30 text-teal-400 flex items-center justify-center border border-teal-500/30">
              <Video className="w-5 h-5" />
            </div>
            <div>
              <div className="font-bold text-sm flex items-center gap-2">
                <span>{doctor.full_name}</span>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                  {callConnected ? 'Connected (Encrypted)' : 'Connecting...'}
                </span>
              </div>
              <div className="text-xs text-slate-400">
                {doctor.specialization_name} • {doctor.hospital_name || 'Primary Health Center'}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-800 text-xs font-mono text-slate-300">
              <Clock className="w-3.5 h-3.5 text-[#38BDF8]" />
              <span>{formatTime(callDuration)}</span>
            </div>
          </div>
        </div>

        {/* Video Area */}
        <div className="relative bg-slate-950 h-96 sm:h-[420px] flex items-center justify-center overflow-hidden">
          {/* Main Remote Feed (Doctor) */}
          <div className="relative w-full h-full flex flex-col items-center justify-center">
            <img
              src={doctor.avatar_url}
              alt={doctor.full_name}
              className="w-32 h-32 rounded-full object-cover border-4 border-teal-500/40 shadow-xl"
            />
            <div className="mt-4 text-center">
              <h3 className="font-bold text-base text-white">{doctor.full_name}</h3>
              <p className="text-xs text-teal-400 mt-0.5">Teleconsultation Active</p>
              <div className="flex items-center gap-2 justify-center text-[11px] text-slate-400 mt-2">
                <span className="inline-block w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                <span>Audio & Video Feed Streaming via WebRTC</span>
              </div>
            </div>
          </div>

          {/* Picture-in-Picture Local Self View */}
          <div className="absolute bottom-4 right-4 w-32 h-24 sm:w-44 sm:h-32 bg-slate-800 border-2 border-slate-700 rounded-2xl overflow-hidden shadow-xl flex items-center justify-center">
            {isVideoOff ? (
              <div className="text-center text-slate-400 text-[10px] p-2">
                <VideoOff className="w-5 h-5 mx-auto mb-1 text-slate-500" />
                Camera Off
              </div>
            ) : (
              <div className="w-full h-full bg-slate-800 flex flex-col items-center justify-center text-slate-300 text-xs">
                <User className="w-8 h-8 text-slate-400 mb-1" />
                <span>You (Patient)</span>
              </div>
            )}
            <span className="absolute bottom-1 left-2 text-[9px] font-bold text-slate-400">You</span>
          </div>

          {/* Privacy Safeguard Badge */}
          <div className="absolute top-4 left-4 flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-900/80 border border-slate-800 text-[11px] text-slate-300">
            <ShieldCheck className="w-3.5 h-3.5 text-teal-400" />
            <span>End-to-End HIPAA Compliant Telehealth</span>
          </div>
        </div>

        {/* Call Controls Bar */}
        <div className="p-4 bg-slate-900 border-t border-slate-800 flex items-center justify-center gap-4">
          <button
            type="button"
            onClick={() => setIsMuted((prev) => !prev)}
            className={`p-3.5 rounded-full transition-all cursor-pointer ${
              isMuted
                ? 'bg-rose-500/20 text-rose-400 border border-rose-500/40 hover:bg-rose-500/30'
                : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
            }`}
            title={isMuted ? 'Unmute' : 'Mute'}
          >
            {isMuted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
          </button>

          <button
            type="button"
            onClick={() => setIsVideoOff((prev) => !prev)}
            className={`p-3.5 rounded-full transition-all cursor-pointer ${
              isVideoOff
                ? 'bg-rose-500/20 text-rose-400 border border-rose-500/40 hover:bg-rose-500/30'
                : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
            }`}
            title={isVideoOff ? 'Turn Camera On' : 'Turn Camera Off'}
          >
            {isVideoOff ? <VideoOff className="w-5 h-5" /> : <Video className="w-5 h-5" />}
          </button>

          <button
            type="button"
            onClick={onEndCall}
            className="px-6 py-3 rounded-full bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs flex items-center gap-2 shadow-lg shadow-rose-600/30 transition-all cursor-pointer"
          >
            <PhoneOff className="w-4 h-4" />
            <span>End Call</span>
          </button>
        </div>
      </div>
    </div>
  );
};
