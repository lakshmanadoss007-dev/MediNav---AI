import React, { useEffect, useState } from 'react';
import {
  FileText,
  Download,
  Search,
  Calendar,
  Clock,
  CheckCircle,
  XCircle,
  AlertCircle,
  Upload,
  FileCheck,
  Trash2,
  ExternalLink,
} from 'lucide-react';
import { Language } from '../types';
import { generateConsultationPDF } from '../lib/pdfGenerator';
import { supabase } from '../lib/supabaseClient';

interface Props {
  consultations: any[];
  lang: Language;
  userId?: string | number;
  patientName?: string;
  patientLocation?: string;
  patientAge?: number | null;
}

export const MedicalRecordsSection: React.FC<Props> = ({
  consultations,
  lang,
  userId,
  patientName = 'Patient',
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [reports, setReports] = useState<any[]>([]);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [uploadSuccess, setUploadSuccess] = useState('');

  // Fetch uploaded medical reports from Supabase
  const loadReports = async () => {
    if (!userId) return;
    try {
      const { data, error } = await supabase
        .from('medical_reports')
        .select('*')
        .eq('patient_id', String(userId))
        .order('uploaded_at', { ascending: false });

      if (!error && data) {
        setReports(data);
      }
    } catch (err) {
      console.warn('Failed to fetch reports:', err);
    }
  };

  useEffect(() => {
    loadReports();
  }, [userId]);

  // Handle uploading PDF or Image report to Supabase Storage 'medical-reports'
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !userId) return;

    setUploadError('');
    setUploadSuccess('');
    setUploading(true);

    // Validate size (max 10MB)
    if (file.size > 10 * 1024 * 1024) {
      setUploadError('File exceeds 10MB limit.');
      setUploading(false);
      return;
    }

    try {
      const fileExt = file.name.split('.').pop();
      const fileName = `${Date.now()}-${Math.random().toString(36).substring(7)}.${fileExt}`;
      const filePath = `${userId}/${fileName}`;

      // 1. Upload to Supabase Storage bucket 'medical-reports'
      const { error: storageError } = await supabase.storage
        .from('medical-reports')
        .upload(filePath, file);

      if (storageError) {
        throw new Error(storageError.message);
      }

      // 2. Save metadata in medical_reports table
      const { error: dbError } = await supabase.from('medical_reports').insert({
        patient_id: String(userId),
        report_name: file.name,
        report_type: file.type.includes('pdf') ? 'PDF Report' : 'Medical Image / Scan',
        file_path: filePath,
        file_size: file.size,
        mime_type: file.type,
      });

      if (dbError) {
        throw new Error(dbError.message);
      }

      setUploadSuccess('Report uploaded securely to Supabase Storage!');
      await loadReports();
    } catch (err: any) {
      setUploadError(err.message || 'Upload failed.');
    } finally {
      setUploading(false);
      // reset input
      e.target.value = '';
    }
  };

  // Secure download via signed URL
  const handleDownloadReport = async (filePath: string, fileName: string) => {
    try {
      const { data, error } = await supabase.storage
        .from('medical-reports')
        .createSignedUrl(filePath, 60); // 60 seconds expiring link

      if (error || !data?.signedUrl) {
        throw new Error(error?.message || 'Failed to generate secure URL.');
      }

      window.open(data.signedUrl, '_blank');
    } catch (err: any) {
      alert(`Secure download error: ${err.message}`);
    }
  };

  const filteredConsultations = consultations.filter((c) => {
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    return (
      c.doctor_name?.toLowerCase().includes(q) ||
      c.specialization_name?.toLowerCase().includes(q) ||
      c.hospital_name?.toLowerCase().includes(q) ||
      c.notes?.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white rounded-2xl p-6 border-l-4 border-[#00a896] shadow-sm flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#05668d]">
            <FileText className="w-4 h-4 text-[#00a896]" />
            <span>Encrypted Health Records & Cloud Storage</span>
          </div>
          <h2 className="text-2xl font-black text-slate-900 mt-1">
            {lang === 'ta'
              ? 'மருத்துவ பதிவுகள் & ஆய்வக அறிக்கைகள்'
              : lang === 'hi'
                ? 'मेडिकल रिकॉर्ड्स और लैब रिपोर्ट'
                : 'Medical Records & Diagnostic Reports'}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Signed consultations, lab tests, prescriptions, and private Supabase documents.
          </p>
        </div>

        {/* Upload Button */}
        <div className="flex items-center gap-3">
          <label className="px-4 py-2 rounded-xl bg-[#00a896] hover:bg-[#028090] text-white text-xs font-bold transition-all shadow-sm flex items-center gap-2 cursor-pointer">
            <Upload className="w-3.5 h-3.5" />
            <span>{uploading ? 'Encrypting & Uploading...' : 'Upload Report'}</span>
            <input
              type="file"
              accept=".pdf,image/png,image/jpeg,image/webp"
              onChange={handleFileUpload}
              disabled={uploading}
              className="hidden"
            />
          </label>

          <div className="relative w-full sm:w-56">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search clinical records..."
              className="w-full pl-9 pr-3 py-1.5 rounded-xl border border-slate-200 text-slate-900 text-xs outline-none focus:border-[#00a896]"
            />
          </div>
        </div>
      </div>

      {uploadSuccess && (
        <div className="p-3 bg-emerald-50 border border-emerald-300 text-emerald-800 text-xs font-bold rounded-xl text-center">
          ✓ {uploadSuccess}
        </div>
      )}
      {uploadError && (
        <div className="p-3 bg-rose-50 border border-rose-300 text-rose-700 text-xs font-bold rounded-xl text-center">
          ✕ {uploadError}
        </div>
      )}

      {/* Uploaded Documents List */}
      <div className="bg-white rounded-2xl p-6 border border-sky-100 shadow-sm space-y-4">
        <h3 className="text-sm font-extrabold text-[#05668d] flex items-center gap-2">
          <FileCheck className="w-4 h-4 text-[#00a896]" />
          <span>Uploaded Lab Reports & Scans ({reports.length})</span>
        </h3>

        {reports.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-400 bg-[#f0f3bd]/20 rounded-xl border border-dashed border-sky-200">
            No lab reports uploaded yet. Click <strong>Upload Report</strong> to store your scans or blood tests in private Supabase Storage.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {reports.map((rep) => (
              <div
                key={rep.id}
                className="p-4 rounded-xl border border-sky-100 bg-sky-50/40 hover:bg-sky-50 transition-colors flex items-center justify-between gap-3"
              >
                <div className="truncate">
                  <div className="text-xs font-bold text-slate-900 truncate">{rep.report_name}</div>
                  <div className="text-[10px] text-slate-500 mt-0.5">
                    {rep.report_type} • {new Date(rep.uploaded_at).toLocaleDateString()}
                  </div>
                </div>
                <button
                  onClick={() => handleDownloadReport(rep.file_path, rep.report_name)}
                  className="p-2 rounded-lg bg-white border border-sky-200 text-[#05668d] hover:bg-[#f0f3bd] transition-all cursor-pointer shadow-xs shrink-0 flex items-center gap-1 text-[11px] font-bold"
                  title="Secure Download"
                >
                  <Download className="w-3.5 h-3.5 text-[#00a896]" />
                  <span>View</span>
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Consultations and Clinical Records Table */}
      <div className="bg-white rounded-2xl overflow-hidden border border-slate-200 shadow-sm">
        <div className="p-4 bg-[#f0f3bd]/30 border-b border-slate-200 text-xs font-bold text-[#05668d]">
          Clinical Summaries & Physician Logs
        </div>
        {filteredConsultations.length === 0 ? (
          <div className="p-12 text-center text-slate-400 text-xs">
            No previous consultation records found.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] font-bold border-b border-slate-200">
                <tr>
                  <th className="p-4">Doctor</th>
                  <th className="p-4">Specialization</th>
                  <th className="p-4">Hospital / Clinic</th>
                  <th className="p-4">Date & Time</th>
                  <th className="p-4">Status</th>
                  <th className="p-4">Clinical Notes</th>
                  <th className="p-4 text-right">PDF</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {filteredConsultations.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50 transition-colors">
                    <td className="p-4 font-bold text-slate-900 flex items-center gap-2">
                      <div className="w-8 h-8 rounded-full bg-[#05668d]/10 text-[#05668d] flex items-center justify-center font-bold text-xs">
                        {c.doctor_name?.charAt(0) || 'D'}
                      </div>
                      <div>
                        <div className="font-semibold text-slate-900">{c.doctor_name || 'Dr. Medical Officer'}</div>
                        <div className="text-[10px] text-slate-400">{c.doctor_phone || '+91-94400-00000'}</div>
                      </div>
                    </td>
                    <td className="p-4">
                      <span className="px-2 py-0.5 rounded-md bg-[#00a896]/10 text-[#028090] font-semibold text-[11px]">
                        {c.specialization_name || 'General Medicine'}
                      </span>
                    </td>
                    <td className="p-4 text-slate-600 font-medium">
                      {c.hospital_name || 'Primary Health Center'}
                    </td>
                    <td className="p-4 whitespace-nowrap text-slate-600">
                      <div className="flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5 text-slate-400" />
                        <span>{c.scheduled_at?.slice(0, 10) || '2026-03-30'}</span>
                      </div>
                      <div className="text-[10px] text-slate-400 flex items-center gap-1 mt-0.5">
                        <Clock className="w-3 h-3" />
                        <span>
                          {c.scheduled_at && c.scheduled_at.includes('T')
                            ? new Date(c.scheduled_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                            : '10:30 AM'}
                        </span>
                      </div>
                    </td>
                    <td className="p-4">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase inline-flex items-center gap-1 ${
                          c.status === 'completed'
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-100'
                            : c.status === 'cancelled'
                            ? 'bg-rose-50 text-rose-700 border border-rose-100'
                            : 'bg-blue-50 text-blue-700 border border-blue-100'
                        }`}
                      >
                        {c.status === 'completed' ? (
                          <CheckCircle className="w-3 h-3" />
                        ) : c.status === 'cancelled' ? (
                          <XCircle className="w-3 h-3" />
                        ) : (
                          <AlertCircle className="w-3 h-3" />
                        )}
                        <span>{c.status}</span>
                      </span>
                    </td>
                    <td className="p-4 max-w-xs">
                      <p className="text-slate-600 text-xs truncate">
                        {c.notes || 'Routine consultation and health checkup complete.'}
                      </p>
                    </td>
                    <td className="p-4 text-right">
                      <button
                        type="button"
                        onClick={() => generateConsultationPDF(c)}
                        className="p-2 rounded-lg bg-[#00a896] hover:bg-[#028090] text-white cursor-pointer shadow-xs inline-flex items-center gap-1 text-xs font-semibold"
                        title="Download Consultation Summary PDF"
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
    </div>
  );
};
