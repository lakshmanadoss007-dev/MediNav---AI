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
  Filter,
  Info,
} from 'lucide-react';
import { AuthUser, DoctorItem, HospitalItem, Language, TriageEvaluation } from '../types';
import { apiFetch } from '../lib/api';
import { t } from '../i18n';
import { CameraSymptomReporting } from './CameraSymptomReporting';
import { AiChatbotPanel } from './AiChatbotPanel';
import { NearbyHospitalsMap } from './NearbyHospitalsMap';
import { MedicalRecordsSection } from './MedicalRecordsSection';
import { HelplineIvrModal } from './HelplineIvrModal';

export type PatientTab =
  | 'overview'
  | 'reporting'
  | 'chatbot'
  | 'records'
  | 'doctorsMap'
  | 'community';

interface Props {
  activeTab: PatientTab;
  onTabChange: (tab: PatientTab) => void;
  lang: Language;
  user: AuthUser | null;
  searchQuery: string;
  helplineNumber: string;
  onRequireAuth: () => void;
  onSelectDoctorToBook?: (doctorId: number) => void;
}

export const PatientDashboard: React.FC<Props> = ({
  activeTab,
  onTabChange,
  lang,
  user,
  searchQuery,
  helplineNumber,
}) => {
  const [doctors, setDoctors] = useState<DoctorItem[]>([]);
  const [hospitals, setHospitals] = useState<HospitalItem[]>([]);
  const [reports, setReports] = useState<any[]>([]);
  const [consultations, setConsultations] = useState<any[]>([]);
  const [communityCamps, setCommunityCamps] = useState<any[]>([]);
  const [patientLocation, setPatientLocation] = useState(user?.location || 'Melur Rural Village, Madurai');
  const [bookingDoctor, setBookingDoctor] = useState<DoctorItem | null>(null);
  const [bookingSuccess, setBookingSuccess] = useState(false);

  // Interactive Chart States
  const [activityTimeFilter, setActivityTimeFilter] = useState<'daily' | 'weekly' | 'monthly'>('weekly');
  const [selectedDeptFilter, setSelectedDeptFilter] = useState<string | null>(null);
  const [hoveredWavePoint, setHoveredWavePoint] = useState<{ x: number; y: number; val: number; label: string } | null>({
    x: 360,
    y: 30,
    val: 180,
    label: 'July Peak: 180 Visits',
  });
  const [visitsTimeFilter, setVisitsTimeFilter] = useState<'weekly' | 'monthly'>('weekly');
  const [hoveredBar, setHoveredBar] = useState<{ day: string; val: number } | null>(null);
  const [selectedStaffDept, setSelectedStaffDept] = useState<string | null>(null);

  const copy = t(lang);
  const patientName = user?.full_name || 'Masud Rana';

  const loadData = async () => {
    try {
      const [docRes, hospRes, ovRes] = await Promise.all([
        apiFetch<{ doctors: DoctorItem[] }>('/api/doctors'),
        apiFetch<{ hospitals: HospitalItem[] }>('/api/hospitals'),
        apiFetch<{ reports: any[]; consultations: any[]; communityCamps: any[] }>('/api/patient/overview'),
      ]);
      setDoctors(docRes.doctors || []);
      setHospitals(hospRes.hospitals || []);
      setReports(ovRes.reports || []);
      setConsultations(ovRes.consultations || []);
      setCommunityCamps(ovRes.communityCamps || []);
    } catch {
      // Graceful fallback
    }
  };

  useEffect(() => {
    void loadData();
  }, [user?.id]);

  const handleBookDoctor = (doctorId: number) => {
    const doc = doctors.find((d) => d.id === doctorId);
    if (doc) setBookingDoctor(doc);
  };

  const confirmBooking = async () => {
    if (!bookingDoctor) return;
    try {
      await apiFetch('/api/consultations', {
        method: 'POST',
        body: JSON.stringify({
          doctorId: bookingDoctor.id,
          consultationType: 'in_person',
          scheduledAt: new Date(Date.now() + 86400000).toISOString().slice(0, 16),
        }),
      });
      setBookingSuccess(true);
      setTimeout(() => {
        setBookingSuccess(false);
        setBookingDoctor(null);
        void loadData();
      }, 2000);
    } catch (err: any) {
      alert(err.message || 'Booking failed');
    }
  };

  // Sub-Views Routing
  if (activeTab === 'reporting') {
    return (
      <CameraSymptomReporting
        lang={lang}
        patientLocation={patientLocation}
        onReportSubmitted={() => {
          void loadData();
          onTabChange('records');
        }}
        onBookDoctor={handleBookDoctor}
      />
    );
  }

  if (activeTab === 'chatbot') {
    return (
      <AiChatbotPanel
        lang={lang}
        patientLocation={patientLocation}
        onBookDoctor={handleBookDoctor}
      />
    );
  }

  if (activeTab === 'records') {
    return (
      <MedicalRecordsSection
        reports={reports}
        consultations={consultations}
        lang={lang}
        patientName={patientName}
        patientLocation={patientLocation}
      />
    );
  }

  if (activeTab === 'doctorsMap') {
    return (
      <NearbyHospitalsMap
        hospitals={hospitals}
        doctors={doctors}
        lang={lang}
        patientLocation={patientLocation}
        onBookDoctor={handleBookDoctor}
        onLocationUpdate={(newLoc) => setPatientLocation(newLoc)}
      />
    );
  }

  if (activeTab === 'community') {
    return (
      <div className="space-y-6">
        <div className="ref-card p-6 border-l-4 border-[#0284C7]">
          <h2 className="text-2xl font-black text-slate-900">
            {lang === 'ta' ? 'இலவச மருத்துவ முகாம்கள்' : lang === 'hi' ? 'मुफ्त स्वास्थ्य शिविर' : 'Free Community Health Camps'}
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Doctors organizing free rural outreach, orthopedic screenings, and health awareness events.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {communityCamps.map((camp) => (
            <div key={camp.id} className="ref-card overflow-hidden flex flex-col justify-between border border-sky-100">
              {camp.camp_image && (
                <img src={camp.camp_image} alt={camp.title_en} className="w-full h-40 object-cover" />
              )}
              <div className="p-5 space-y-2.5 flex-1">
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold uppercase">
                  Free Camp • {camp.service_date}
                </span>
                <h3 className="font-bold text-slate-900 text-sm">{camp.title_en}</h3>
                <p className="text-xs text-slate-500 line-clamp-3">{camp.description}</p>
                <div className="text-xs text-slate-600 space-y-1 pt-2 border-t border-sky-50">
                  <div><strong>Doctor:</strong> {camp.doctor_name}</div>
                  <div><strong>Venue:</strong> {camp.location}</div>
                  <div><strong>Time:</strong> {camp.service_time}</div>
                </div>
              </div>

              <div className="p-5 pt-0">
                <button
                  type="button"
                  onClick={async () => {
                    await apiFetch(`/api/community-camps/${camp.id}/register`, { method: 'POST' });
                    alert('Registered successfully!');
                    void loadData();
                  }}
                  disabled={camp.is_registered}
                  className={`w-full py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${camp.is_registered ? 'bg-slate-200 text-slate-500 cursor-not-allowed' : 'bg-[#0284C7] hover:bg-[#0369A1] text-white shadow-xs'
                    }`}
                >
                  {camp.is_registered ? 'Registered ✓' : 'Register for Free'}
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // Filtered consultations if department slice clicked
  const filteredConsultations = selectedDeptFilter
    ? consultations.filter((c) =>
        c.specialization_name?.toLowerCase().includes(selectedDeptFilter.toLowerCase())
      )
    : consultations;

  // ================= MAIN PATIENT DASHBOARD (SKY BLUE & WHITE REFERENCE) =================
  return (
    <div className="space-y-6">
      {/* 24x7 Helpline Bar */}
      <HelplineIvrModal helplineNumber={helplineNumber} lang={lang} />

      {/* Main Grid: Left Main Area + Right Sidebar Column */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN: Activity Overview + Patient Visit By Dept + Hospital Survey + Appointment Activity */}
        <div className="lg:col-span-8 space-y-6">
          {/* Top Row: Activity Overview (4 metric boxes) + Patient Visit By Department (Donut Chart) */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
            {/* Activity Overview (4 Metric Boxes in a 2x2 grid) */}
            <div className="md:col-span-7 ref-card p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-bold text-slate-900 text-sm">{copy.activityOverview}</h3>
                  <p className="text-[10px] text-slate-400">Interactive live medical counts</p>
                </div>
                {/* Interactive Time Selector */}
                <div className="flex items-center gap-1 bg-sky-50 p-1 rounded-lg border border-sky-100 text-[10px] font-bold">
                  {(['daily', 'weekly', 'monthly'] as const).map((filterKey) => (
                    <button
                      key={filterKey}
                      type="button"
                      onClick={() => setActivityTimeFilter(filterKey)}
                      className={`px-2 py-0.5 rounded cursor-pointer transition-colors ${
                        activityTimeFilter === filterKey
                          ? 'bg-[#0284C7] text-white shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {copy.filterOptions[filterKey]}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3.5">
                {/* 1. Appointments */}
                <div
                  onClick={() => onTabChange('records')}
                  className="p-3.5 rounded-2xl bg-sky-50/50 border border-sky-100 flex items-center gap-3 cursor-pointer hover:bg-sky-100/60 transition-colors group"
                >
                  <div className="w-10 h-10 rounded-xl bg-[#0284C7] text-white flex items-center justify-center shrink-0 shadow-sm shadow-sky-500/25">
                    <Calendar className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-lg font-black text-slate-900 leading-tight">
                      {activityTimeFilter === 'daily' ? 12 : activityTimeFilter === 'weekly' ? (consultations.length || 78) : 500}
                    </div>
                    <div className="text-[11px] text-slate-500 group-hover:text-[#0284C7] font-medium">Appointments</div>
                  </div>
                </div>

                {/* 2. Operations / Triage */}
                <div
                  onClick={() => onTabChange('reporting')}
                  className="p-3.5 rounded-2xl bg-sky-50/50 border border-sky-100 flex items-center gap-3 cursor-pointer hover:bg-sky-100/60 transition-colors group"
                >
                  <div className="w-10 h-10 rounded-xl bg-teal-600 text-white flex items-center justify-center shrink-0 shadow-sm shadow-teal-500/25">
                    <HeartPulse className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-lg font-black text-slate-900 leading-tight">
                      {activityTimeFilter === 'daily' ? 3 : activityTimeFilter === 'weekly' ? 24 : 104}
                    </div>
                    <div className="text-[11px] text-slate-500 group-hover:text-teal-600 font-medium">Triage Cases</div>
                  </div>
                </div>

                {/* 3. New Patients */}
                <div
                  onClick={() => onTabChange('doctorsMap')}
                  className="p-3.5 rounded-2xl bg-sky-50/50 border border-sky-100 flex items-center gap-3 cursor-pointer hover:bg-sky-100/60 transition-colors group"
                >
                  <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0 shadow-sm shadow-indigo-500/25">
                    <Users className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-lg font-black text-slate-900 leading-tight">
                      {activityTimeFilter === 'daily' ? 5 : activityTimeFilter === 'weekly' ? 38 : 150}
                    </div>
                    <div className="text-[11px] text-slate-500 group-hover:text-indigo-600 font-medium">New Patients</div>
                  </div>
                </div>

                {/* 4. Clinics / Coverage */}
                <div
                  onClick={() => onTabChange('doctorsMap')}
                  className="p-3.5 rounded-2xl bg-sky-50/50 border border-sky-100 flex items-center gap-3 cursor-pointer hover:bg-sky-100/60 transition-colors group"
                >
                  <div className="w-10 h-10 rounded-xl bg-[#0369A1] text-white flex items-center justify-center shrink-0 shadow-sm shadow-sky-700/25">
                    <Building className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-lg font-black text-slate-900 leading-tight">
                      {hospitals.length || 18}
                    </div>
                    <div className="text-[11px] text-slate-500 group-hover:text-[#0369A1] font-medium">Rural Clinics</div>
                  </div>
                </div>
              </div>
            </div>

            {/* Patient Visit By Department (Interactive Donut Chart) */}
            <div className="md:col-span-5 ref-card p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-bold text-slate-900 text-xs sm:text-sm leading-tight">
                    {copy.patientVisitByDept}
                  </h3>
                  <p className="text-[10px] text-slate-400">Click a slice to filter list</p>
                </div>
                {selectedDeptFilter && (
                  <button
                    type="button"
                    onClick={() => setSelectedDeptFilter(null)}
                    className="text-[10px] bg-rose-50 text-rose-600 px-2 py-0.5 rounded-md font-bold cursor-pointer"
                  >
                    Reset Filter ✕
                  </button>
                )}
              </div>

              <div className="flex items-center justify-between gap-4 pt-1">
                {/* SVG Donut with Clickable Segments */}
                <div className="relative w-28 h-28 flex items-center justify-center shrink-0">
                  <svg className="w-28 h-28 transform -rotate-90 cursor-pointer" viewBox="0 0 100 100">
                    <circle cx="50" cy="50" r="38" stroke="#F0F9FF" strokeWidth="12" fill="none" />
                    {/* Sky Blue Slice - 40% (Cardiology) */}
                    <circle
                      cx="50"
                      cy="50"
                      r="38"
                      stroke="#0284C7"
                      strokeWidth={selectedDeptFilter === 'Cardiology' ? 15 : 12}
                      strokeDasharray="95 150"
                      strokeDashoffset="0"
                      fill="none"
                      className="transition-all hover:opacity-80"
                      onClick={() => setSelectedDeptFilter(selectedDeptFilter === 'Cardiology' ? null : 'Cardiology')}
                    />
                    {/* Deep Blue Slice - 30% (Neurology) */}
                    <circle
                      cx="50"
                      cy="50"
                      r="38"
                      stroke="#0369A1"
                      strokeWidth={selectedDeptFilter === 'Neurology' ? 15 : 12}
                      strokeDasharray="70 170"
                      strokeDashoffset="-95"
                      fill="none"
                      className="transition-all hover:opacity-80"
                      onClick={() => setSelectedDeptFilter(selectedDeptFilter === 'Neurology' ? null : 'Neurology')}
                    />
                    {/* Teal Slice - 20% (Dermatology) */}
                    <circle
                      cx="50"
                      cy="50"
                      r="38"
                      stroke="#0D9488"
                      strokeWidth={selectedDeptFilter === 'Dermatology' ? 15 : 12}
                      strokeDasharray="47 190"
                      strokeDashoffset="-165"
                      fill="none"
                      className="transition-all hover:opacity-80"
                      onClick={() => setSelectedDeptFilter(selectedDeptFilter === 'Dermatology' ? null : 'Dermatology')}
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none text-center">
                    <span className="text-[10px] font-bold text-slate-400">Total</span>
                    <span className="text-xs font-black text-slate-800">100%</span>
                  </div>
                </div>

                {/* Legend list with Click Action */}
                <div className="space-y-2 text-xs">
                  <div
                    onClick={() => setSelectedDeptFilter(selectedDeptFilter === 'Cardiology' ? null : 'Cardiology')}
                    className={`cursor-pointer p-1 rounded-lg transition-colors ${
                      selectedDeptFilter === 'Cardiology' ? 'bg-sky-100' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-[#0284C7]" />
                      <span className="text-slate-600 text-[11px] font-medium">Cardiology</span>
                    </div>
                    <div className="font-black text-slate-900 pl-3.5">40%</div>
                  </div>

                  <div
                    onClick={() => setSelectedDeptFilter(selectedDeptFilter === 'Neurology' ? null : 'Neurology')}
                    className={`cursor-pointer p-1 rounded-lg transition-colors ${
                      selectedDeptFilter === 'Neurology' ? 'bg-sky-100' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-[#0369A1]" />
                      <span className="text-slate-600 text-[11px] font-medium">Neurology</span>
                    </div>
                    <div className="font-black text-slate-900 pl-3.5">30%</div>
                  </div>

                  <div
                    onClick={() => setSelectedDeptFilter(selectedDeptFilter === 'Dermatology' ? null : 'Dermatology')}
                    className={`cursor-pointer p-1 rounded-lg transition-colors ${
                      selectedDeptFilter === 'Dermatology' ? 'bg-teal-100' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-teal-600" />
                      <span className="text-slate-600 text-[11px] font-medium">Dermatology</span>
                    </div>
                    <div className="font-black text-slate-900 pl-3.5">20%</div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Hospital Survey (Dual Spline Chart in Sky Blue & Teal with Hover Marker) */}
          <div className="ref-card p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h3 className="font-bold text-slate-900 text-sm">{copy.hospitalSurvey}</h3>
                <p className="text-[10px] text-slate-400">Hover points along the curve to inspect monthly clinical visits</p>
              </div>
              <div className="flex items-center gap-4 text-xs font-semibold">
                <span className="flex items-center gap-1.5 text-slate-500">
                  <span className="w-2.5 h-1 rounded-full bg-teal-400" />
                  Patients 2024
                </span>
                <span className="flex items-center gap-1.5 text-slate-700">
                  <span className="w-2.5 h-1 rounded-full bg-[#0284C7]" />
                  Patients 2026
                </span>
              </div>
            </div>

            {/* Smooth Spline Waveform Visualization */}
            <div className="relative h-44 w-full pt-2">
              <svg className="w-full h-full overflow-visible" viewBox="0 0 600 140" preserveAspectRatio="none">
                <defs>
                  <linearGradient id="skyGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#0284C7" stopOpacity="0.25" />
                    <stop offset="100%" stopColor="#0284C7" stopOpacity="0.0" />
                  </linearGradient>
                </defs>
                {/* Horizontal Guide Lines */}
                <line x1="0" y1="20" x2="600" y2="20" stroke="#F0F9FF" strokeWidth="1" />
                <line x1="0" y1="60" x2="600" y2="60" stroke="#F0F9FF" strokeWidth="1" />
                <line x1="0" y1="100" x2="600" y2="100" stroke="#F0F9FF" strokeWidth="1" />

                {/* Teal Comparison Wave (2024) */}
                <path
                  d="M 0 90 Q 60 40 120 70 T 240 75 T 360 45 T 480 80 T 600 50"
                  fill="none"
                  stroke="#14B8A6"
                  strokeWidth="2"
                />

                {/* Sky Blue Highlighted Wave with Shaded Area (2026) */}
                <path
                  d="M 0 95 Q 60 70 120 40 T 240 85 T 360 30 T 480 65 T 600 40 L 600 140 L 0 140 Z"
                  fill="url(#skyGrad)"
                />
                <path
                  d="M 0 95 Q 60 70 120 40 T 240 85 T 360 30 T 480 65 T 600 40"
                  fill="none"
                  stroke="#0284C7"
                  strokeWidth="2.5"
                />

                {/* Peak Indicator Dot and Badge at x=360, y=30 matching reference marker '180' */}
                <line x1="360" y1="20" x2="360" y2="140" stroke="#0284C7" strokeWidth="1.5" strokeDasharray="3 3" />
                <circle
                  cx="360"
                  cy="30"
                  r="5"
                  fill="#FFFFFF"
                  stroke="#0284C7"
                  strokeWidth="3"
                  className="cursor-pointer"
                  onMouseEnter={() => setHoveredWavePoint({ x: 360, y: 30, val: 180, label: 'July Peak: 180' })}
                />
              </svg>

              {/* Pinpoint label */}
              {hoveredWavePoint && (
                <div
                  className="absolute px-2.5 py-1 rounded-lg bg-[#0284C7] text-white font-bold text-[10px] shadow-md shadow-sky-500/25 pointer-events-none transition-all"
                  style={{ top: `${hoveredWavePoint.y - 12}px`, left: '58%' }}
                >
                  {hoveredWavePoint.val}
                </div>
              )}
            </div>

            {/* Months Timeline */}
            <div className="flex justify-between text-[10px] text-slate-400 font-mono pt-1">
              <span>2026-1</span>
              <span>2026-3</span>
              <span>2026-5</span>
              <span>2026-7</span>
              <span>2026-9</span>
              <span>2026-11</span>
            </div>
          </div>

          {/* Appointment Activity Table */}
          <div className="ref-card p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-bold text-slate-900 text-sm">{copy.appointmentActivity}</h3>
                {selectedDeptFilter && (
                  <span className="text-[10px] text-[#0284C7] font-bold">Filtered by: {selectedDeptFilter}</span>
                )}
              </div>
              <button
                type="button"
                onClick={() => onTabChange('records')}
                className="text-xs font-bold text-[#0284C7] hover:underline cursor-pointer"
              >
                {copy.actions.viewAll}
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="text-slate-400 border-b border-sky-100 text-[11px] font-semibold">
                    <th className="pb-3">Name</th>
                    <th className="pb-3">Email</th>
                    <th className="pb-3">Date</th>
                    <th className="pb-3">Visit Time</th>
                    <th className="pb-3">Doctor</th>
                    <th className="pb-3">Conditions</th>
                    <th className="pb-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-sky-50 text-slate-700">
                  {filteredConsultations.slice(0, 5).map((c, i) => (
                    <tr key={c.id || i} className="hover:bg-sky-50/50 transition-colors">
                      <td className="py-3 font-semibold text-slate-900 flex items-center gap-2">
                        <img
                          src={c.avatar_url || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=150&q=80'}
                          alt={c.doctor_name}
                          className="w-7 h-7 rounded-full object-cover"
                        />
                        <span>{patientName}</span>
                      </td>
                      <td className="py-3 text-slate-500">{user?.email || 'patient@mednav.in'}</td>
                      <td className="py-3 text-slate-500">{c.scheduled_at?.slice(0, 10) || '2026-11-20'}</td>
                      <td className="py-3 text-slate-500">10:30 AM</td>
                      <td className="py-3 text-slate-800 font-medium">{c.doctor_name || 'Dr. Rajesh Kumar'}</td>
                      <td className="py-3 text-slate-600">{c.specialization_name || 'General Medicine'}</td>
                      <td className="py-3 text-right space-x-1.5">
                        <button
                          type="button"
                          onClick={() => onTabChange('records')}
                          className="text-[#0284C7] hover:underline font-bold text-[11px] cursor-pointer"
                        >
                          {copy.actions.view}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: Popular Doctor List (Deep Sky Card) + Average Patient Visits + Employees */}
        <div className="lg:col-span-4 space-y-6">
          {/* Popular Doctor List (Deep Sky Card) */}
          <div className="ref-doctor-list-card space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-white text-sm">{copy.popularDoctors}</h3>
              <span className="text-sky-300 text-xs cursor-pointer">•••</span>
            </div>

            <div className="flex items-center justify-between text-[11px] text-sky-200/80 border-b border-sky-800/80 pb-2 font-medium">
              <span>Doctor Name</span>
              <span>Status</span>
            </div>

            <div className="space-y-3">
              {doctors.slice(0, 5).map((doc, idx) => {
                const isAvailable = idx % 2 === 1;
                return (
                  <div key={doc.id} className="flex items-center justify-between gap-3 text-xs">
                    <div className="flex items-center gap-2.5">
                      <img
                        src={doc.avatar_url}
                        alt={doc.full_name}
                        className="w-8 h-8 rounded-full object-cover border border-sky-700"
                      />
                      <div>
                        <div className="font-semibold text-white truncate max-w-[110px]">{doc.full_name}</div>
                        <div className="text-[10px] text-sky-300/80">{doc.specialization_name.slice(0, 16)}</div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleBookDoctor(doc.id)}
                      className={`px-3 py-1 rounded-full text-[10px] font-bold cursor-pointer transition-colors ${
                        isAvailable
                          ? 'bg-sky-500/20 text-sky-300 border border-sky-500/40 hover:bg-sky-500/30'
                          : 'bg-sky-950 text-sky-400 border border-sky-800 hover:text-white'
                      }`}
                    >
                      {isAvailable ? copy.actions.available : copy.actions.book}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Average Patient Visits (Interactive Bar chart with Sky Blue Marker) */}
          <div className="ref-card p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-bold text-slate-900 text-xs sm:text-sm">{copy.averagePatientVisits}</h3>
                <p className="text-[10px] text-slate-400">Click a bar to inspect daily load</p>
              </div>
              <div className="flex items-center gap-1 bg-sky-50 p-1 rounded-lg border border-sky-100 text-[10px] font-bold">
                {(['weekly', 'monthly'] as const).map((vKey) => (
                  <button
                    key={vKey}
                    type="button"
                    onClick={() => setVisitsTimeFilter(vKey)}
                    className={`px-2 py-0.5 rounded cursor-pointer transition-colors ${
                      visitsTimeFilter === vKey
                        ? 'bg-[#0284C7] text-white shadow-xs'
                        : 'text-slate-600'
                    }`}
                  >
                    {copy.filterOptions[vKey]}
                  </button>
                ))}
              </div>
            </div>

            {/* Bar Chart Visualization with Highlighted Sky Bar */}
            <div className="relative pt-6">
              <div className="flex items-end justify-between h-36 border-b border-sky-100 gap-1.5 pb-1">
                {[
                  { day: 'Sun', val: 14 },
                  { day: 'Mon', val: 18 },
                  { day: 'Tue', val: 24 },
                  { day: 'Wed', val: 38, highlight: true },
                  { day: 'Thu', val: 26 },
                  { day: 'Fri', val: 20 },
                  { day: 'Sat', val: 32 },
                ].map((item) => (
                  <div
                    key={item.day}
                    className="flex-1 flex flex-col items-center gap-1.5 cursor-pointer group"
                    onClick={() => setHoveredBar({ day: item.day, val: item.val * 15 })}
                  >
                    {item.highlight && (
                      <div className="px-1.5 py-0.5 rounded-md bg-[#0284C7] text-white text-[9px] font-bold -mb-1 shadow-xs">
                        600
                      </div>
                    )}
                    <div
                      className={`w-full max-w-[20px] rounded-t-md transition-all ${
                        item.highlight
                          ? 'bg-[#0284C7]'
                          : 'bg-sky-200 group-hover:bg-[#38BDF8]'
                      }`}
                      style={{ height: `${(item.val / 40) * 110}px` }}
                    />
                    <span className="text-[10px] text-slate-400 font-medium group-hover:text-[#0284C7]">{item.day}</span>
                  </div>
                ))}
              </div>

              {hoveredBar && (
                <div className="text-center text-[10px] text-[#0284C7] font-bold mt-2">
                  {hoveredBar.day} Patients: {hoveredBar.val} Recorded Visits
                </div>
              )}
            </div>
          </div>

          {/* Employees / Staff Department Bar Chart */}
          <div className="ref-card p-6 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-bold text-slate-900 text-sm">{copy.staffAndSpecialists}</h3>
                <p className="text-[10px] text-slate-400">{copy.staffSubtitle}</p>
              </div>
            </div>

            <div className="flex items-end justify-between h-28 pt-2 gap-2 border-b border-sky-100">
              {[
                { name: 'Emerg', count: 4, color: '#38BDF8' },
                { name: 'ICU', count: 6, color: '#0284C7' },
                { name: 'Radiol', count: 3, color: '#0369A1' },
                { name: 'Cardio', count: 5, color: '#0D9488' },
                { name: 'Gynae', count: 4, color: '#4F46E5' },
              ].map((staff) => (
                <div
                  key={staff.name}
                  onClick={() => setSelectedStaffDept(staff.name)}
                  className="flex-1 flex flex-col items-center gap-1 cursor-pointer group"
                >
                  <span className="text-[9px] text-slate-500 font-bold">{staff.count}</span>
                  <div
                    className="w-full max-w-[18px] rounded-t-md transition-all group-hover:opacity-80"
                    style={{ height: `${staff.count * 12}px`, backgroundColor: staff.color }}
                  />
                  <span className="text-[9px] text-slate-400 truncate max-w-[34px]">{staff.name}</span>
                </div>
              ))}
            </div>

            {selectedStaffDept && (
              <div className="text-[10px] text-slate-600 bg-sky-50 p-2 rounded-lg flex items-center justify-between">
                <span><strong>{selectedStaffDept} Department:</strong> Duty on schedule</span>
                <button onClick={() => setSelectedStaffDept(null)} className="text-slate-400">✕</button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
