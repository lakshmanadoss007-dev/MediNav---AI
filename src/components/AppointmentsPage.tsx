import React, { useState } from 'react';
import {
  Calendar,
  Clock,
  Video,
  CheckCircle,
  XCircle,
  AlertCircle,
  Download,
  Plus,
  ArrowRight,
} from 'lucide-react';
import { DoctorItem, Language } from '../types';
import { generateConsultationPDF } from '../lib/pdfGenerator';

interface Props {
  consultations: any[];
  doctors: DoctorItem[];
  lang: Language;
  onBookDoctor: (doctorId: number) => void;
  onStartVideoCall?: (doctor: DoctorItem, consultationId?: number) => void;
  onCancelAppointment?: (consultationId: number) => Promise<void>;
  onGoToDirectory: () => void;
}

export const AppointmentsPage: React.FC<Props> = ({
  consultations,
  doctors,
  lang,
  onBookDoctor,
  onStartVideoCall,
  onCancelAppointment,
  onGoToDirectory,
}) => {
  const [activeTab, setActiveTab] = useState<'my_appointments' | 'consultation_records'>('my_appointments');
  const [statusFilter, setStatusFilter] = useState<'all' | 'upcoming' | 'completed' | 'cancelled'>('all');
  const [cancellingId, setCancellingId] = useState<number | null>(null);

  // Group / filter appointments
  const now = Date.now();

  const isUpcoming = (c: any) =>
    c.status === 'scheduled' ||
    c.status === 'confirmed' ||
    c.status === 'accepted' ||
    (!c.status && new Date(c.scheduled_at).getTime() >= now - 86400000);

  const isCompleted = (c: any) => c.status === 'completed';
  const isCancelled = (c: any) => c.status === 'cancelled' || c.status === 'rejected';

  const myAppointments = consultations.filter((c) => {
    if (statusFilter === 'upcoming') return isUpcoming(c);
    if (statusFilter === 'completed') return isCompleted(c);
    if (statusFilter === 'cancelled') return isCancelled(c);
    return true;
  });

  const previousRecords = consultations.filter((c) => isCompleted(c) || c.notes);

  const handleCancel = async (id: number) => {
    if (!window.confirm('Are you sure you want to cancel this appointment?')) return;
    setCancellingId(id);
    try {
      if (onCancelAppointment) {
        await onCancelAppointment(id);
      }
    } finally {
      setCancellingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header with Quick Action to Book */}
      <div className="ref-card p-6 border-l-4 border-[#0284C7] flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#0284C7]">
            <Calendar className="w-4 h-4" />
            <span>Patient Appointment Desk</span>
          </div>
          <h2 className="text-2xl font-black text-slate-900 mt-1">
            {lang === 'ta'
              ? 'மருத்துவ சந்திப்புகள் & ஆலோசனைகள்'
              : lang === 'hi'
                ? 'अपॉइंटमेंट्स एवं परामर्श'
                : 'Appointments & Consultations'}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Book visits with rural specialists, manage upcoming schedules, and join telehealth video consultations.
          </p>
        </div>

        <button
          type="button"
          onClick={onGoToDirectory}
          className="px-4 py-2.5 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs font-extrabold flex items-center gap-2 shadow-md shadow-sky-500/25 cursor-pointer transition-all"
        >
          <Plus className="w-4 h-4" />
          <span>Book Appointment</span>
        </button>
      </div>

      {/* Primary Section Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-sky-100 pb-3">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('my_appointments')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${activeTab === 'my_appointments'
              ? 'bg-[#0284C7] text-white shadow-xs'
              : 'bg-white text-slate-600 border border-sky-100 hover:bg-sky-50'
              }`}
          >
            My Appointments ({consultations.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('consultation_records')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${activeTab === 'consultation_records'
              ? 'bg-[#0284C7] text-white shadow-xs'
              : 'bg-white text-slate-600 border border-sky-100 hover:bg-sky-50'
              }`}
          >
            Consultation Records ({previousRecords.length})
          </button>
        </div>

        {activeTab === 'my_appointments' && (
          <div className="flex items-center gap-1.5 p-1 bg-sky-50/70 rounded-xl border border-sky-100 text-xs font-semibold">
            {(['all', 'upcoming', 'completed', 'cancelled'] as const).map((filter) => (
              <button
                key={filter}
                type="button"
                onClick={() => setStatusFilter(filter)}
                className={`px-2.5 py-1 rounded-lg capitalize transition-colors cursor-pointer ${statusFilter === filter
                  ? 'bg-white text-[#0284C7] font-bold shadow-xs'
                  : 'text-slate-500 hover:text-slate-900'
                  }`}
              >
                {filter}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* 1. MY APPOINTMENTS VIEW */}
      {activeTab === 'my_appointments' && (
        <div className="space-y-4">
          {myAppointments.length === 0 ? (
            <div className="ref-card p-12 text-center space-y-3">
              <Calendar className="w-12 h-12 text-slate-300 mx-auto" />
              <div className="text-sm font-bold text-slate-700">No appointments found</div>
              <p className="text-xs text-slate-400 max-w-sm mx-auto">
                You do not have any {statusFilter !== 'all' ? statusFilter : ''} appointments scheduled right now.
              </p>
              <button
                type="button"
                onClick={onGoToDirectory}
                className="mt-2 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0284C7] text-white text-xs font-bold cursor-pointer"
              >
                <span>Find Doctors & Book</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {myAppointments.map((c) => {
                const upcoming = isUpcoming(c);
                const completed = isCompleted(c);
                const cancelled = isCancelled(c);
                const matchedDoctor = doctors.find((d) => d.id === c.doctor_id);

                return (
                  <div
                    key={c.id}
                    className="ref-card p-5 space-y-4 border border-sky-100 hover:border-sky-300 transition-all flex flex-col justify-between"
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <img
                            src={
                              c.avatar_url ||
                              matchedDoctor?.avatar_url ||
                              'https://images.unsplash.com/photo-1622253692010-333f2da6031d?auto=format&fit=crop&w=150&q=80'
                            }
                            alt={c.doctor_name}
                            className="w-12 h-12 rounded-2xl object-cover border border-sky-100 shrink-0"
                          />
                          <div>
                            <h4 className="font-extrabold text-slate-900 text-sm">
                              {c.doctor_name || matchedDoctor?.full_name || 'Dr. Specialist'}
                            </h4>
                            <div className="text-xs text-[#0284C7] font-semibold">
                              {c.specialization_name || matchedDoctor?.specialization_name || 'General Medicine'}
                            </div>
                            <div className="text-[11px] text-slate-500">{c.hospital_name || 'Rural Clinic'}</div>
                          </div>
                        </div>

                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase inline-flex items-center gap-1 shrink-0 ${completed
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-100'
                            : cancelled
                              ? 'bg-rose-50 text-rose-700 border border-rose-100'
                              : 'bg-sky-50 text-[#0284C7] border border-sky-200'
                            }`}
                        >
                          {completed ? (
                            <CheckCircle className="w-3 h-3" />
                          ) : cancelled ? (
                            <XCircle className="w-3 h-3" />
                          ) : (
                            <AlertCircle className="w-3 h-3" />
                          )}
                          <span>{c.status || 'Scheduled'}</span>
                        </span>
                      </div>

                      {/* Scheduled Time & Consultation Type */}
                      <div className="grid grid-cols-2 gap-2 p-3 bg-sky-50/50 rounded-xl border border-sky-100 text-xs">
                        <div className="flex items-center gap-2 text-slate-700">
                          <Calendar className="w-4 h-4 text-[#0284C7]" />
                          <span>{c.scheduled_at?.slice(0, 10)}</span>
                        </div>
                        <div className="flex items-center gap-2 text-slate-700">
                          <Clock className="w-4 h-4 text-[#0284C7]" />
                          <span>
                            {c.scheduled_at && c.scheduled_at.includes('T')
                              ? new Date(c.scheduled_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                              : '10:30 AM'}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center justify-between text-xs text-slate-500 pt-1">
                        <span>
                          Type: <strong className="text-slate-800 capitalize">{c.consultation_type === 'video' || c.consultation_type === 'teleconsult' ? 'Video Teleconsult' : 'In-Person Visit'}</strong>
                        </span>
                        <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded text-[11px] border border-emerald-200">
                          {c.is_free ? 'Community Camp' : 'Verified Appointment'}
                        </span>
                      </div>
                    </div>

                    {/* Action Bar */}
                    <div className="pt-3 border-t border-sky-50 flex items-center justify-between gap-2">
                      {/* Video Call button if eligible or upcoming */}
                      {upcoming && (c.consultation_type === 'video' || c.consultation_type === 'teleconsult') ? (
                        <button
                          type="button"
                          onClick={() => {
                            if (onStartVideoCall && matchedDoctor) {
                              onStartVideoCall(matchedDoctor, c.id);
                            } else if (onStartVideoCall) {
                              onStartVideoCall({
                                id: c.doctor_id,
                                full_name: c.doctor_name,
                                avatar_url: c.avatar_url,
                                specialization_name: c.specialization_name,
                                hospital_name: c.hospital_name,
                              } as any, c.id);
                            }
                          }}
                          className="px-3.5 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs flex items-center gap-1.5 shadow-xs cursor-pointer"
                        >
                          <Video className="w-3.5 h-3.5" />
                          <span>Join Video Consultation</span>
                        </button>
                      ) : (
                        <div className="text-[11px] text-slate-400">
                          Ref: #{String(c.id).padStart(5, '0')}
                        </div>
                      )}

                      <div className="flex items-center gap-2">
                        {upcoming && !cancelled && (
                          <button
                            type="button"
                            disabled={cancellingId === c.id}
                            onClick={() => handleCancel(c.id)}
                            className="px-3 py-1.5 rounded-xl border border-rose-200 text-rose-600 hover:bg-rose-50 font-bold text-xs cursor-pointer disabled:opacity-50"
                          >
                            {cancellingId === c.id ? 'Cancelling...' : 'Cancel'}
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => generateConsultationPDF(c)}
                          className="p-2 rounded-xl bg-sky-50 hover:bg-sky-100 text-[#0284C7] font-bold text-xs cursor-pointer"
                          title="Download Appointment Summary"
                        >
                          <Download className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* 2. CONSULTATION RECORDS VIEW */}
      {activeTab === 'consultation_records' && (
        <div className="ref-card overflow-hidden border border-sky-100">
          {previousRecords.length === 0 ? (
            <div className="p-12 text-center text-slate-400 text-xs">
              No previous completed consultation records yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-sky-50/60 text-slate-600 uppercase text-[10px] font-bold border-b border-sky-100">
                  <tr>
                    <th className="p-4">Doctor</th>
                    <th className="p-4">Specialization</th>
                    <th className="p-4">Date</th>
                    <th className="p-4">Type</th>
                    <th className="p-4">Status</th>
                    <th className="p-4">Physician Notes</th>
                    <th className="p-4 text-right">PDF</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-sky-50 text-slate-700">
                  {previousRecords.map((c) => (
                    <tr key={c.id} className="hover:bg-sky-50/40 transition-colors">
                      <td className="p-4 font-bold text-slate-900 flex items-center gap-2">
                        <img
                          src={
                            c.avatar_url ||
                            'https://images.unsplash.com/photo-1622253692010-333f2da6031d?auto=format&fit=crop&w=150&q=80'
                          }
                          alt={c.doctor_name}
                          className="w-8 h-8 rounded-full object-cover border border-sky-100"
                        />
                        <span>{c.doctor_name}</span>
                      </td>
                      <td className="p-4 text-[#0284C7] font-semibold">{c.specialization_name}</td>
                      <td className="p-4 whitespace-nowrap">{c.scheduled_at?.slice(0, 10)}</td>
                      <td className="p-4 capitalize">
                        {c.consultation_type === 'video' || c.consultation_type === 'teleconsult'
                          ? 'Video Call'
                          : 'In-Person'}
                      </td>
                      <td className="p-4">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-100">
                          {c.status}
                        </span>
                      </td>
                      <td className="p-4 max-w-xs">
                        <p className="text-slate-600 text-xs truncate">
                          {c.notes || 'Routine consultation completed. Advice shared with patient.'}
                        </p>
                      </td>
                      <td className="p-4 text-right">
                        <button
                          type="button"
                          onClick={() => generateConsultationPDF(c)}
                          className="p-1.5 rounded-lg bg-[#0284C7] hover:bg-[#0369A1] text-white cursor-pointer shadow-xs inline-flex items-center gap-1 font-semibold text-xs"
                          title="Download Consultation PDF"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span className="hidden sm:inline">PDF</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
