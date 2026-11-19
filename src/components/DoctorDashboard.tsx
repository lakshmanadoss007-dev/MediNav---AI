import React, { useEffect, useState } from 'react';
import {
  Calendar,
  Clock,
  MapPin,
  Stethoscope,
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
  AlertCircle,
  Star,
  Settings,
  Tent,
  Filter,
} from 'lucide-react';
import { Language } from '../types';
import { apiFetch } from '../lib/api';
import { t } from '../i18n';
import { generateSymptomReportPDF, generateConsultationPDF } from '../lib/pdfGenerator';

export type DoctorTab =
  | 'overview'
  | 'assignments'
  | 'departments'
  | 'doctors'
  | 'clinics'
  | 'symptoms'
  | 'patients'
  | 'reports'
  | 'consultations'
  | 'profile'
  | 'schedule'
  | 'community'
  | 'camps'
  | 'analytics'
  | 'settings';

interface Props {
  activeTab: DoctorTab;
  onTabChange: (tab: DoctorTab) => void;
  lang: Language;
}

export const DoctorDashboard: React.FC<Props> = ({ activeTab, onTabChange, lang }) => {
  const [data, setData] = useState<any>(null);
  const [clinics, setClinics] = useState<any[]>([]);
  const [departments, setDepartments] = useState<any[]>([]);
  const [allDoctors, setAllDoctors] = useState<any[]>([]);
  const [symptomsFeed, setSymptomsFeed] = useState<any[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [notice, setNotice] = useState('');

  // Profile Form State
  const [profileForm, setProfileForm] = useState({
    fullName: '',
    qualification: '',
    experienceYears: 10,
    location: '',
    contactNumber: '',
    consultationFee: 150,
    communityServicesNote: '',
  });

  // Free Camp Form State
  const [campForm, setCampForm] = useState({
    titleEn: '',
    description: '',
    serviceDate: '2026-11-30',
    serviceTime: '09:30 AM - 02:00 PM',
    location: 'Melur Panchayat Community Center',
    contactDetails: '+91-94431-22001',
    registrationLimit: 100,
    campImage: 'https://images.unsplash.com/photo-1576091160399-112ba8d25d1d?auto=format&fit=crop&w=600&q=80',
  });

  const [savingCamp, setSavingCamp] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [notesModal, setNotesModal] = useState<{ open: boolean; consultationId: number; notes: string }>({
    open: false,
    consultationId: 0,
    notes: '',
  });

  const copy = t(lang);

  const loadData = async () => {
    try {
      const [dashRes, clinicsRes, deptsRes, docsRes, sympRes] = await Promise.all([
        apiFetch<any>('/api/doctor/dashboard'),
        apiFetch<{ clinics: any[] }>('/api/clinics'),
        apiFetch<{ departments: any[] }>('/api/departments'),
        apiFetch<{ doctors: any[] }>('/api/all-doctors'),
        apiFetch<{ symptoms: any[] }>('/api/symptoms/feed'),
      ]);

      setData(dashRes);
      setClinics(clinicsRes.clinics || []);
      setDepartments(deptsRes.departments || []);
      setAllDoctors(docsRes.doctors || []);
      setSymptomsFeed(sympRes.symptoms || []);

      if (dashRes.doctor) {
        setProfileForm({
          fullName: dashRes.doctor.full_name || '',
          qualification: dashRes.doctor.qualification || 'MBBS, MD',
          experienceYears: dashRes.doctor.experience_years || 10,
          location: dashRes.doctor.location || '',
          contactNumber: dashRes.doctor.contact_number || '',
          consultationFee: dashRes.doctor.consultation_fee || 150,
          communityServicesNote: dashRes.doctor.community_services_note || '',
        });
      }
    } catch (err: any) {
      console.error('Error fetching doctor dashboard:', err);
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  const handleUpdateStatus = async (consultationId: number, status: 'accepted' | 'rejected' | 'completed') => {
    try {
      await apiFetch(`/api/consultations/${consultationId}/status`, {
        method: 'PUT',
        body: JSON.stringify({ status }),
      });
      setNotice(`Consultation #${consultationId} status marked as ${status.toUpperCase()}`);
      setTimeout(() => setNotice(''), 3000);
      void loadData();
    } catch (err: any) {
      alert(err.message || 'Failed to update consultation');
    }
  };

  const handleSaveNotes = async () => {
    try {
      await apiFetch(`/api/consultations/${notesModal.consultationId}/status`, {
        method: 'PUT',
        body: JSON.stringify({ notes: notesModal.notes }),
      });
      setNotesModal({ open: false, consultationId: 0, notes: '' });
      setNotice('Clinical notes saved successfully!');
      setTimeout(() => setNotice(''), 3000);
      void loadData();
    } catch (err: any) {
      alert(err.message || 'Failed to save notes');
    }
  };

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await apiFetch('/api/doctor/profile', {
        method: 'PUT',
        body: JSON.stringify(profileForm),
      });
      setNotice('Profile & clinical availability saved successfully!');
      setTimeout(() => setNotice(''), 3000);
      void loadData();
    } catch (err: any) {
      alert(err.message || 'Profile update failed');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleCreateCamp = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingCamp(true);
    try {
      await apiFetch('/api/doctor/community-camps', {
        method: 'POST',
        body: JSON.stringify(campForm),
      });
      setNotice('New Free Medical Camp created and published to all rural patients!');
      setTimeout(() => setNotice(''), 4000);
      void loadData();
    } catch (err: any) {
      alert(err.message || 'Failed to create medical camp');
    } finally {
      setSavingCamp(false);
    }
  };

  return (
    <div className="space-y-6">
      {notice && (
        <div className="p-4 rounded-2xl bg-sky-50 border border-sky-300 text-[#0284C7] text-xs font-bold flex items-center justify-between shadow-xs">
          <span>✓ {notice}</span>
          <button onClick={() => setNotice('')} className="text-slate-400 hover:text-slate-600">✕</button>
        </div>
      )}

      {/* 1. OVERVIEW TAB */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          {/* Top Metric Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="ref-card p-5 flex items-center gap-4 border-l-4 border-[#0284C7]">
              <div className="w-12 h-12 rounded-2xl bg-sky-100 text-[#0284C7] flex items-center justify-center shrink-0">
                <Users className="w-6 h-6" />
              </div>
              <div>
                <div className="text-2xl font-black text-slate-900">{data?.metrics?.totalPatients || 128}</div>
                <div className="text-xs text-slate-500 font-medium">Assigned Patients</div>
              </div>
            </div>

            <div className="ref-card p-5 flex items-center gap-4 border-l-4 border-teal-500">
              <div className="w-12 h-12 rounded-2xl bg-teal-100 text-teal-700 flex items-center justify-center shrink-0">
                <CalendarCheck className="w-6 h-6" />
              </div>
              <div>
                <div className="text-2xl font-black text-slate-900">{data?.metrics?.pendingConsultations || 14}</div>
                <div className="text-xs text-slate-500 font-medium">Pending Consultations</div>
              </div>
            </div>

            <div className="ref-card p-5 flex items-center gap-4 border-l-4 border-indigo-500">
              <div className="w-12 h-12 rounded-2xl bg-indigo-100 text-indigo-700 flex items-center justify-center shrink-0">
                <Activity className="w-6 h-6" />
              </div>
              <div>
                <div className="text-2xl font-black text-slate-900">{data?.metrics?.completedConsultations || 86}</div>
                <div className="text-xs text-slate-500 font-medium">Completed Reviews</div>
              </div>
            </div>

            <div className="ref-card p-5 flex items-center gap-4 border-l-4 border-emerald-500">
              <div className="w-12 h-12 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                <DollarSign className="w-6 h-6" />
              </div>
              <div>
                <div className="text-2xl font-black text-slate-900">₹{data?.doctor?.consultation_fee || 150}</div>
                <div className="text-xs text-slate-500 font-medium">Standard Rural Fee</div>
              </div>
            </div>
          </div>

          {/* Action Row */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Consultations Review Table */}
            <div className="lg:col-span-8 ref-card p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-extrabold text-slate-900 text-sm">Upcoming Consultations & Reviews</h3>
                  <p className="text-xs text-slate-400">Accept, reject, or attach clinical prescriptions</p>
                </div>
                <button
                  type="button"
                  onClick={() => onTabChange('consultations')}
                  className="text-xs font-bold text-[#0284C7] hover:underline cursor-pointer"
                >
                  {copy.actions.viewAll}
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="text-slate-400 border-b border-sky-100 text-[11px] font-semibold">
                      <th className="pb-3">Patient</th>
                      <th className="pb-3">Scheduled At</th>
                      <th className="pb-3">Type</th>
                      <th className="pb-3">Status</th>
                      <th className="pb-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-sky-50 text-slate-700">
                    {(data?.recentConsultations || []).slice(0, 5).map((c: any) => (
                      <tr key={c.id} className="hover:bg-sky-50/40 transition-colors">
                        <td className="py-3 font-semibold text-slate-900">
                          {c.patient_name || 'Ramasamy K'}
                          <span className="block text-[10px] text-slate-400">{c.patient_phone || '+91-98421-12345'}</span>
                        </td>
                        <td className="py-3 text-slate-600">{c.scheduled_at?.slice(0, 16) || '2026-11-20 10:30'}</td>
                        <td className="py-3 text-slate-600 capitalize">{c.consultation_type || 'In-Person'}</td>
                        <td className="py-3">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                              c.status === 'accepted'
                                ? 'bg-emerald-100 text-emerald-800'
                                : c.status === 'rejected'
                                ? 'bg-rose-100 text-rose-800'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {c.status || 'Pending'}
                          </span>
                        </td>
                        <td className="py-3 text-right space-x-1">
                          <button
                            type="button"
                            onClick={() => handleUpdateStatus(c.id, 'accepted')}
                            className="px-2.5 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-600 text-white font-bold text-[10px] cursor-pointer"
                          >
                            Accept
                          </button>
                          <button
                            type="button"
                            onClick={() => handleUpdateStatus(c.id, 'rejected')}
                            className="px-2.5 py-1 rounded-lg bg-rose-500 hover:bg-rose-600 text-white font-bold text-[10px] cursor-pointer"
                          >
                            Reject
                          </button>
                          <button
                            type="button"
                            onClick={() => setNotesModal({ open: true, consultationId: c.id, notes: c.doctor_notes || '' })}
                            className="px-2.5 py-1 rounded-lg bg-sky-100 hover:bg-sky-200 text-[#0284C7] font-bold text-[10px] cursor-pointer"
                          >
                            Notes
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Quick Actions & Triage Alert */}
            <div className="lg:col-span-4 space-y-6">
              <div className="ref-card p-6 space-y-4">
                <h3 className="font-extrabold text-slate-900 text-sm">Quick Navigation</h3>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => onTabChange('symptoms')}
                    className="p-3 rounded-xl bg-sky-50 hover:bg-sky-100 text-left cursor-pointer transition-colors"
                  >
                    <Activity className="w-5 h-5 text-[#0284C7] mb-1" />
                    <div className="font-bold text-xs text-slate-800">Symptom Feed</div>
                    <div className="text-[10px] text-slate-500">Live AI Triage</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => onTabChange('camps')}
                    className="p-3 rounded-xl bg-sky-50 hover:bg-sky-100 text-left cursor-pointer transition-colors"
                  >
                    <Tent className="w-5 h-5 text-[#0284C7] mb-1" />
                    <div className="font-bold text-xs text-slate-800">New Camp</div>
                    <div className="text-[10px] text-slate-500">Rural Outreach</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => onTabChange('clinics')}
                    className="p-3 rounded-xl bg-sky-50 hover:bg-sky-100 text-left cursor-pointer transition-colors"
                  >
                    <Building className="w-5 h-5 text-[#0284C7] mb-1" />
                    <div className="font-bold text-xs text-slate-800">Clinics</div>
                    <div className="text-[10px] text-slate-500">Google Ratings</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => onTabChange('schedule')}
                    className="p-3 rounded-xl bg-sky-50 hover:bg-sky-100 text-left cursor-pointer transition-colors"
                  >
                    <Calendar className="w-5 h-5 text-[#0284C7] mb-1" />
                    <div className="font-bold text-xs text-slate-800">Schedule</div>
                    <div className="text-[10px] text-slate-500">Set Duty Hours</div>
                  </button>
                </div>
              </div>

              {/* Doctor Profile Summary Card */}
              <div className="ref-card p-6 space-y-3">
                <div className="flex items-center gap-3">
                  <img
                    src={data?.doctor?.avatar_url || 'https://images.unsplash.com/photo-1622253692010-333f2da6031d?auto=format&fit=crop&w=150&q=80'}
                    alt="Doctor"
                    className="w-12 h-12 rounded-2xl object-cover border-2 border-sky-200"
                  />
                  <div>
                    <h4 className="font-extrabold text-slate-900 text-sm">{data?.doctor?.full_name || 'Dr. Rajesh Kumar'}</h4>
                    <p className="text-xs text-sky-600 font-bold">{data?.doctor?.specialization_name || 'Chief Medical Specialist'}</p>
                    <p className="text-[10px] text-slate-400">Reg No: TN-MCI-2014-99812</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 2. ASSIGNMENTS TAB */}
      {activeTab === 'assignments' && (
        <div className="ref-card p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-black text-slate-900">{copy.nav.docAssignments}</h2>
            <span className="text-xs text-slate-500">Sorted by Severity & Urgency</span>
          </div>
          <div className="space-y-3">
            {(data?.assignedReports || [
              { id: 1, patient_name: 'Anitha Devi', urgency: 'EMERGENCY', symptom_summary: 'Severe chest tightness & breathlessness', created_at: '2026-11-18 10:20' },
              { id: 2, patient_name: 'Murugan V', urgency: 'URGENT', symptom_summary: 'High fever, acute vomiting for 2 days', created_at: '2026-11-18 11:45' },
              { id: 3, patient_name: 'Kavitha S', urgency: 'ROUTINE', symptom_summary: 'Chronic knee joint pain, swelling', created_at: '2026-11-18 14:10' },
            ]).map((r: any) => (
              <div key={r.id} className="p-4 rounded-xl border border-sky-100 flex flex-wrap items-center justify-between gap-4 hover:bg-sky-50/30">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-slate-900 text-sm">{r.patient_name}</span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        r.urgency === 'EMERGENCY'
                          ? 'bg-rose-100 text-rose-700'
                          : r.urgency === 'URGENT'
                          ? 'bg-amber-100 text-amber-700'
                          : 'bg-emerald-100 text-emerald-700'
                      }`}
                    >
                      {r.urgency}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600">{r.symptom_summary}</p>
                  <p className="text-[10px] text-slate-400">Reported at: {r.created_at}</p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onTabChange('symptoms')}
                    className="px-3 py-1.5 rounded-xl bg-[#0284C7] text-white font-bold text-xs cursor-pointer hover:bg-[#0369A1]"
                  >
                    Review Case
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 3. DEPARTMENTS TAB */}
      {activeTab === 'departments' && (
        <div className="space-y-6">
          <div className="ref-card p-6">
            <h2 className="text-lg font-black text-slate-900 mb-1">{copy.nav.docDepartments}</h2>
            <p className="text-xs text-slate-500">Hospital and clinic clinical department directory</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
            {departments.map((dept) => (
              <div key={dept.id} className="ref-card p-5 space-y-2 border-t-4 border-[#0284C7]">
                <h3 className="font-bold text-slate-900 text-sm">
                  {lang === 'ta' ? dept.name_ta || dept.name : lang === 'hi' ? dept.name_hi || dept.name : dept.name}
                </h3>
                <p className="text-xs text-slate-500">{dept.description || 'Specialized clinical outpatient & inpatient department'}</p>
                <div className="pt-2 flex justify-between items-center text-xs font-bold text-[#0284C7]">
                  <span>Active Specialists</span>
                  <span className="px-2 py-0.5 rounded-md bg-sky-100 text-[#0284C7]">{dept.doctor_count || 4}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 4. DOCTORS TAB */}
      {activeTab === 'doctors' && (
        <div className="space-y-6">
          <div className="ref-card p-6">
            <h2 className="text-lg font-black text-slate-900 mb-1">{copy.nav.docDoctors}</h2>
            <p className="text-xs text-slate-500">Full specialist roster across rural health blocks</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {allDoctors.map((doc) => (
              <div key={doc.id} className="ref-card p-5 flex items-start gap-4">
                <img
                  src={doc.avatar_url || 'https://images.unsplash.com/photo-1622253692010-333f2da6031d?auto=format&fit=crop&w=150&q=80'}
                  alt={doc.full_name}
                  className="w-14 h-14 rounded-2xl object-cover border border-sky-100 shrink-0"
                />
                <div className="space-y-1 flex-1">
                  <div className="flex items-center justify-between">
                    <h3 className="font-bold text-slate-900 text-sm">{doc.full_name}</h3>
                    <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                      Active Duty
                    </span>
                  </div>
                  <p className="text-xs text-[#0284C7] font-semibold">{doc.specialization_name}</p>
                  <p className="text-[11px] text-slate-500">{doc.qualification} • {doc.experience_years} yrs exp</p>
                  <p className="text-[11px] text-slate-400">Clinic: {doc.clinic_name || 'Melur Rural Clinic'}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 5. CLINICS TAB */}
      {activeTab === 'clinics' && (
        <div className="space-y-6">
          <div className="ref-card p-6">
            <h2 className="text-lg font-black text-slate-900 mb-1">{copy.nav.docClinics}</h2>
            <p className="text-xs text-slate-500">Government Primary Health Centres & Rural Sub-Centres</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {clinics.map((c) => (
              <div key={c.id} className="ref-card p-5 space-y-3">
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="font-bold text-slate-900 text-sm">
                      {lang === 'ta' ? c.name_ta || c.name : lang === 'hi' ? c.name_hi || c.name : c.name}
                    </h3>
                    <p className="text-xs text-slate-500">{c.address || 'Melur Block, Madurai'}</p>
                  </div>
                  <div className="flex items-center gap-1 text-xs font-bold text-amber-500 bg-amber-50 px-2 py-1 rounded-lg">
                    <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                    <span>{c.google_rating || '4.8'}</span>
                  </div>
                </div>
                <div className="text-xs text-slate-600 flex items-center justify-between pt-2 border-t border-sky-100">
                  <span>Hours: {c.opening_hours || '08:00 AM - 08:00 PM'}</span>
                  <span className="text-[#0284C7] font-bold">{c.reviews_count || 142} Reviews</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 6. SYMPTOMS TAB */}
      {activeTab === 'symptoms' && (
        <div className="ref-card p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-black text-slate-900">{copy.nav.docSymptoms}</h2>
            <span className="text-xs text-sky-600 font-bold">Real-time Patient Feed</span>
          </div>
          <div className="space-y-3">
            {symptomsFeed.map((s) => (
              <div key={s.id} className="p-4 rounded-xl border border-sky-100 bg-sky-50/20 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-900 text-xs">Patient #{s.patient_id} • {s.category || 'General'}</span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      s.urgency === 'EMERGENCY'
                        ? 'bg-rose-100 text-rose-700'
                        : 'bg-amber-100 text-amber-700'
                    }`}
                  >
                    {s.urgency || 'ROUTINE'}
                  </span>
                </div>
                <p className="text-xs text-slate-700">{s.symptom_text}</p>
                <div className="flex items-center justify-between text-[10px] text-slate-400 pt-1">
                  <span>Reported: {s.created_at}</span>
                  <span className="font-semibold text-slate-600">Location: {s.patient_location || 'Madurai Rural'}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 7. PATIENTS TAB */}
      {activeTab === 'patients' && (
        <div className="ref-card p-6 space-y-4">
          <h2 className="text-lg font-black text-slate-900">{copy.nav.docPatients}</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="text-slate-400 border-b border-sky-100 text-[11px] font-semibold">
                  <th className="pb-3">Patient Name</th>
                  <th className="pb-3">Age/Gender</th>
                  <th className="pb-3">Location</th>
                  <th className="pb-3">Contact</th>
                  <th className="pb-3">Last Visit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sky-50 text-slate-700">
                {(data?.patients || [
                  { id: 1, name: 'Masud Rana', age: 34, gender: 'Male', location: 'Melur Village', phone: '+91-94431-10001', last_visit: '2026-11-15' },
                  { id: 2, name: 'Anitha Devi', age: 29, gender: 'Female', location: 'Othakadai', phone: '+91-94431-10002', last_visit: '2026-11-10' },
                  { id: 3, name: 'Palanisamy K', age: 58, gender: 'Male', location: 'Melur South', phone: '+91-94431-10003', last_visit: '2026-11-02' },
                ]).map((p: any) => (
                  <tr key={p.id} className="hover:bg-sky-50/40">
                    <td className="py-3 font-semibold text-slate-900">{p.name}</td>
                    <td className="py-3">{p.age} / {p.gender}</td>
                    <td className="py-3">{p.location}</td>
                    <td className="py-3">{p.phone}</td>
                    <td className="py-3">{p.last_visit}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 8. MEDICAL REPORTS TAB */}
      {activeTab === 'reports' && (
        <div className="ref-card p-6 space-y-4">
          <h2 className="text-lg font-black text-slate-900">{copy.nav.docReports}</h2>
          <div className="space-y-3">
            {[
              { id: 101, title: 'Comprehensive Blood Work & Lipid Profile', date: '2026-11-14', patient: 'Masud Rana', status: 'Completed' },
              { id: 102, title: 'Chest X-Ray Radiogram Report', date: '2026-11-12', patient: 'Anitha Devi', status: 'Completed' },
              { id: 103, title: 'ECG Cardiac Rhythm Analysis', date: '2026-11-08', patient: 'Murugan V', status: 'Reviewed' },
            ].map((rep) => (
              <div key={rep.id} className="p-4 rounded-xl border border-sky-100 flex items-center justify-between">
                <div>
                  <h4 className="font-bold text-slate-900 text-xs">{rep.title}</h4>
                  <p className="text-[11px] text-slate-500">Patient: {rep.patient} • Date: {rep.date}</p>
                </div>
                <button
                  type="button"
                  onClick={() => alert(`Downloading Lab Report #${rep.id} PDF`)}
                  className="px-3 py-1.5 rounded-lg bg-sky-100 hover:bg-sky-200 text-[#0284C7] font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download</span>
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 9. CONSULTATIONS TAB */}
      {activeTab === 'consultations' && (
        <div className="ref-card p-6 space-y-4">
          <h2 className="text-lg font-black text-slate-900">{copy.nav.docConsultations}</h2>
          <div className="space-y-3">
            {(data?.recentConsultations || []).map((c: any) => (
              <div key={c.id} className="p-4 rounded-xl border border-sky-100 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="font-bold text-slate-900 text-sm">{c.patient_name || 'Patient'}</div>
                  <div className="text-xs text-slate-500">Scheduled: {c.scheduled_at} • Status: {c.status}</div>
                  {c.doctor_notes && (
                    <div className="text-xs text-slate-700 bg-sky-50 p-2 rounded-lg mt-1">Notes: {c.doctor_notes}</div>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleUpdateStatus(c.id, 'accepted')}
                    className="px-3 py-1.5 rounded-lg bg-emerald-500 text-white font-bold text-xs cursor-pointer"
                  >
                    Accept
                  </button>
                  <button
                    type="button"
                    onClick={() => handleUpdateStatus(c.id, 'rejected')}
                    className="px-3 py-1.5 rounded-lg bg-rose-500 text-white font-bold text-xs cursor-pointer"
                  >
                    Reject
                  </button>
                  <button
                    type="button"
                    onClick={() => setNotesModal({ open: true, consultationId: c.id, notes: c.doctor_notes || '' })}
                    className="px-3 py-1.5 rounded-lg bg-sky-100 text-[#0284C7] font-bold text-xs cursor-pointer"
                  >
                    Add Notes
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 10. PROFILE TAB */}
      {activeTab === 'profile' && (
        <div className="ref-card p-6 max-w-2xl">
          <h2 className="text-lg font-black text-slate-900 mb-4">{copy.nav.docProfile}</h2>
          <form onSubmit={handleUpdateProfile} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Full Name</label>
              <input
                type="text"
                value={profileForm.fullName}
                onChange={(e) => setProfileForm({ ...profileForm, fullName: e.target.value })}
                className="w-full p-2.5 rounded-xl border border-sky-200 text-xs"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Qualification</label>
                <input
                  type="text"
                  value={profileForm.qualification}
                  onChange={(e) => setProfileForm({ ...profileForm, qualification: e.target.value })}
                  className="w-full p-2.5 rounded-xl border border-sky-200 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Consultation Fee (₹)</label>
                <input
                  type="number"
                  value={profileForm.consultationFee}
                  onChange={(e) => setProfileForm({ ...profileForm, consultationFee: Number(e.target.value) })}
                  className="w-full p-2.5 rounded-xl border border-sky-200 text-xs"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Location / Clinic Base</label>
              <input
                type="text"
                value={profileForm.location}
                onChange={(e) => setProfileForm({ ...profileForm, location: e.target.value })}
                className="w-full p-2.5 rounded-xl border border-sky-200 text-xs"
              />
            </div>
            <button
              type="submit"
              disabled={savingProfile}
              className="py-2.5 px-6 rounded-xl bg-[#0284C7] text-white font-bold text-xs cursor-pointer hover:bg-[#0369A1]"
            >
              {savingProfile ? 'Saving...' : 'Save Profile Details'}
            </button>
          </form>
        </div>
      )}

      {/* 11. SCHEDULE TAB */}
      {activeTab === 'schedule' && (
        <div className="ref-card p-6 space-y-4">
          <h2 className="text-lg font-black text-slate-900">{copy.nav.docSchedule}</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
            {['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].map((day) => (
              <div key={day} className="p-4 rounded-xl border border-sky-100 space-y-2">
                <span className="font-bold text-slate-900 text-xs block">{day}</span>
                <span className="text-[11px] text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded font-semibold block">
                  09:00 AM - 01:00 PM
                </span>
                <span className="text-[11px] text-sky-600 bg-sky-50 px-2 py-0.5 rounded font-semibold block">
                  04:00 PM - 07:30 PM
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 12. COMMUNITY SERVICES TAB */}
      {activeTab === 'community' && (
        <div className="ref-card p-6 space-y-4">
          <h2 className="text-lg font-black text-slate-900">{copy.nav.docCommunity}</h2>
          <p className="text-xs text-slate-500">Telemedicine outreach notes & public health initiatives</p>
          <div className="p-4 rounded-xl bg-sky-50 border border-sky-100 text-xs text-slate-700 leading-relaxed">
            {profileForm.communityServicesNote ||
              'Actively volunteering for rural elder care and monthly primary diabetes screenings in Melur Block.'}
          </div>
        </div>
      )}

      {/* 13. CAMPS TAB */}
      {activeTab === 'camps' && (
        <div className="space-y-6">
          <div className="ref-card p-6">
            <h2 className="text-lg font-black text-slate-900 mb-1">{copy.nav.docCamps}</h2>
            <p className="text-xs text-slate-500">Create and announce free medical checkup camps for rural patients</p>
            <form onSubmit={handleCreateCamp} className="mt-4 space-y-3 max-w-xl">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Camp Title</label>
                <input
                  type="text"
                  required
                  value={campForm.titleEn}
                  onChange={(e) => setCampForm({ ...campForm, titleEn: e.target.value })}
                  placeholder="e.g. Free Eye Screening & Bone Density Camp"
                  className="w-full p-2.5 rounded-xl border border-sky-200 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Description</label>
                <textarea
                  required
                  rows={3}
                  value={campForm.description}
                  onChange={(e) => setCampForm({ ...campForm, description: e.target.value })}
                  placeholder="Details about free medicine distribution, ECG tests, etc."
                  className="w-full p-2.5 rounded-xl border border-sky-200 text-xs"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Date</label>
                  <input
                    type="date"
                    required
                    value={campForm.serviceDate}
                    onChange={(e) => setCampForm({ ...campForm, serviceDate: e.target.value })}
                    className="w-full p-2.5 rounded-xl border border-sky-200 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Venue / Location</label>
                  <input
                    type="text"
                    required
                    value={campForm.location}
                    onChange={(e) => setCampForm({ ...campForm, location: e.target.value })}
                    className="w-full p-2.5 rounded-xl border border-sky-200 text-xs"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={savingCamp}
                className="py-2.5 px-6 rounded-xl bg-[#0284C7] text-white font-bold text-xs cursor-pointer hover:bg-[#0369A1]"
              >
                {savingCamp ? 'Creating...' : 'Publish Free Medical Camp'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* 14. ANALYTICS TAB */}
      {activeTab === 'analytics' && (
        <div className="ref-card p-6 space-y-4">
          <h2 className="text-lg font-black text-slate-900">{copy.nav.docAnalytics}</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-4 rounded-xl bg-sky-50 text-center">
              <div className="text-2xl font-black text-[#0284C7]">98.2%</div>
              <div className="text-xs text-slate-500 font-bold mt-1">Patient Satisfaction</div>
            </div>
            <div className="p-4 rounded-xl bg-teal-50 text-center">
              <div className="text-2xl font-black text-teal-600">4.2 min</div>
              <div className="text-xs text-slate-500 font-bold mt-1">Avg Triage Review Time</div>
            </div>
            <div className="p-4 rounded-xl bg-indigo-50 text-center">
              <div className="text-2xl font-black text-indigo-600">240+</div>
              <div className="text-xs text-slate-500 font-bold mt-1">Rural Consultations (Month)</div>
            </div>
          </div>
        </div>
      )}

      {/* 15. SETTINGS TAB */}
      {activeTab === 'settings' && (
        <div className="ref-card p-6 space-y-4 max-w-xl">
          <h2 className="text-lg font-black text-slate-900">{copy.nav.docSettings}</h2>
          <div className="space-y-3">
            <div className="flex items-center justify-between p-3 border border-sky-100 rounded-xl">
              <span className="text-xs font-bold text-slate-700">Receive SMS Emergency Triage Alerts</span>
              <input type="checkbox" defaultChecked className="w-4 h-4 accent-[#0284C7]" />
            </div>
            <div className="flex items-center justify-between p-3 border border-sky-100 rounded-xl">
              <span className="text-xs font-bold text-slate-700">Automatic Acceptance for Registered Clinic Patients</span>
              <input type="checkbox" className="w-4 h-4 accent-[#0284C7]" />
            </div>
          </div>
        </div>
      )}

      {/* Doctor Notes Modal */}
      {notesModal.open && (
        <div className="fixed inset-0 z-50 bg-[#0F172A]/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl p-6 max-w-md w-full space-y-4 shadow-xl border border-sky-100">
            <h3 className="font-bold text-slate-900 text-sm">Add Clinical Notes / Prescription</h3>
            <textarea
              rows={4}
              value={notesModal.notes}
              onChange={(e) => setNotesModal({ ...notesModal, notes: e.target.value })}
              placeholder="e.g. Advised Paracetamol 500mg, rest for 2 days, and blood test if fever persists."
              className="w-full p-3 rounded-xl border border-sky-200 text-xs outline-none focus:border-[#0284C7]"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setNotesModal({ open: false, consultationId: 0, notes: '' })}
                className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveNotes}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-[#0284C7] text-white hover:bg-[#0369A1] cursor-pointer"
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
