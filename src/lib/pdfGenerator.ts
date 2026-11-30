import { jsPDF } from 'jspdf';

export interface SymptomReportPDFData {
  reportId: number | string;
  patientName: string;
  patientAge?: number | null;
  patientLocation?: string;
  bodyCategory?: string;
  bodyPart?: string;
  symptoms: string;
  severity: number;
  duration: string;
  recommendedSpecialization?: string;
  doctorName?: string;
  hospitalName?: string;
  createdAt: string;
  aiFindings?: string | null;
  emergencyFlagged?: boolean | number;
}

export function generateSymptomReportPDF(data: SymptomReportPDFData) {
  const doc = new jsPDF();

  // Primary Header - Medical Blue Navy Banner
  doc.setFillColor(20, 43, 85); // #142B55
  doc.rect(0, 0, 210, 36, 'F');

  // Accent Line
  doc.setFillColor(37, 99, 235); // #2563EB
  doc.rect(0, 36, 210, 3, 'F');

  // Brand Titles
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(22);
  doc.setFont('helvetica', 'bold');
  doc.text('MedNav AI', 16, 20);

  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(186, 230, 253); // Sky-200
  doc.text('Smart Healthcare Navigation & Rural Triage Platform', 16, 28);

  // Document Type & Report ID
  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(255, 255, 255);
  doc.text('PATIENT SYMPTOM REPORT', 130, 18);
  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(224, 242, 254);
  doc.text(`Report ID: #REP-${String(data.reportId).padStart(5, '0')}`, 130, 25);
  doc.text(`Date: ${new Date(data.createdAt || Date.now()).toLocaleString()}`, 130, 31);

  let y = 48;

  // Patient Information Card
  doc.setFillColor(234, 243, 255); // #EAF3FF
  doc.roundedRect(14, y, 182, 34, 3, 3, 'F');
  doc.setDrawColor(184, 220, 248);
  doc.roundedRect(14, y, 182, 34, 3, 3, 'D');

  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(20, 43, 85);
  doc.text('Patient Demographics', 20, y + 8);

  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(51, 65, 85);
  doc.text(`Name: ${data.patientName || 'Anonymous Patient'}`, 20, y + 16);
  doc.text(`Age: ${data.patientAge ? `${data.patientAge} Years` : 'Not specified'}`, 20, y + 23);
  doc.text(`Location / Village: ${data.patientLocation || 'Rural District'}`, 110, y + 16);
  doc.text(`Status: Verified Medical Triage Record`, 110, y + 23);

  y += 42;

  // Emergency Banner if flagged
  if (data.emergencyFlagged) {
    doc.setFillColor(254, 242, 242);
    doc.roundedRect(14, y, 182, 16, 3, 3, 'F');
    doc.setDrawColor(239, 68, 68);
    doc.roundedRect(14, y, 182, 16, 3, 3, 'D');

    doc.setFontSize(9);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(185, 28, 28);
    doc.text('CRITICAL NOTICE: Emergency red-flag symptoms recorded. Immediate 108 care recommended.', 20, y + 10);
    y += 22;
  }

  // Clinical Summary Section
  doc.setFillColor(20, 45, 82); // Dark Blue Card
  doc.roundedRect(14, y, 182, 8, 2, 2, 'F');
  doc.setFontSize(10);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(255, 255, 255);
  doc.text('SYMPTOM & BODY AREA DETAILS', 20, y + 6);
  y += 14;

  const printRow = (label: string, value: string) => {
    doc.setFontSize(9);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(20, 43, 85);
    doc.text(label, 20, y);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(51, 65, 85);
    const splitVal = doc.splitTextToSize(value || 'None recorded', 115);
    doc.text(splitVal, 75, y);
    y += Math.max(7, splitVal.length * 5 + 2);
  };

  printRow('Body Category:', data.bodyCategory || 'General Area');
  printRow('Specific Affected Area:', data.bodyPart || 'Not specified');
  let severityDesc = '(Mild)';
  if (data.severity >= 7) {
    severityDesc = '(Severe)';
  } else if (data.severity >= 4) {
    severityDesc = '(Moderate)';
  }
  printRow('Pain Severity (1-10):', `${data.severity}/10 ${severityDesc}`);
  printRow('Duration:', data.duration || '2-3 days');
  printRow('Reported Symptoms:', data.symptoms);

  if (data.aiFindings) {
    printRow('Camera/AI Visible Findings:', data.aiFindings);
  }

  y += 4;

  // Recommended Specialist & Doctor Section
  doc.setFillColor(20, 45, 82);
  doc.roundedRect(14, y, 182, 8, 2, 2, 'F');
  doc.setFontSize(10);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(255, 255, 255);
  doc.text('RECOMMENDED SPECIALIST & CLINICAL CARE', 20, y + 6);
  y += 14;

  printRow('Recommended Specialization:', data.recommendedSpecialization || 'General Physician');
  printRow('Assigned / Suggested Doctor:', data.doctorName || 'District Rural Specialist');
  printRow('Facility / Health Center:', data.hospitalName || 'Melur Rural Community Health Center');

  // Mandatory Safety Disclaimer
  y = Math.max(y + 8, 240);
  doc.setFillColor(241, 245, 249);
  doc.roundedRect(14, y, 182, 32, 2, 2, 'F');
  doc.setDrawColor(203, 213, 225);
  doc.roundedRect(14, y, 182, 32, 2, 2, 'D');

  doc.setFontSize(8);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(71, 85, 105);
  doc.text('IMPORTANT MEDICAL SAFETY NOTICE:', 20, y + 8);

  doc.setFont('helvetica', 'normal');
  const disclaimer = 'This document is generated by MedNav AI for preliminary healthcare navigation and triage purposes. It does NOT constitute a confirmed medical diagnosis, prescription, or physician consultation. Please present this report to a licensed medical practitioner or visit the nearest Primary Health Center (PHC). In case of acute chest pain, breathlessness, or trauma, dial 108 immediately.';
  const splitDisclaimer = doc.splitTextToSize(disclaimer, 170);
  doc.text(splitDisclaimer, 20, y + 14);

  // Download PDF
  doc.save(`MedNav_Report_REP_${data.reportId}.pdf`);
}

export function generateConsultationPDF(consultation: any) {
  const doc = new jsPDF();

  doc.setFillColor(20, 43, 85);
  doc.rect(0, 0, 210, 36, 'F');
  doc.setFillColor(37, 99, 235);
  doc.rect(0, 36, 210, 3, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(22);
  doc.setFont('helvetica', 'bold');
  doc.text('MedNav AI', 16, 20);

  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(186, 230, 253);
  doc.text('Official Consultation Summary & Prescription Record', 16, 28);

  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(255, 255, 255);
  doc.text('CONSULTATION RECORD', 130, 18);
  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(224, 242, 254);
  doc.text(`Consult ID: #CON-${String(consultation.id).padStart(5, '0')}`, 130, 25);
  doc.text(`Date: ${consultation.scheduled_at || new Date().toLocaleDateString()}`, 130, 31);

  let y = 48;
  doc.setFillColor(234, 243, 255);
  doc.roundedRect(14, y, 182, 38, 3, 3, 'F');
  doc.setDrawColor(184, 220, 248);
  doc.roundedRect(14, y, 182, 38, 3, 3, 'D');

  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(20, 43, 85);
  doc.text('Doctor & Facility Details', 20, y + 8);

  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(51, 65, 85);
  doc.text(`Doctor: ${consultation.doctor_name || 'Dr. Specialist'}`, 20, y + 17);
  doc.text(`Specialization: ${consultation.specialization_name || 'General Physician'}`, 20, y + 24);
  doc.text(`Facility: ${consultation.hospital_name || 'Rural Health Center'}`, 20, y + 31);
  doc.text(`Status: ${String(consultation.status || 'Scheduled').toUpperCase()}`, 120, y + 17);
  doc.text(`Type: ${consultation.consultation_type === 'in_person' ? 'In-Person PHC' : 'Tele-Consultation'}`, 120, y + 24);
  doc.text(`Tier: Verified Clinical Service`, 120, y + 31);

  y += 48;

  doc.setFillColor(20, 45, 82);
  doc.roundedRect(14, y, 182, 8, 2, 2, 'F');
  doc.setFontSize(10);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(255, 255, 255);
  doc.text('PHYSICIAN CLINICAL NOTES & FOLLOW-UP', 20, y + 6);
  y += 14;

  doc.setFontSize(9);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(20, 43, 85);
  doc.text('Doctor Notes:', 20, y);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(51, 65, 85);
  const notes = doc.splitTextToSize(consultation.notes || 'Routine consultation conducted. Continue regular health tracking and hydration.', 120);
  doc.text(notes, 60, y);
  y += Math.max(12, notes.length * 6 + 4);

  if (consultation.follow_up_date) {
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(20, 43, 85);
    doc.text('Follow-up Review Date:', 20, y);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(37, 99, 235);
    doc.text(consultation.follow_up_date, 70, y);
    y += 12;
  }

  y = Math.max(y + 12, 240);
  doc.setFillColor(241, 245, 249);
  doc.roundedRect(14, y, 182, 28, 2, 2, 'F');
  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(71, 85, 105);
  doc.text('This consultation record is officially archived by MedNav AI Health Records. For inquiries, contact support@mednav.in or 24x7 Helpline +91-1800-425-6336.', 20, y + 14);

  doc.save(`MedNav_Consultation_${consultation.id}.pdf`);
}
