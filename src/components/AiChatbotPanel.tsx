import React, { useState, useEffect, useRef } from 'react';
import { Bot, Mic, MicOff, Send, Volume2, ShieldAlert, Sparkles, User, Stethoscope, ChevronRight } from 'lucide-react';
import { DoctorItem, Language } from '../types';
import { apiFetch } from '../lib/api';
import { speakText } from '../i18n';
import { supabase } from '../lib/supabaseClient';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  isEmergency?: boolean;
  recommendedSpecialization?: string;
  recommendedSpecializationTa?: string;
  recommendedSpecializationHi?: string;
  verifiedDoctor?: DoctorItem | null;
  timestamp: string;
}

const QUICK_QUESTIONS = {
  en: [
    'Hi',
    'I have knee pain',
    'Chest tightness and shortness of breath',
    'Ear pain and mild fever',
  ],
  ta: [
    'வணக்கம்',
    'எனக்கு முழங்கால் வலி உள்ளது',
    'நெஞ்சு அழுத்தம் மற்றும் மூச்சுத்திணறல்',
    'காது வலி மற்றும் லேசான காய்ச்சல்',
  ],
  hi: [
    'नमस्ते',
    'मुझे घुटने में दर्द है',
    'सीने में भारीपन और सांस लेने में तकलीफ',
    'कान में दर्द और हल्का बुखार',
  ],
};

interface Props {
  lang: Language;
  patientLocation?: string;
  onBookDoctor?: (doctorId: number) => void;
}

export const AiChatbotPanel: React.FC<Props> = ({
  lang,
  patientLocation = 'Melur Rural Village, Madurai',
  onBookDoctor,
}) => {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      content:
        lang === 'ta'
          ? 'வணக்கம்! இன்று உங்களுக்கு எவ்வாறு உதவ முடியும்? ஏதேனும் உடல்நலப் பிரச்சனை அல்லது அறிகுறிகள் உள்ளதா?'
          : lang === 'hi'
          ? 'नमस्ते! आज मैं आपकी क्या सहायता कर सकता हूँ? क्या आप किसी स्वास्थ्य समस्या का सामना कर रहे हैं?'
          : 'Hi! How can I help you today? Are you experiencing any health problems or symptoms?',
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [voiceOutputEnabled, setVoiceOutputEnabled] = useState(true);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  // CRITICAL REQUIREMENT: Stop speech synthesis immediately upon unmounting or navigating away
  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const toggleVoiceInput = () => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      alert('Voice recognition not supported on this browser.');
      return;
    }

    if (isListening) {
      setIsListening(false);
      return;
    }

    try {
      const recognition = new SpeechRecognition();
      let speechLang = 'en-IN';
      if (lang === 'ta') {
        speechLang = 'ta-IN';
      } else if (lang === 'hi') {
        speechLang = 'hi-IN';
      }
      recognition.lang = speechLang;
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;

      recognition.onstart = () => setIsListening(true);
      recognition.onend = () => setIsListening(false);
      recognition.onerror = () => setIsListening(false);

      recognition.onresult = (event: any) => {
        const transcript = event.results[0]?.[0]?.transcript;
        if (transcript) {
          setInput(transcript);
          void handleSend(transcript);
        }
      };

      recognition.start();
    } catch {
      setIsListening(false);
    }
  };

  const handleSend = async (manualText?: string) => {
    const textToSend = (manualText || input).trim();
    if (!textToSend || loading) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: textToSend,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput('');
    setLoading(true);

    try {
      const res = await apiFetch<any>('/api/ai/chat', {
        method: 'POST',
        body: JSON.stringify({
          message: textToSend,
          history: nextHistory.slice(-8).map((m) => ({ role: m.role, content: m.content })),
          language: lang,
          location: patientLocation,
        }),
      });

      const assistantMsg: ChatMessage = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        content: res.reply,
        isEmergency: res.isEmergency,
        recommendedSpecialization: res.recommendedSpecialization,
        recommendedSpecializationTa: res.recommendedSpecializationTa,
        recommendedSpecializationHi: res.recommendedSpecializationHi,
        verifiedDoctor: res.verifiedDoctor,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };

      setMessages((prev) => [...prev, assistantMsg]);

      // Persist to Supabase chat_history if user session is active
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (session?.user?.id) {
          await supabase.from('chat_history').insert({
            user_id: session.user.id,
            message: textToSend,
            response: res.reply,
            language: lang,
          });
        }
      } catch (chatSaveErr) {
        console.warn('Chat history persistence notice:', chatSaveErr);
      }

      if (voiceOutputEnabled) {
        speakText(res.reply, lang);
      }
    } catch (err: any) {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          content: err.message || 'Unable to connect to AI health server. Please try again.',
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="ref-card p-6 border-l-4 border-[#0284C7] flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold text-[#0284C7] uppercase tracking-wide">
            <Sparkles className="w-4 h-4" />
            <span>AI Conversational Health Navigator</span>
          </div>
          <h2 className="text-2xl font-black text-slate-900 mt-1">
            {lang === 'ta' ? 'AI மருத்துவ உதவியாளர்' : lang === 'hi' ? 'एआई स्वास्थ्य सहायक' : 'Real-Time AI Health Assistant'}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Intelligent context-aware conversation in Tamil, English, and Hindi with symptom triage.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setVoiceOutputEnabled(!voiceOutputEnabled)}
          className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors border ${
            voiceOutputEnabled
              ? 'bg-blue-50 border-blue-200 text-[#0284C7]'
              : 'bg-slate-50 border-slate-200 text-slate-500'
          }`}
        >
          <Volume2 className="w-3.5 h-3.5" />
          <span>{voiceOutputEnabled ? 'Voice Response ON' : 'Voice Response OFF'}</span>
        </button>
      </div>

      {/* Chat Area */}
      <div className="ref-card flex flex-col h-[600px] overflow-hidden border border-slate-200">
        <div className="flex-1 p-4 sm:p-6 overflow-y-auto space-y-4 bg-slate-50/50">
          {messages.map((m) => {
            const isUser = m.role === 'user';
            return (
              <div
                key={m.id}
                className={`flex gap-3 max-w-[85%] ${isUser ? 'ml-auto flex-row-reverse' : 'mr-auto'}`}
              >
                <div
                  className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                    isUser ? 'bg-[#FF5A36] text-white shadow-xs' : 'bg-[#0284C7] text-white shadow-xs'
                  }`}
                >
                  {isUser ? <User className="w-4 h-4" /> : <Bot className="w-4 h-4" />}
                </div>

                <div className="space-y-2">
                  <div
                    className={`p-4 rounded-2xl text-xs sm:text-sm leading-relaxed shadow-xs ${
                      isUser
                        ? 'bg-[#FF5A36] text-white rounded-tr-none'
                        : m.isEmergency
                        ? 'bg-red-50 border border-red-300 text-red-900 rounded-tl-none'
                        : 'bg-white border border-slate-200 text-slate-800 rounded-tl-none'
                    }`}
                  >
                    <div className="whitespace-pre-line">{m.content}</div>

                    <div className={`text-[10px] mt-2 flex items-center justify-end gap-1.5 ${isUser ? 'text-orange-100' : 'text-slate-400'}`}>
                      <span>{m.timestamp}</span>
                      {!isUser && (
                        <button
                          type="button"
                          onClick={() => speakText(m.content, lang)}
                          className="hover:text-[#0284C7] cursor-pointer ml-1"
                          title="Listen again"
                        >
                          <Volume2 className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Doctor Card Attachment */}
                  {!isUser && m.verifiedDoctor && (
                    <div className="p-3.5 rounded-2xl bg-white border border-slate-200 shadow-sm flex flex-wrap items-center justify-between gap-3 text-xs">
                      <div className="flex items-center gap-3">
                        <img
                          src={m.verifiedDoctor.avatar_url}
                          alt={m.verifiedDoctor.full_name}
                          className="w-10 h-10 rounded-xl object-cover border border-slate-200"
                        />
                        <div>
                          <div className="font-bold text-slate-900 flex items-center gap-1.5">
                            <Stethoscope className="w-3.5 h-3.5 text-[#0284C7]" />
                            <span>{m.verifiedDoctor.full_name}</span>
                          </div>
                          <div className="text-slate-500 text-[11px]">
                            {m.verifiedDoctor.specialization_name} • {m.verifiedDoctor.hospital_name || m.verifiedDoctor.location}
                          </div>
                          <div className="text-[#0284C7] font-bold text-[11px]">
                            Verified Specialist
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => onBookDoctor && onBookDoctor(m.verifiedDoctor!.id)}
                        className="px-3 py-1.5 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white font-bold text-xs flex items-center gap-1 cursor-pointer shadow-xs"
                      >
                        <span>Book Appointment</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}

          {loading && (
            <div className="flex gap-3 max-w-[80%] mr-auto">
              <div className="w-8 h-8 rounded-xl bg-[#0284C7] text-white flex items-center justify-center shrink-0">
                <Bot className="w-4 h-4 animate-spin" />
              </div>
              <div className="p-3.5 rounded-2xl bg-white border border-slate-200 text-xs text-slate-600 flex items-center gap-2 shadow-xs">
                <div className="w-2 h-2 rounded-full bg-[#0284C7] animate-bounce" />
                <div className="w-2 h-2 rounded-full bg-[#0284C7] animate-bounce [animation-delay:0.2s]" />
                <div className="w-2 h-2 rounded-full bg-[#0284C7] animate-bounce [animation-delay:0.4s]" />
                <span className="ml-1 text-slate-500">MedNav AI is evaluating...</span>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Quick Prompts */}
        <div className="p-3 border-t border-slate-200 bg-white flex items-center gap-2 overflow-x-auto">
          <span className="text-[10px] font-bold uppercase text-slate-400 shrink-0">Prompts:</span>
          {QUICK_QUESTIONS[lang].map((q, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => void handleSend(q)}
              className="px-3 py-1 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs whitespace-nowrap cursor-pointer transition-colors"
            >
              {q}
            </button>
          ))}
        </div>

        {/* Chat input form */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleSend();
          }}
          className="p-3 sm:p-4 border-t border-slate-200 bg-white flex items-center gap-2 sm:gap-3"
        >
          <button
            type="button"
            onClick={toggleVoiceInput}
            className={`p-2.5 rounded-xl transition-all cursor-pointer ${
              isListening
                ? 'bg-red-500 text-white animate-pulse shadow-md'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
            title="Voice input"
          >
            {isListening ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
          </button>

          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={
              lang === 'ta'
                ? 'உங்கள் அறிகுறிகளை விவரிக்கவும் (எ.கா. முழங்கால் வலி)...'
                : lang === 'hi'
                ? 'अपने लक्षण बताएं (जैसे घुटने का दर्द)...'
                : 'Type your message or health question...'
            }
            className="flex-1 px-4 py-2.5 rounded-xl border border-slate-300 text-slate-900 text-xs sm:text-sm outline-none focus:border-[#0284C7]"
          />

          <button
            type="submit"
            disabled={!input.trim() || loading}
            className="p-2.5 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white cursor-pointer disabled:opacity-50 shadow-sm"
          >
            <Send className="w-5 h-5" />
          </button>
        </form>
      </div>

      <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-800 flex items-start gap-2">
        <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
        <span>
          Safety Notice: MedNav AI provides preliminary navigation guidance only and does not diagnose disease or prescribe medications. Dial 108 in case of emergencies.
        </span>
      </div>
    </div>
  );
};
