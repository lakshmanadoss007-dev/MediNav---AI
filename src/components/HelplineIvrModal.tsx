import React, { useState } from 'react';
import { PhoneCall, ShieldAlert, PhoneForwarded, Radio, Volume2 } from 'lucide-react';
import { Language } from '../types';
import { apiFetch } from '../lib/api';
import { speakText } from '../i18n';

interface Props {
  helplineNumber?: string;
  lang: Language;
}

export const HelplineIvrModal: React.FC<Props> = ({
  helplineNumber = '+91-1800-425-6336',
  lang,
}) => {
  const [activeCall, setActiveCall] = useState<any | null>(null);
  const [loading, setLoading] = useState(false);
  const [dialPadInput, setDialPadInput] = useState('');

  const startHelplineCall = async () => {
    setLoading(true);
    try {
      const res = await apiFetch<any>('/api/ivr/session/start', {
        method: 'POST',
        body: JSON.stringify({
          callerPhone: '+91-98421-11001',
          language: lang,
        }),
      });
      setActiveCall({
        callId: res.callId,
        step: res.step,
        prompt: res.prompt,
        options: res.options || [],
        dtmfPath: [],
      });
      speakText(res.prompt, lang);
    } catch (err: any) {
      alert(err.message || 'Helpline connection error');
    } finally {
      setLoading(false);
    }
  };

  const sendDigit = async (digit: string) => {
    if (!activeCall || loading) return;
    setLoading(true);
    try {
      const res = await apiFetch<any>('/api/ivr/session/step', {
        method: 'POST',
        body: JSON.stringify({
          callId: activeCall.callId,
          currentStep: activeCall.step,
          digit,
          language: lang,
          category: activeCall.category,
          bodyPartCode: activeCall.bodyPartCode,
          dtmfPath: activeCall.dtmfPath,
        }),
      });

      setActiveCall({
        callId: activeCall.callId,
        step: res.step,
        category: res.category || activeCall.category,
        bodyPartCode: res.bodyPartCode || activeCall.bodyPartCode,
        prompt: res.prompt,
        options: res.options || [],
        dtmfPath: res.dtmfPath || activeCall.dtmfPath,
      });

      speakText(res.prompt, lang);
    } catch (err: any) {
      alert(err.message);
    } finally {
      setLoading(false);
    }
  };

  const endCall = () => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setActiveCall(null);
  };

  return (
    <div className="p-6 rounded-2xl med-card-dark border-2 border-[#2563EB]/40 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-xl bg-[#2563EB] text-white flex items-center justify-center shrink-0 shadow-lg shadow-blue-600/30">
            <PhoneCall className="w-6 h-6 animate-pulse" />
          </div>
          <div>
            <span className="text-xs font-bold text-[#38BDF8] uppercase tracking-wider block">
              {lang === 'hi' ? '24x7 ग्रामीण स्वास्थ्य हेल्पलाइन' : '24x7 Rural Healthcare Helpline'}
            </span>
            <h3 className="text-xl sm:text-2xl font-black text-white font-mono">
              {helplineNumber}
            </h3>
          </div>
        </div>

        <div>
          {!activeCall ? (
            <button
              type="button"
              onClick={startHelplineCall}
              disabled={loading}
              className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-2 cursor-pointer shadow-lg shadow-emerald-600/30 transition-all"
            >
              <PhoneForwarded className="w-4 h-4" />
              <span>{loading ? 'Connecting Telephony...' : lang === 'hi' ? 'हेल्पलाइन पर कॉल करें' : 'Call AI Helpline'}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={endCall}
              className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white font-bold text-xs cursor-pointer shadow"
            >
              End Call
            </button>
          )}
        </div>
      </div>

      <p className="text-xs text-slate-300">
        {lang === 'hi'
          ? 'जब मरीज इस नंबर पर कॉल करते हैं, तो वे वास्तविक इंटरएक्टिव आईवीआर (IVR) और एआई वॉइस असिस्टेंट से सीधे जुड़ते हैं।'
          : 'When patients dial this toll-free number, calls connect directly to the interactive telephony AI IVR engine for voice triage.'}
      </p>

      {/* Live Interactive IVR Simulator Panel */}
      {activeCall && (
        <div className="mt-4 p-5 rounded-2xl bg-[#0B1739] border border-[#38BDF8]/40 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-800 pb-2">
            <span className="text-xs font-bold text-emerald-400 flex items-center gap-1.5">
              <Radio className="w-3.5 h-3.5 animate-ping text-emerald-400" />
              Call in Progress • Session #{activeCall.callId}
            </span>
            <span className="text-[11px] font-mono text-slate-400">
              DTMF: {activeCall.dtmfPath?.join(' > ') || 'Start'}
            </span>
          </div>

          {/* Spoken Audio Voice Prompt Display */}
          <div className="p-4 rounded-xl bg-[#142D52] border border-[#2563EB]/40 text-xs sm:text-sm text-white font-medium space-y-2">
            <div className="flex items-center justify-between text-[#38BDF8] text-[10px] font-bold uppercase">
              <span>IVR Voice Audio</span>
              <Volume2 className="w-4 h-4 cursor-pointer" onClick={() => speakText(activeCall.prompt, lang)} />
            </div>
            <p className="whitespace-pre-line leading-relaxed">{activeCall.prompt}</p>
          </div>

          {/* Interactive Telephone Keypad Options */}
          {activeCall.options && activeCall.options.length > 0 && (
            <div className="space-y-2">
              <span className="text-xs font-bold text-slate-300 block uppercase">
                {lang === 'hi' ? 'कीपैड दबाएं:' : 'Telephone Keypad Options:'}
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {activeCall.options.map((opt: any) => (
                  <button
                    key={opt.digit}
                    type="button"
                    onClick={() => sendDigit(opt.digit)}
                    disabled={loading}
                    className="p-3 rounded-xl bg-[#142B55] hover:bg-[#1E3A8A] border border-slate-700 text-left text-xs font-bold text-slate-100 flex items-center justify-between cursor-pointer transition-colors"
                  >
                    <span>{opt.label}</span>
                    <span className="w-6 h-6 rounded-lg bg-[#2563EB] text-white flex items-center justify-center font-mono text-xs">
                      {opt.digit}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
