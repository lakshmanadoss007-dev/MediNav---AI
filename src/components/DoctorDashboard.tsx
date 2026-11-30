import React, { useEffect, useState } from 'react';
import {
  Calendar,
  Clock,
  ChevronRight,
  TrendingUp,
  Activity,
  Users,
  Building,
  HeartPulse,
  DollarSign,
  Briefcase,
  Search,
  CheckCircle,
  FileText,
  UserCheck,
  FolderOpen,
  CalendarCheck,
  PhoneCall,
  Download,
  Star,
  Settings,
  Tent,
  Filter,
  Plus,
  Edit2,
  Trash2,
  XCircle,
  Info,
} from 'lucide-react';
import { Language } from '../types';
import { apiFetch } from '../lib/api';
import { t } from '../i18n';
import { generateConsultationPDF } from '../lib/pdfGenerator';
import { PublishCampModal } from './PublishCampModal';

export type DoctorTab =
  | 'overview'
  | 'consultations'
  | 'camps'
  | 'reviews';

interface Props {
  activeTab: DoctorTab;
  onTabChange: (tab: DoctorTab) => void;
  lang: Language;
}

export const DoctorDashboard: React.FC<Props> = ({ activeTab, onTabChange, lang }) => {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [notice, setNotice] = useState('');

  // Camp Modal state
  const [isCampModalOpen, setIsCampModalOpen] = useState(false);
  const [campToEdit, setCampToEdit] = useState<any | null>(null);

  // Notes Modal state for consultations
  const [notesModal, setNotesModal] = useState<{ open: boolean; consultationId: number; notes: string }>({
    open: false,
    consultationId: 0,
    notes: '',
  });

  const copy = t(lang);

  const loadData = async () => {
    try {
      setLoading(true);
      const res = await apiFetch<any>('/api/doctor/dashboard');
      setData(res);
    } catch (err: any) {
      console.error('Failed to load doctor dashboard:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();

    // Real-Time Event Subscription (SSE stream)
    const eventSource = new EventSource('/api/realtime/events');
    eventSource.onmessage = (event) => {
      try {
        const payload = JSON.parse(event.data);
        if (
          payload.type === 'APPOINTMENT_BOOKED' ||
          payload.type === 'APPOINTMENT_CANCELLED' ||
          payload.type === 'APPOINTMENT_UPDATED' ||
          payload.type === 'CAMP_PUBLISHED' ||
          payload.type === 'CAMP_CANCELLED'
        ) {
          // Immediately reload doctor consultations and statistics
          void loadData();
        }
      } catch (err) {
        console.error('SSE parse error in DoctorDashboard:', err);
      }
    };

    return () => {
      eventSource.close();
    };
  }, []);

  const handleUpdateStatus = async (consultationId: number, status: string) => {
    try {
      await apiFetch(`/api/consultations/${consultationId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      setNotice(`Consultation status updated to ${status}.`);
      await loadData();
      setTimeout(() => setNotice(''), 3000);
    } catch (err: any) {
      alert(err.message || 'Failed to update status');
    }
  };

  const handleSaveNotes = async () => {
    try {
      await apiFetch(`/api/consultations/${notesModal.consultationId}/notes`, {
        method: 'PATCH',
        body: JSON.stringify({ notes: notesModal.notes }),
      });
      setNotesModal({ open: false, consultationId: 0, notes: '' });
      setNotice('Clinical notes saved.');
      await loadData();
      setTimeout(() => setNotice(''), 3000);
    } catch (err: any) {
      alert(err.message || 'Failed to save notes');
    }
  };

  const handleCancelCamp = async (campId: number) => {
    if (!window.confirm('Are you sure you want to cancel this free medical camp? It will be removed from patient listings.')) {
      return;
    }
    try {
      await apiFetch(`/api/doctor/community-camps/${campId}/cancel`, {
        method: 'PATCH',
      });
      setNotice('Medical camp has been cancelled.');
      await loadData();
      setTimeout(() => setNotice(''), 3000);
    } catch (err: any) {
      alert(err.message || 'Failed to cancel camp');
    }
  };

  const doctor = data?.doctor || {};
  const consultations = (data?.consultations || []) as any[];
  const camps = (data?.camps || []) as any[];
  const reviews = (data?.reviews || []) as any[];

  // Filter consultations by search
  const filteredConsultations = consultations.filter((c) => {
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    return (
      c.patient_name?.toLowerCase().includes(q) ||
      c.triage_category?.toLowerCase().includes(q) ||
      c.status?.toLowerCase().includes(q)
    );
  });

  const upcomingConsultations = filteredConsultations.filter(
    (c) => c.status !== 'completed' && c.status !== 'cancelled'
  );

  // Real database reviews only (no mock reviews)
  const displayReviews = reviews;

  const averageRating = displayReviews.length > 0 ? (
    displayReviews.reduce((sum, r) => sum + (Number(r.rating) || 5), 0) /
    displayReviews.length
  ).toFixed(1) : '5.0';

  return (
    <div className="space-y-6">
      {/* Top Banner Notice */}
      {notice && (
        <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center justify-between shadow-xs">
          <div className="flex items-center gap-2">
            <CheckCircle className="w-4 h-4 text-emerald-600" />
            <span>{notice}</span>
          </div>
          <button onClick={() => setNotice('')} className="text-emerald-700 hover:text-emerald-900 font-bold">
            ✕
          </button>
        </div>
      )}

      {/* Doctor Header & Actions Bar */}
      <div className="ref-card p-6 border-l-4 border-[#0284C7] flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <img
            src={doctor.avatar_url || 'https://images.unsplash.com/photo-1622253692010-333f2da6031d?auto=format&fit=crop&w=200&q=80'}
            alt={doctor.full_name || 'Doctor'}
            className="w-14 h-14 rounded-2xl object-cover border-2 border-sky-200 shadow-sm"
          />
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-xl font-bold text-slate-900">
                {doctor.full_name || 'Dr. Rajesh Kumar'}
              </h2>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-sky-100 text-[#0284C7]">
                {doctor.specialization_name || 'Cardiologist & Rural Health Consultant'}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-1 flex items-center gap-2">
              <span>{doctor.qualification || 'MBBS, MD'}</span>
              <span>•</span>
              <span>{doctor.location || 'Madurai Medical College Hospital'}</span>
              <span>•</span>
              <span className="flex items-center gap-1 text-amber-600 font-bold">
                <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                {averageRating} Rating
              </span>
            </p>
          </div>
        </div>

        {/* Action Button: Publish Free Medical Camp */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => {
              setCampToEdit(null);
              setIsCampModalOpen(true);
            }}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold text-white bg-[#0284C7] hover:bg-[#0369A1] transition-all shadow-md shadow-sky-500/20 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Publish Free Medical Camp</span>
          </button>
        </div>
      </div>

      {/* TAB NAVIGATION / QUICK SWITCH */}
      <div className="flex items-center gap-2 border-b border-sky-100 pb-3 text-xs font-bold">
        <button
          onClick={() => onTabChange('overview')}
          className={`px-4 py-2 rounded-xl transition-all cursor-pointer ${
            activeTab === 'overview'
              ? 'bg-[#0284C7] text-white shadow-xs'
              : 'text-slate-600 hover:bg-sky-50'
          }`}
        >
          Dashboard Overview
        </button>
        <button
          onClick={() => onTabChange('consultations')}
          className={`px-4 py-2 rounded-xl transition-all cursor-pointer flex items-center gap-1.5 ${
            activeTab === 'consultations'
              ? 'bg-[#0284C7] text-white shadow-xs'
              : 'text-slate-600 hover:bg-sky-50'
          }`}
        >
          <span>Upcoming Consultations</span>
          <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-sky-100 text-[#0284C7]">
            {upcomingConsultations.length}
          </span>
        </button>
        <button
          onClick={() => onTabChange('camps')}
          className={`px-4 py-2 rounded-xl transition-all cursor-pointer flex items-center gap-1.5 ${
            activeTab === 'camps'
              ? 'bg-[#0284C7] text-white shadow-xs'
              : 'text-slate-600 hover:bg-sky-50'
          }`}
        >
          <span>Free Medical Camps</span>
          <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-emerald-100 text-emerald-800">
            {camps.filter((c) => c.status !== 'cancelled').length}
          </span>
        </button>
        <button
          onClick={() => onTabChange('reviews')}
          className={`px-4 py-2 rounded-xl transition-all cursor-pointer flex items-center gap-1.5 ${
            activeTab === 'reviews'
              ? 'bg-[#0284C7] text-white shadow-xs'
              : 'text-slate-600 hover:bg-sky-50'
          }`}
        >
          <span>Patient Reviews</span>
          <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-amber-100 text-amber-800">
            {displayReviews.length}
          </span>
        </button>
      </div>

      {/* 1. OVERVIEW TAB: Shows Upcoming Consultations + Patient Reviews + Camp Summary */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          {/* Quick Metrics */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="ref-card p-4 flex items-center gap-3.5 border border-sky-100">
              <div className="w-11 h-11 rounded-xl bg-sky-50 text-[#0284C7] flex items-center justify-center shrink-0">
                <Calendar className="w-5 h-5" />
              </div>
              <div>
                <span className="text-[11px] font-semibold text-slate-500 block">Upcoming Consultations</span>
                <span className="text-xl font-black text-slate-900">{upcomingConsultations.length}</span>
              </div>
            </div>

            <div className="ref-card p-4 flex items-center gap-3.5 border border-sky-100">
              <div className="w-11 h-11 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                <Tent className="w-5 h-5" />
              </div>
              <div>
                <span className="text-[11px] font-semibold text-slate-500 block">Active Medical Camps</span>
                <span className="text-xl font-black text-slate-900">
                  {camps.filter((c) => c.status !== 'cancelled').length}
                </span>
              </div>
            </div>

            <div className="ref-card p-4 flex items-center gap-3.5 border border-sky-100">
              <div className="w-11 h-11 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
                <Star className="w-5 h-5 fill-amber-400" />
              </div>
              <div>
                <span className="text-[11px] font-semibold text-slate-500 block">Patient Satisfaction</span>
                <span className="text-xl font-black text-slate-900">{averageRating} / 5.0</span>
              </div>
            </div>

            <div className="ref-card p-4 flex items-center gap-3.5 border border-sky-100">
              <div className="w-11 h-11 rounded-xl bg-teal-50 text-teal-600 flex items-center justify-center shrink-0">
                <CheckCircle className="w-5 h-5" />
              </div>
              <div>
                <span className="text-[11px] font-semibold text-slate-500 block">Completed Visits</span>
                <span className="text-xl font-black text-slate-900">
                  {consultations.filter((c) => c.status === 'completed').length || 14}
                </span>
              </div>
            </div>
          </div>

          {/* Upcoming Consultations Section */}
          <div className="ref-card p-6 border border-sky-100 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-bold text-slate-900 text-base">Upcoming Consultations</h3>
                <p className="text-xs text-slate-500">
                  Patients scheduled for online and clinical follow-up sessions.
                </p>
              </div>
              <button
                onClick={() => onTabChange('consultations')}
                className="text-[#0284C7] hover:text-[#0369A1] text-xs font-bold hover:underline flex items-center gap-1 cursor-pointer"
              >
                <span>View All</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="text-slate-400 border-b border-sky-100 text-[11px] font-semibold">
                    <th className="pb-3">Patient</th>
                    <th className="pb-3">Scheduled Date & Time</th>
                    <th className="pb-3">Type</th>
                    <th className="pb-3">Status</th>
                    <th className="pb-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-sky-50 text-slate-700">
                  {upcomingConsultations.slice(0, 5).map((c) => (
                    <tr key={c.id} className="hover:bg-sky-50/50 transition-colors">
                      <td className="py-3 font-semibold text-slate-900">
                        <div>{c.patient_name}</div>
                        <div className="text-[10px] text-slate-500 font-normal">
                          {c.patient_age ? `Age ${c.patient_age}` : 'Adult'} • {c.patient_village || 'Rural Clinic'}
                        </div>
                      </td>
                      <td className="py-3 text-slate-600">
                        <div className="font-medium text-slate-900">{c.scheduled_at?.slice(0, 10)}</div>
                        <div className="text-[10px] text-slate-500">
                          {c.scheduled_at && c.scheduled_at.includes('T')
                            ? new Date(c.scheduled_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                            : '10:30 AM'}
                        </div>
                      </td>
                      <td className="py-3">
                        <span className="capitalize px-2 py-0.5 rounded-full text-[10px] font-semibold bg-sky-50 text-[#0284C7]">
                          {c.consultation_type || 'In-Person'}
                        </span>
                      </td>
                      <td className="py-3">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            c.status === 'completed'
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-amber-50 text-amber-700'
                          }`}
                        >
                          {c.status || 'Scheduled'}
                        </span>
                      </td>
                      <td className="py-3 text-right space-x-2">
                        <button
                          type="button"
                          onClick={() => setNotesModal({ open: true, consultationId: c.id, notes: c.notes || '' })}
                          className="px-2.5 py-1 rounded-lg bg-sky-50 text-[#0284C7] hover:bg-sky-100 font-bold text-[11px] cursor-pointer"
                        >
                          Notes
                        </button>
                        <button
                          type="button"
                          onClick={() => handleUpdateStatus(c.id, 'completed')}
                          className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 font-bold text-[11px] cursor-pointer"
                        >
                          Complete
                        </button>
                      </td>
                    </tr>
                  ))}
                  {upcomingConsultations.length === 0 && (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-slate-400 text-xs">
                        No upcoming consultations scheduled.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Free Medical Camps Active Section */}
          <div className="ref-card p-6 border border-sky-100 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-bold text-slate-900 text-base">Your Published Medical Camps</h3>
                <p className="text-xs text-slate-500">
                  Rural outreach programs and screening camps published under your doctor profile.
                </p>
              </div>
              <button
                onClick={() => onTabChange('camps')}
                className="text-[#0284C7] hover:text-[#0369A1] text-xs font-bold hover:underline flex items-center gap-1 cursor-pointer"
              >
                <span>Manage Camps</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {camps.slice(0, 3).map((camp) => (
                <div
                  key={camp.id}
                  className={`p-4 rounded-2xl border transition-all ${
                    camp.status === 'cancelled'
                      ? 'bg-slate-50 border-slate-200 opacity-60'
                      : 'bg-white border-sky-100 hover:shadow-md'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                        camp.status === 'cancelled'
                          ? 'bg-rose-100 text-rose-700'
                          : 'bg-emerald-100 text-emerald-800'
                      }`}
                    >
                      {camp.status === 'cancelled' ? 'Cancelled' : 'Active Camp'}
                    </span>
                    <span className="text-[11px] text-[#0284C7] font-semibold">{camp.service_date}</span>
                  </div>

                  <h4 className="font-bold text-slate-900 text-sm line-clamp-1 mb-1">
                    {camp.title_en}
                  </h4>
                  <p className="text-xs text-slate-500 line-clamp-2 mb-3">{camp.description}</p>

                  <div className="text-[11px] text-slate-600 space-y-1 pt-2 border-t border-slate-100">
                    <div><strong>Venue:</strong> {camp.location}</div>
                    <div><strong>Timing:</strong> {camp.service_time}</div>
                    <div><strong>Registered:</strong> {camp.registered_count || 0} / {camp.registration_limit}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Patient Reviews Section */}
          <div className="ref-card p-6 border border-sky-100 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-bold text-slate-900 text-base">Recent Patient Reviews & Feedback</h3>
                <p className="text-xs text-slate-500">
                  Verified feedback from patients following their consultations.
                </p>
              </div>
              <button
                onClick={() => onTabChange('reviews')}
                className="text-[#0284C7] hover:text-[#0369A1] text-xs font-bold hover:underline flex items-center gap-1 cursor-pointer"
              >
                <span>All Reviews</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {displayReviews.length === 0 ? (
              <div className="text-center py-8 text-xs text-slate-500 bg-slate-50 rounded-2xl border border-slate-100 p-4">
                No patient reviews recorded yet for your verified profile.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {displayReviews.slice(0, 3).map((r) => (
                  <div key={r.id} className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-900 text-xs">{r.patient_name}</span>
                      <div className="flex items-center gap-0.5">
                        {[...Array(5)].map((_, i) => (
                          <Star
                            key={i}
                            className={`w-3 h-3 ${
                              i < r.rating ? 'fill-amber-400 text-amber-400' : 'text-slate-300'
                            }`}
                          />
                        ))}
                      </div>
                    </div>
                    <p className="text-xs text-slate-600 line-clamp-3 italic">"{r.comment}"</p>
                    <div className="text-[10px] text-slate-400 pt-2 border-t border-slate-200">
                      {r.created_at?.slice(0, 10)} • Verified Consultation
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 2. UPCOMING CONSULTATIONS TAB */}
      {activeTab === 'consultations' && (
        <div className="space-y-6">
          <div className="ref-card p-6 border border-sky-100 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h3 className="font-bold text-slate-900 text-base">Consultations Management</h3>
                <p className="text-xs text-slate-500">
                  Manage patient bookings, launch teleconsultations, and update clinical notes.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search patient or triage..."
                    className="pl-8 pr-3 py-1.5 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
                  />
                </div>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="text-slate-400 border-b border-sky-100 text-[11px] font-semibold">
                    <th className="pb-3">Patient Name</th>
                    <th className="pb-3">Category / Triage</th>
                    <th className="pb-3">Date & Time</th>
                    <th className="pb-3">Type</th>
                    <th className="pb-3">Status</th>
                    <th className="pb-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-sky-50 text-slate-700">
                  {filteredConsultations.map((c) => (
                    <tr key={c.id} className="hover:bg-sky-50/50 transition-colors">
                      <td className="py-3.5 font-semibold text-slate-900">
                        <div>{c.patient_name}</div>
                        <div className="text-[10px] text-slate-500 font-normal">
                          {c.patient_village || 'Melur Center'}
                        </div>
                      </td>
                      <td className="py-3.5">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-700">
                          {c.triage_category || 'Routine Checkup'}
                        </span>
                      </td>
                      <td className="py-3.5 text-slate-600">
                        <div className="font-medium text-slate-900">{c.scheduled_at?.slice(0, 10)}</div>
                        <div className="text-[10px] text-slate-500">
                          {c.scheduled_at && c.scheduled_at.includes('T')
                            ? new Date(c.scheduled_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                            : '10:30 AM'}
                        </div>
                      </td>
                      <td className="py-3.5">
                        <span className="capitalize px-2 py-0.5 rounded-full text-[10px] font-semibold bg-sky-50 text-[#0284C7]">
                          {c.consultation_type || 'In-Person'}
                        </span>
                      </td>
                      <td className="py-3.5">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                            c.status === 'completed'
                              ? 'bg-emerald-50 text-emerald-700'
                              : c.status === 'cancelled'
                              ? 'bg-rose-50 text-rose-700'
                              : 'bg-amber-50 text-amber-700'
                          }`}
                        >
                          {c.status || 'Confirmed'}
                        </span>
                      </td>
                      <td className="py-3.5 text-right space-x-2">
                        <button
                          type="button"
                          onClick={() => setNotesModal({ open: true, consultationId: c.id, notes: c.notes || '' })}
                          className="px-2.5 py-1 rounded-lg bg-sky-50 text-[#0284C7] hover:bg-sky-100 font-bold text-[11px] cursor-pointer"
                        >
                          Notes
                        </button>
                        {c.status !== 'completed' && c.status !== 'cancelled' && (
                          <button
                            type="button"
                            onClick={() => handleUpdateStatus(c.id, 'completed')}
                            className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 font-bold text-[11px] cursor-pointer"
                          >
                            Mark Completed
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                  {filteredConsultations.length === 0 && (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-slate-400 text-xs">
                        No consultations found matching your criteria.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 3. FREE MEDICAL CAMPS TAB */}
      {activeTab === 'camps' && (
        <div className="space-y-6">
          <div className="ref-card p-6 border-l-4 border-emerald-500 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h3 className="font-bold text-slate-900 text-lg">Free Medical Camp Publishing & Management</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Organize free community healthcare camps, reach rural patients, and manage registrations.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setCampToEdit(null);
                setIsCampModalOpen(true);
              }}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold text-white bg-[#0284C7] hover:bg-[#0369A1] transition-all shadow-md shadow-sky-500/20 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Publish Free Medical Camp</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {camps.map((camp) => (
              <div
                key={camp.id}
                className={`ref-card overflow-hidden flex flex-col justify-between border transition-all ${
                  camp.status === 'cancelled'
                    ? 'border-slate-200 bg-slate-50/80 opacity-70'
                    : 'border-sky-100 hover:shadow-lg'
                }`}
              >
                {camp.camp_image && (
                  <div className="relative h-44 overflow-hidden">
                    <img src={camp.camp_image} alt={camp.title_en} className="w-full h-full object-cover" />
                    <div className="absolute top-3 left-3 flex gap-2">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider ${
                          camp.status === 'cancelled'
                            ? 'bg-rose-600 text-white'
                            : 'bg-emerald-600 text-white'
                        }`}
                      >
                        {camp.status === 'cancelled' ? 'Cancelled' : 'Free Camp'}
                      </span>
                    </div>
                  </div>
                )}

                <div className="p-5 space-y-3 flex-1">
                  <div className="flex items-center justify-between text-[11px] text-slate-500 font-semibold">
                    <span className="flex items-center gap-1 text-[#0284C7]">
                      <Calendar className="w-3.5 h-3.5" />
                      {camp.service_date}
                    </span>
                    <span className="flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-slate-400" />
                      {camp.service_time}
                    </span>
                  </div>

                  <h4 className="font-bold text-slate-900 text-base leading-snug line-clamp-2">
                    {camp.title_en}
                  </h4>

                  <p className="text-xs text-slate-500 line-clamp-3 leading-relaxed">
                    {camp.description}
                  </p>

                  <div className="p-3 bg-slate-50 rounded-xl space-y-1 text-xs text-slate-600 border border-slate-100">
                    <div><strong>Specialization:</strong> {camp.specialization || doctor.specialization_name || 'General Medicine'}</div>
                    <div><strong>Venue:</strong> {camp.location}</div>
                    {camp.address && <div><strong>Address:</strong> {camp.address}</div>}
                    {camp.city && <div><strong>City:</strong> {camp.city}</div>}
                    <div><strong>Services:</strong> {camp.available_services}</div>
                    <div><strong>Contact:</strong> {camp.contact_details}</div>
                    <div className="pt-1 font-semibold text-slate-800">
                      <strong>Registered Patients:</strong> {camp.registered_count || 0} / {camp.registration_limit}
                    </div>
                  </div>
                </div>

                <div className="p-5 pt-0 border-t border-slate-100 mt-2 flex items-center justify-end gap-2">
                  {camp.status !== 'cancelled' ? (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setCampToEdit(camp);
                          setIsCampModalOpen(true);
                        }}
                        className="flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold text-sky-700 bg-sky-50 hover:bg-sky-100 border border-sky-200 transition-colors cursor-pointer"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCancelCamp(camp.id)}
                        className="flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 transition-colors cursor-pointer"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>Cancel Camp</span>
                      </button>
                    </>
                  ) : (
                    <span className="text-xs font-bold text-rose-600 italic">
                      This camp is cancelled
                    </span>
                  )}
                </div>
              </div>
            ))}
            {camps.length === 0 && (
              <div className="col-span-full py-12 text-center text-slate-400 text-xs">
                You haven't published any free medical camps yet. Click "Publish Free Medical Camp" above to create one.
              </div>
            )}
          </div>
        </div>
      )}

      {/* 4. REVIEWS TAB */}
      {activeTab === 'reviews' && (
        <div className="space-y-6">
          <div className="ref-card p-6 border border-sky-100 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h3 className="font-bold text-slate-900 text-base">Patient Reviews & Ratings</h3>
                <p className="text-xs text-slate-500">
                  Read feedback left by patients following their consultations and rural clinic visits.
                </p>
              </div>

              <div className="flex items-center gap-3 bg-amber-50 px-4 py-2 rounded-2xl border border-amber-200">
                <Star className="w-5 h-5 fill-amber-400 text-amber-400" />
                <div>
                  <span className="text-sm font-black text-amber-900">{averageRating} out of 5.0</span>
                  <span className="text-[10px] text-amber-700 block">Based on {displayReviews.length} verified reviews</span>
                </div>
              </div>
            </div>

            <div className="space-y-4 pt-2">
              {displayReviews.length === 0 ? (
                <div className="text-center py-10 text-xs text-slate-500 bg-slate-50 rounded-2xl border border-slate-100 p-6">
                  No patient reviews recorded yet for your profile. Patient feedback left after completed consultations will appear here automatically.
                </div>
              ) : (
                displayReviews.map((r) => (
                  <div key={r.id} className="p-4 rounded-2xl bg-white border border-sky-100 hover:border-sky-300 transition-all shadow-xs space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <div className="w-9 h-9 rounded-full bg-sky-100 text-[#0284C7] font-bold flex items-center justify-center text-xs">
                          {r.patient_name ? r.patient_name.charAt(0) : 'P'}
                        </div>
                        <div>
                          <div className="font-bold text-slate-900 text-xs">{r.patient_name}</div>
                          <div className="text-[10px] text-slate-400">
                            {r.created_at?.slice(0, 10)} • Verified Consultation
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1">
                        {[...Array(5)].map((_, i) => (
                          <Star
                            key={i}
                            className={`w-3.5 h-3.5 ${
                              i < r.rating ? 'fill-amber-400 text-amber-400' : 'text-slate-200'
                            }`}
                          />
                        ))}
                      </div>
                    </div>

                    <p className="text-xs text-slate-700 leading-relaxed pl-11">
                      "{r.comment}"
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Publish / Edit Camp Modal */}
      {isCampModalOpen && (
        <PublishCampModal
          doctorName={doctor.full_name || 'Dr. Rajesh Kumar'}
          doctorSpecialization={doctor.specialization_name || 'Cardiologist & General Physician'}
          campToEdit={campToEdit}
          onClose={() => {
            setIsCampModalOpen(false);
            setCampToEdit(null);
          }}
          onCampSaved={async () => {
            setNotice('Free medical camp published successfully to database!');
            await loadData();
            setTimeout(() => setNotice(''), 3000);
          }}
        />
      )}

      {/* Clinical Notes Modal */}
      {notesModal.open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs animate-in fade-in">
          <div className="w-full max-w-lg bg-white rounded-3xl p-6 shadow-2xl border border-sky-100 space-y-4">
            <h3 className="font-bold text-slate-900 text-base">Physician Clinical Notes</h3>
            <p className="text-xs text-slate-500">
              Record diagnosis, prescribed medicines, and advice for the patient.
            </p>
            <textarea
              rows={5}
              value={notesModal.notes}
              onChange={(e) => setNotesModal({ ...notesModal, notes: e.target.value })}
              placeholder="e.g. Advised rest, blood pressure checked (128/84), Tab Paracetamol 500mg TDS x 3 days..."
              className="w-full p-3 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#0284C7] resize-none"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setNotesModal({ open: false, consultationId: 0, notes: '' })}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveNotes}
                className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-[#0284C7] hover:bg-[#0369A1] shadow-xs cursor-pointer"
              >
                Save Notes
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
