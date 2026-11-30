import React, { useEffect, useState } from 'react';
import {
  Users,
  Stethoscope,
  Calendar,
  Building,
  CheckCircle,
  XCircle,
  Shield,
  Activity,
  Search,
  RefreshCw,
  TrendingUp,
} from 'lucide-react';
import { supabase } from '../lib/supabaseClient';
import { Language } from '../types';

interface Props {
  lang: Language;
}

export const AdminDashboard: React.FC<Props> = ({ lang }) => {
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({
    totalPatients: 0,
    totalDoctors: 0,
    totalAppointments: 0,
    totalHospitals: 0,
  });
  const [doctors, setDoctors] = useState<any[]>([]);
  const [patients, setPatients] = useState<any[]>([]);
  const [appointments, setAppointments] = useState<any[]>([]);
  const [searchDoc, setSearchDoc] = useState('');
  const [message, setMessage] = useState('');

  const loadData = async () => {
    setLoading(true);
    try {
      // 1. Fetch profiles
      const { data: profilesData } = await supabase.from('profiles').select('*');
      const patientsList = profilesData?.filter((p) => p.role === 'patient') || [];
      const doctorsProfiles = profilesData?.filter((p) => p.role === 'doctor') || [];

      // 2. Fetch doctors detail table
      const { data: doctorsData } = await supabase.from('doctors').select('*');

      // Map doctors with profile info
      const mergedDoctors = (doctorsData || []).map((doc) => {
        const prof = doctorsProfiles.find((p) => p.id === doc.user_id);
        return {
          ...doc,
          full_name: prof?.full_name || 'Dr. Medical Officer',
          email: prof?.email || 'doctor@mednav.in',
        };
      });

      // 3. Fetch appointments
      const { data: apptData } = await supabase.from('appointments').select('*').order('created_at', { ascending: false });

      // 4. Fetch hospitals count
      const { data: hospData } = await supabase.from('hospitals').select('id');

      setPatients(patientsList);
      setDoctors(mergedDoctors);
      setAppointments(apptData || []);
      setStats({
        totalPatients: patientsList.length,
        totalDoctors: doctorsProfiles.length || mergedDoctors.length,
        totalAppointments: apptData?.length || 0,
        totalHospitals: hospData?.length || 0,
      });
    } catch (err: any) {
      console.error('Failed to load admin dashboard data from Supabase:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const toggleDoctorVerification = async (doctorId: string, currentStatus: boolean) => {
    try {
      const { error } = await supabase
        .from('doctors')
        .update({ verification_status: !currentStatus })
        .eq('id', doctorId);

      if (error) throw error;

      setMessage(`Doctor verification status updated.`);
      setDoctors((prev) =>
        prev.map((d) => (d.id === doctorId ? { ...d, verification_status: !currentStatus } : d))
      );
      setTimeout(() => setMessage(''), 3000);
    } catch (err: any) {
      setMessage(`Error: ${err.message}`);
    }
  };

  const filteredDoctors = doctors.filter(
    (d) =>
      d.full_name?.toLowerCase().includes(searchDoc.toLowerCase()) ||
      d.specialization?.toLowerCase().includes(searchDoc.toLowerCase()) ||
      d.hospital_name?.toLowerCase().includes(searchDoc.toLowerCase())
  );

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-[#05668d] via-[#028090] to-[#00a896] text-white p-6 sm:p-8 rounded-3xl shadow-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/20 text-white text-xs font-bold mb-2">
            <Shield className="w-3.5 h-3.5" />
            <span>MedNav AI • Supabase Central Management Console</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black">System Administrator Dashboard</h1>
          <p className="text-white/80 text-xs mt-1">
            Realtime database telemetry, clinician verification, and appointment auditing.
          </p>
        </div>
        <button
          onClick={loadData}
          className="px-4 py-2.5 rounded-xl bg-white text-[#05668d] text-xs font-black shadow hover:bg-[#f0f3bd] transition-all flex items-center gap-2 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh Database</span>
        </button>
      </div>

      {message && (
        <div className="p-3 bg-emerald-50 border border-emerald-300 text-emerald-800 text-xs font-bold rounded-xl text-center">
          {message}
        </div>
      )}

      {/* Real Statistics Metric Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-[#02c39a]/30 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-[#05668d]/10 text-[#05668d] flex items-center justify-center font-bold">
            <Users className="w-6 h-6" />
          </div>
          <div>
            <div className="text-2xl font-black text-slate-900">{stats.totalPatients}</div>
            <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Registered Patients</div>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-[#02c39a]/30 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-[#028090]/10 text-[#028090] flex items-center justify-center font-bold">
            <Stethoscope className="w-6 h-6" />
          </div>
          <div>
            <div className="text-2xl font-black text-slate-900">{stats.totalDoctors}</div>
            <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Medical Officers</div>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-[#02c39a]/30 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-[#00a896]/10 text-[#00a896] flex items-center justify-center font-bold">
            <Calendar className="w-6 h-6" />
          </div>
          <div>
            <div className="text-2xl font-black text-slate-900">{stats.totalAppointments}</div>
            <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Total Bookings</div>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-[#02c39a]/30 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-[#02c39a]/15 text-[#028090] flex items-center justify-center font-bold">
            <Building className="w-6 h-6" />
          </div>
          <div>
            <div className="text-2xl font-black text-slate-900">{stats.totalHospitals || 8}</div>
            <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Hospitals Catalog</div>
          </div>
        </div>
      </div>

      {/* Doctor Verification Management */}
      <div className="bg-white rounded-2xl border border-sky-100 shadow-sm p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
              <Stethoscope className="w-4 h-4 text-[#028090]" />
              <span>Doctor Verification & Clinical Roster</span>
            </h2>
            <p className="text-xs text-slate-500">
              Only verified medical practitioners appear in rural public directories.
            </p>
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Search clinician..."
              value={searchDoc}
              onChange={(e) => setSearchDoc(e.target.value)}
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-sky-200 text-xs text-slate-900 outline-none focus:border-[#00a896]"
            />
          </div>
        </div>

        {filteredDoctors.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500 bg-[#f0f3bd]/20 rounded-xl border border-dashed border-sky-200">
            No doctors found in the database. When doctors register, their profiles will be manageable here.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#f0f3bd]/40 text-[#05668d] uppercase tracking-wider text-[10px] font-black border-y border-sky-100">
                <tr>
                  <th className="py-3 px-4">Doctor</th>
                  <th className="py-3 px-4">Specialization</th>
                  <th className="py-3 px-4">Hospital</th>
                  <th className="py-3 px-4">Verification</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sky-50">
                {filteredDoctors.map((doc) => (
                  <tr key={doc.id} className="hover:bg-sky-50/50 transition-colors">
                    <td className="py-3 px-4 font-bold text-slate-900">{doc.full_name}</td>
                    <td className="py-3 px-4 text-slate-600">{doc.specialization} ({doc.qualification || 'MBBS'})</td>
                    <td className="py-3 px-4 text-slate-600">{doc.hospital_name || 'MedNav Medical Center'}</td>
                    <td className="py-3 px-4">
                      {doc.verification_status ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                          <CheckCircle className="w-3 h-3 text-emerald-600" />
                          <span>Verified</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800">
                          <XCircle className="w-3 h-3 text-amber-600" />
                          <span>Pending Verification</span>
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        onClick={() => toggleDoctorVerification(doc.id, doc.verification_status)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                          doc.verification_status
                            ? 'bg-rose-50 text-rose-600 hover:bg-rose-100'
                            : 'bg-[#00a896] text-white hover:bg-[#028090]'
                        }`}
                      >
                        {doc.verification_status ? 'Revoke Status' : 'Verify Doctor'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Recent Appointments Audit */}
      <div className="bg-white rounded-2xl border border-sky-100 shadow-sm p-6 space-y-4">
        <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
          <Calendar className="w-4 h-4 text-[#00a896]" />
          <span>Realtime System Appointments Audit</span>
        </h2>

        {appointments.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500 bg-[#f0f3bd]/20 rounded-xl border border-dashed border-sky-200">
            No appointments booked yet. Real bookings will display live here.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#f0f3bd]/40 text-[#05668d] uppercase tracking-wider text-[10px] font-black border-y border-sky-100">
                <tr>
                  <th className="py-3 px-4">Date & Time</th>
                  <th className="py-3 px-4">Hospital / Clinic</th>
                  <th className="py-3 px-4">Reason</th>
                  <th className="py-3 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sky-50">
                {appointments.slice(0, 10).map((apt) => (
                  <tr key={apt.id} className="hover:bg-sky-50/50 transition-colors">
                    <td className="py-3 px-4 font-bold text-slate-900">
                      {apt.appointment_date} at {apt.appointment_time}
                    </td>
                    <td className="py-3 px-4 text-slate-600">{apt.hospital_name || 'Primary Health Center'}</td>
                    <td className="py-3 px-4 text-slate-600">{apt.reason || 'General Consultation'}</td>
                    <td className="py-3 px-4">
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold capitalize bg-sky-100 text-[#05668d]">
                        {apt.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
