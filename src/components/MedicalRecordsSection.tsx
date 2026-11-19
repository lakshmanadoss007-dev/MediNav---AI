import React, { useState } from 'react';
import {
  FileText,
  Download,
  Search,
  Calendar,
  Stethoscope,
  ChevronRight,
  User,
  MapPin,
  Clock,
  ShieldCheck,
} from 'lucide-react';
import { Language } from '../types';
import { generateSymptomReportPDF, generateConsultationPDF } from '../lib/pdfGenerator';

interface Props {
  reports: any[];
  consultations: any[];
  lang: Language;
  patientName?: string;
  patientLocation?: string;
  patientAge?: number | null;
}

export const MedicalRecordsSection: React.FC<Props> = ({
  reports,
  consultations,
  lang,
  patientName = 'Rahul Sharma',
  patientLocation = 'Melur Rural Village, Madurai',
  patientAge = 42,
}) => {
  const [activeTab, setActiveTab] = useState<'reports' | 'consultations'>('reports');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedReport, setSelectedReport] = useState<any | null>(null);

  const filteredReports = reports.filter((r) => {
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    return (
      r.symptom_summary?.toLowerCase().includes(q) ||
      r.body_category?.toLowerCase().includes(q) ||
      r.affected_subarea?.toLowerCase().includes(q) ||
      r.recommended_specialization?.toLowerCase().includes(q)
    );
  });

  const filteredConsultations = consultations.filter((c) => {
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    return (
      c.doctor_name?.toLowerCase().includes(q) ||
      c.specialization_name?.toLowerCase().includes(q) ||
      c.hospital_name?.toLowerCase().includes(q)
    );
  });

  const handleDownloadReportPDF = (r: any) => {
    generateSymptomReportPDF({
      reportId: r.id,
      patientName,
      patientAge,
      patientLocation: r.patient_location || patientLocation,
      bodyCategory: r.body_category,
      bodyPart: r.affected_subarea,
      symptoms: r.symptom_summary,
      severity: r.severity_score,
      duration: r.duration_text,
      recommendedSpecialization: r.recommended_specialization,
      doctorName: r.doctor_name,
      hospitalName: r.hospital_name,
      createdAt: r.created_at,
      aiFindings: r.ai_visible_findings,
      emergencyFlagged: r.emergency_flagged,
    });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="ref-card p-6 border-l-4 border-[#0284C7] flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#0284C7]">
            <FileText className="w-4 h-4" />
            <span>Encrypted Health Records</span>
          </div>
          <h2 className="text-2xl font-black text-slate-900 mt-1">
            {lang === 'ta' ? 'மருத்துவ பதிவுகள் & வரலாறு' : lang === 'hi' ? 'मेडिकल रिकॉर्ड्स और इतिहास' : 'Medical Records & Consultation History'}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            View past triage reports, download PDF summaries, and track physician notes.
          </p>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search records..."
            className="w-full pl-9 pr-3 py-1.5 rounded-xl border border-slate-200 text-slate-900 text-xs outline-none focus:border-[#0284C7]"
          />
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 border-b border-slate-200 pb-2">
        <button
          type="button"
          onClick={() => setActiveTab('reports')}
          className={`py-2 px-4 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
            activeTab === 'reports' ? 'bg-[#0284C7] text-white shadow-xs' : 'bg-slate-100 text-slate-600 hover:text-slate-900'
          }`}
        >
          Symptom Reports ({filteredReports.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('consultations')}
          className={`py-2 px-4 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
            activeTab === 'consultations' ? 'bg-[#0284C7] text-white shadow-xs' : 'bg-slate-100 text-slate-600 hover:text-slate-900'
          }`}
        >
          Consultation Records ({filteredConsultations.length})
        </button>
      </div>

      {/* Reports Grid */}
      {activeTab === 'reports' && (
        <div className="space-y-4">
          {filteredReports.length === 0 ? (
            <div className="p-12 text-center rounded-2xl ref-card text-slate-400 text-sm">
              No symptom reports found.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredReports.map((r) => (
                <div key={r.id} className="ref-card p-5 space-y-3.5 border border-slate-200">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-[#0284C7]">#REP-{String(r.id).padStart(5, '0')}</span>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          r.emergency_flagged ? 'bg-red-100 text-red-700' : 'bg-emerald-100 text-emerald-700'
                        }`}>
                          {r.emergency_flagged ? 'EMERGENCY' : 'TRIAGE COMPLETED'}
                        </span>
                      </div>
                      <h4 className="font-bold text-slate-900 text-sm mt-1">
                        {r.body_category} - {r.affected_subarea || 'General Area'}
                      </h4>
                    </div>

                    <span className="text-[11px] text-slate-400 flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5" />
                      {new Date(r.created_at).toLocaleDateString()}
                    </span>
                  </div>

                  <p className="text-xs text-slate-600 line-clamp-2">"{r.symptom_summary}"</p>

                  <div className="p-2.5 rounded-xl bg-slate-50 text-xs space-y-1 text-slate-600 border border-slate-100">
                    <div className="flex justify-between">
                      <span>Severity:</span>
                      <strong className="text-slate-900 font-mono">{r.severity_score}/10</strong>
                    </div>
                    <div className="flex justify-between">
                      <span>Specialist:</span>
                      <strong className="text-[#0284C7]">{r.recommended_specialization || 'General Physician'}</strong>
                    </div>
                  </div>

                  <div className="pt-2 flex items-center justify-between border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => handleDownloadReportPDF(r)}
                      className="px-3 py-1.5 rounded-lg bg-[#0284C7] hover:bg-[#0369A1] text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer shadow-xs"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download PDF</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setSelectedReport(r)}
                      className="text-xs text-[#0284C7] hover:underline font-bold cursor-pointer"
                    >
                      View Details
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Consultations Table */}
      {activeTab === 'consultations' && (
        <div className="ref-card overflow-hidden border border-slate-200">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] font-bold border-b border-slate-200">
              <tr>
                <th className="p-4">Doctor</th>
                <th className="p-4">Specialization</th>
                <th className="p-4">Date & Time</th>
                <th className="p-4">Type</th>
                <th className="p-4">Fee</th>
                <th className="p-4">Status</th>
                <th className="p-4 text-right">PDF</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {filteredConsultations.map((c) => (
                <tr key={c.id} className="hover:bg-slate-50 transition-colors">
                  <td className="p-4 font-bold text-slate-900 flex items-center gap-2">
                    {c.avatar_url && (
                      <img src={c.avatar_url} alt={c.doctor_name} className="w-7 h-7 rounded-full object-cover" />
                    )}
                    <span>{c.doctor_name}</span>
                  </td>
                  <td className="p-4 text-[#0284C7] font-semibold">{c.specialization_name}</td>
                  <td className="p-4">{c.scheduled_at}</td>
                  <td className="p-4 capitalize">{c.consultation_type?.replace('_', ' ')}</td>
                  <td className="p-4 font-mono">{c.is_free ? 'FREE' : `₹${c.consultation_fee || 150}`}</td>
                  <td className="p-4">
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                      c.status === 'completed' ? 'bg-emerald-100 text-emerald-800' : 'bg-blue-100 text-blue-800'
                    }`}>
                      {c.status}
                    </span>
                  </td>
                  <td className="p-4 text-right">
                    <button
                      type="button"
                      onClick={() => generateConsultationPDF(c)}
                      className="p-1.5 rounded-lg bg-[#0284C7] hover:bg-[#0369A1] text-white cursor-pointer shadow-xs"
                      title="Download Consultation PDF"
                    >
                      <Download className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Detail Modal */}
      {selectedReport && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-lg p-6 space-y-4 relative shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="font-bold text-base text-slate-900">
                Report #REP-{String(selectedReport.id).padStart(5, '0')}
              </h3>
              <button
                type="button"
                onClick={() => setSelectedReport(null)}
                className="text-slate-400 hover:text-slate-700 font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="space-y-2 text-xs text-slate-700">
              <div><strong>Affected Area:</strong> {selectedReport.body_category} ({selectedReport.affected_subarea})</div>
              <div><strong>Symptoms:</strong> {selectedReport.symptom_summary}</div>
              <div><strong>Severity:</strong> {selectedReport.severity_score}/10</div>
              <div><strong>Duration:</strong> {selectedReport.duration_text}</div>
              <div><strong>Recommended Specialist:</strong> {selectedReport.recommended_specialization}</div>
              {selectedReport.reasoning_en && (
                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-[11px]">
                  <strong>Clinical Assessment:</strong> {selectedReport.reasoning_en}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => handleDownloadReportPDF(selectedReport)}
              className="w-full py-2.5 rounded-xl bg-[#0284C7] text-white font-bold text-xs flex items-center justify-center gap-2 cursor-pointer shadow-sm"
            >
              <Download className="w-4 h-4" />
              <span>Download Official PDF Report</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
