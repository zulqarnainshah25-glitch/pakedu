import React, { useState, useMemo } from 'react';
import { jsPDF } from 'jspdf';
import html2canvas from 'html2canvas-pro';
import { useSms } from '../context/SmsContext';
import { Download, Printer, Users, Filter, CheckCircle2, ShieldCheck, GraduationCap, School as SchoolIcon } from 'lucide-react';

export const AdmitCardGenerator: React.FC = () => {
  const { activeSchool, students, classes, timetableEntries, exams } = useSms();

  if (!activeSchool) return null;

  const [selectedClassId, setSelectedClassId] = useState<string>('');
  const [selectedSection, setSelectedSection] = useState<string>('all');
  const [selectedStudentId, setSelectedStudentId] = useState<string>(students?.[0]?.id || '');
  const [isGeneratingBatch, setIsGeneratingBatch] = useState(false);

  // Filter sections available in selected class
  const availableSections = useMemo(() => {
    if (!selectedClassId) return [];
    const matched = classes.filter((c) => c.id === selectedClassId || c.grade === selectedClassId);
    return Array.from(new Set(matched.map((c) => c.section).filter(Boolean)));
  }, [selectedClassId, classes]);

  // Filter students based on class and section
  const filteredStudents = useMemo(() => {
    return students.filter((s) => {
      if (selectedClassId && s.classId !== selectedClassId && s.grade !== selectedClassId) return false;
      if (selectedSection !== 'all' && s.section !== selectedSection) return false;
      return true;
    });
  }, [students, selectedClassId, selectedSection]);

  const activeStudent = useMemo(() => {
    return students.find((s) => s.id === selectedStudentId) || filteredStudents[0] || students[0] || null;
  }, [selectedStudentId, filteredStudents, students]);

  const studentClass = useMemo(() => {
    if (!activeStudent) return null;
    return classes.find((c) => c.id === activeStudent.classId) || classes.find((c) => c.grade === activeStudent.grade) || null;
  }, [activeStudent, classes]);

  const studentTimetable = useMemo(() => {
    if (!activeStudent) return [];
    return timetableEntries.filter((e: any) => e.classId === activeStudent.classId || e.grade === activeStudent.grade);
  }, [activeStudent, timetableEntries]);

  const studentExams = useMemo(() => {
    if (!activeStudent) return [];
    return exams.filter((e: any) => e.classIds?.includes(activeStudent.classId) || e.classIds?.includes(activeStudent.grade));
  }, [activeStudent, exams]);

  const generatePDF = async () => {
    const el = document.getElementById('admit-card-preview');
    if (!el) {
      console.error('[AdmitCard] #admit-card-preview element not found');
      return;
    }
    try {
      console.log('[AdmitCard] Generating PDF with html2canvas-pro...');
      const canvas = await html2canvas(el, {
        scale: 2,
        useCORS: true,
        allowTaint: false,
        backgroundColor: '#ffffff',
        logging: false,
      });
      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF('p', 'mm', 'a4');
      const pdfWidth = 210;
      const pdfHeight = (canvas.height * pdfWidth) / canvas.width;
      pdf.addImage(imgData, 'PNG', 0, 0, pdfWidth, pdfHeight);
      pdf.save(`Admit_Card_${activeStudent?.grNumber || 'Student'}.pdf`);
      console.log('[AdmitCard] PDF generated successfully');
    } catch (err) {
      console.error('[AdmitCard] PDF Generation error:', err);
      alert(`Failed to generate PDF: ${err instanceof Error ? err.message : String(err)}. Please try using the Print button.`);
    }
  };

  const printCard = () => {
    window.print();
  };

  const generateBatchPDFForClass = async () => {
    if (filteredStudents.length === 0) {
      alert('No students found in the selected class/section.');
      return;
    }
    setIsGeneratingBatch(true);
    try {
      const pdf = new jsPDF('p', 'mm', 'a4');
      for (let i = 0; i < filteredStudents.length; i++) {
        setSelectedStudentId(filteredStudents[i].id);
        // Allow DOM to update
        await new Promise((res) => setTimeout(res, 300));
        const el = document.getElementById('admit-card-preview');
        if (!el) continue;
        const canvas = await html2canvas(el, {
          scale: 1.5,
          useCORS: true,
          allowTaint: false,
          backgroundColor: '#ffffff',
          logging: false,
        });
        const imgData = canvas.toDataURL('image/png');
        if (i > 0) pdf.addPage();
        pdf.addImage(imgData, 'PNG', 0, 0, 210, (canvas.height * 210) / canvas.width);
      }
      pdf.save(`Admit_Cards_${selectedClassId || 'Class'}_Batch.pdf`);
    } catch (err) {
      console.error('[AdmitCard] Batch PDF error:', err);
      alert('Batch PDF generation failed.');
    } finally {
      setIsGeneratingBatch(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Filter & Action Bar */}
      <div className="p-4 bg-white dark:bg-[#1C1215] rounded-2xl border border-[#E7E0D4] dark:border-[rgba(255,253,249,0.14)] shadow-xs flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <Filter className="w-4 h-4 text-[#78716C]" />
            <span className="text-xs font-semibold text-[#44403C] dark:text-[#E7E0D4]">Filter Class:</span>
          </div>
          <select
            value={selectedClassId}
            onChange={(e) => {
              setSelectedClassId(e.target.value);
              setSelectedSection('all');
            }}
            className="px-3 py-1.5 text-xs rounded-xl border border-[#D6CCC2] dark:border-[rgba(255,253,249,0.14)] bg-[#FAF8F5] dark:bg-[#2C1215] text-[#1C1917] dark:text-[#FAF8F5]"
          >
            <option value="">-- All Classes --</option>
            {classes.map((cls) => (
              <option key={cls.id} value={cls.id}>
                {cls.grade} {cls.section ? `- ${cls.section}` : ''}
              </option>
            ))}
          </select>

          {availableSections.length > 0 && (
            <select
              value={selectedSection}
              onChange={(e) => setSelectedSection(e.target.value)}
              className="px-3 py-1.5 text-xs rounded-xl border border-[#D6CCC2] dark:border-[rgba(255,253,249,0.14)] bg-[#FAF8F5] dark:bg-[#2C1215] text-[#1C1917] dark:text-[#FAF8F5]"
            >
              <option value="all">All Sections</option>
              {availableSections.map((sec) => (
                <option key={sec} value={sec}>
                  Section {sec}
                </option>
              ))}
            </select>
          )}

          <div className="flex items-center gap-2 ml-2">
            <Users className="w-4 h-4 text-[#78716C]" />
            <span className="text-xs font-semibold text-[#44403C] dark:text-[#E7E0D4]">Student:</span>
          </div>
          <select
            value={selectedStudentId}
            onChange={(e) => setSelectedStudentId(e.target.value)}
            className="px-3 py-1.5 text-xs rounded-xl border border-[#D6CCC2] dark:border-[rgba(255,253,249,0.14)] bg-[#FAF8F5] dark:bg-[#2C1215] text-[#1C1917] dark:text-[#FAF8F5] min-w-[200px]"
          >
            {filteredStudents.length === 0 ? (
              <option value="">No students in filter</option>
            ) : (
              filteredStudents.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.fullName} (GR: {s.grNumber})
                </option>
              ))
            )}
          </select>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2">
          <button
            onClick={generateBatchPDFForClass}
            disabled={isGeneratingBatch || filteredStudents.length === 0}
            className="px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-medium flex items-center gap-1.5 shadow-xs transition disabled:opacity-50"
          >
            <Users className="w-3.5 h-3.5" />
            {isGeneratingBatch ? 'Generating Batch...' : `Download Class Batch (${filteredStudents.length})`}
          </button>
          <button
            onClick={generatePDF}
            className="px-3.5 py-2 rounded-xl bg-red-700 hover:bg-red-800 text-white text-xs font-medium flex items-center gap-1.5 shadow-xs transition"
          >
            <Download className="w-3.5 h-3.5" />
            Download PDF
          </button>
          <button
            onClick={printCard}
            className="px-3.5 py-2 rounded-xl bg-[#292524] hover:bg-[#1C1917] text-white text-xs font-medium flex items-center gap-1.5 shadow-xs transition"
          >
            <Printer className="w-3.5 h-3.5" />
            Print Card
          </button>
        </div>
      </div>

      {/* Printable Admit Card Container */}
      <div className="flex justify-center overflow-x-auto p-4 bg-gray-100 dark:bg-black/40 rounded-2xl">
        <div
          id="admit-card-preview"
          className="w-[210mm] min-h-[297mm] bg-white text-[#1C1917] p-10 shadow-2xl relative flex flex-col justify-between font-sans box-border"
          style={{ transform: 'scale(0.95)', transformOrigin: 'top center' }}
        >
          {/* Header */}
          <div>
            <div className="flex items-center justify-between border-b-2 border-red-900 pb-4 mb-6">
              <div className="flex items-center gap-4">
                {activeSchool.logoUrl ? (
                  <img src={activeSchool.logoUrl} alt="Logo" className="w-16 h-16 object-contain rounded-xl border border-gray-200" />
                ) : (
                  <div className="w-16 h-16 rounded-xl bg-red-900 text-white flex items-center justify-center font-bold text-xl">
                    {activeSchool.name?.[0] || 'S'}
                  </div>
                )}
                <div>
                  <h1 className="text-xl font-bold uppercase tracking-wide text-red-950">{activeSchool.name}</h1>
                  <p className="text-xs text-gray-600">{activeSchool.address || 'Government School Management System'}</p>
                  <p className="text-xs font-mono text-gray-500 mt-0.5">
                    SEMIS Code: <span className="font-bold text-gray-800">{activeSchool.semisCode || 'N/A'}</span> | Academic Session: {activeSchool.activeAcademicYear || '2025-2026'}
                  </p>
                </div>
              </div>
              <div className="text-right px-4 py-2 bg-red-50 border border-red-200 rounded-xl">
                <span className="block text-[10px] font-bold uppercase tracking-widest text-red-800">Official Document</span>
                <span className="text-sm font-extrabold text-red-950">EXAMINATION ADMIT CARD</span>
              </div>
            </div>

            {/* Student Bio & Photo Grid */}
            {activeStudent ? (
              <div className="grid grid-cols-4 gap-6 p-5 bg-gray-50 rounded-2xl border border-gray-200 mb-6">
                <div className="col-span-3 grid grid-cols-2 gap-y-3 gap-x-6 text-xs">
                  <div>
                    <span className="text-gray-500 block text-[10px] uppercase font-semibold">Student Name</span>
                    <span className="font-bold text-sm text-gray-900">{activeStudent.fullName}</span>
                  </div>
                  <div>
                    <span className="text-gray-500 block text-[10px] uppercase font-semibold">Father's Name</span>
                    <span className="font-bold text-sm text-gray-900">{activeStudent.fatherName}</span>
                  </div>
                  <div>
                    <span className="text-gray-500 block text-[10px] uppercase font-semibold">GR Number / Student ID</span>
                    <span className="font-mono font-bold text-red-900">{activeStudent.grNumber} / {activeStudent.studentId || 'N/A'}</span>
                  </div>
                  <div>
                    <span className="text-gray-500 block text-[10px] uppercase font-semibold">Class & Section</span>
                    <span className="font-bold text-gray-900">{studentClass?.grade || activeStudent.grade || 'N/A'} {studentClass?.section ? `- ${studentClass.section}` : activeStudent.section ? `- ${activeStudent.section}` : ''}</span>
                  </div>
                  <div>
                    <span className="text-gray-500 block text-[10px] uppercase font-semibold">Parent ID (Portal)</span>
                    <span className="font-mono font-bold text-gray-800">{activeStudent.parentId || 'N/A'}</span>
                  </div>
                  <div>
                    <span className="text-gray-500 block text-[10px] uppercase font-semibold">Date of Birth / Gender</span>
                    <span className="font-medium text-gray-800">{activeStudent.dob || 'N/A'} ({activeStudent.gender})</span>
                  </div>
                </div>

                <div className="col-span-1 flex flex-col items-center justify-center">
                  {activeStudent.photoUrl ? (
                    <img src={activeStudent.photoUrl} alt="Student" className="w-24 h-28 object-cover rounded-xl border-2 border-red-900 shadow-sm" />
                  ) : (
                    <div className="w-24 h-28 rounded-xl bg-gray-200 border-2 border-gray-300 flex items-center justify-center text-gray-400 text-xs font-medium text-center p-2">
                      No Photo Available
                    </div>
                  )}
                  <span className="text-[10px] text-gray-500 mt-1 font-semibold uppercase">Candidate Photo</span>
                </div>
              </div>
            ) : (
              <div className="p-8 text-center text-gray-500 bg-gray-50 rounded-2xl mb-6">
                Please select a student above to view their Admit Card.
              </div>
            )}

            {/* Timetable Section */}
            <div className="mb-6">
              <h2 className="text-xs font-bold uppercase tracking-wider text-red-900 mb-2 border-l-4 border-red-900 pl-2">Class Timetable</h2>
              {studentTimetable.length > 0 ? (
                <table className="w-full text-xs border-collapse border border-gray-200">
                  <thead>
                    <tr className="bg-red-950 text-white">
                      <th className="border border-gray-300 p-2 text-left">Day</th>
                      <th className="border border-gray-300 p-2 text-left">Period / Time</th>
                      <th className="border border-gray-300 p-2 text-left">Subject</th>
                    </tr>
                  </thead>
                  <tbody>
                    {studentTimetable.map((e: any, idx: number) => (
                      <tr key={e.id || idx} className="even:bg-gray-50">
                        <td className="border border-gray-200 p-1.5 font-medium">{e.day}</td>
                        <td className="border border-gray-200 p-1.5 font-mono">{e.timeSlot || `Period ${e.periodNumber}`}</td>
                        <td className="border border-gray-200 p-1.5 font-semibold text-gray-900">{e.subject}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <div className="p-3 bg-gray-50 rounded-xl text-xs text-gray-500 border border-gray-200 text-center">
                  No active timetable entries found for this class.
                </div>
              )}
            </div>

            {/* Exam Information Section */}
            <div className="mb-6">
              <h2 className="text-xs font-bold uppercase tracking-wider text-red-900 mb-2 border-l-4 border-red-900 pl-2">Scheduled Examinations & Terms</h2>
              {studentExams.length > 0 ? (
                <table className="w-full text-xs border-collapse border border-gray-200">
                  <thead>
                    <tr className="bg-red-950 text-white">
                      <th className="border border-gray-300 p-2 text-left">Exam / Term Name</th>
                      <th className="border border-gray-300 p-2 text-left">Type</th>
                      <th className="border border-gray-300 p-2 text-left">Exam Subjects</th>
                    </tr>
                  </thead>
                  <tbody>
                    {studentExams.map((ex: any, idx: number) => (
                      <tr key={ex.id || idx} className="even:bg-gray-50">
                        <td className="border border-gray-200 p-1.5 font-bold text-gray-900">{ex.title}</td>
                        <td className="border border-gray-200 p-1.5">{ex.termType || 'Terminal'}</td>
                        <td className="border border-gray-200 p-1.5">
                          {ex.subjects?.map((s: any) => s.name).join(', ') || 'All Class Subjects'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <div className="p-3 bg-gray-50 rounded-xl text-xs text-gray-500 border border-gray-200 text-center">
                  No upcoming examinations scheduled in Firestore for this class.
                </div>
              )}
            </div>

            {/* Examination Rules & Instructions */}
            <div className="p-4 bg-amber-50/60 rounded-xl border border-amber-200 text-[11px] text-amber-900 mb-8 space-y-1">
              <span className="font-bold block uppercase text-amber-950 mb-1">Important Instructions for Candidates:</span>
              <p>1. Candidates must bring this admit card to the examination hall on every test day.</p>
              <p>2. Arrive at least 15 minutes prior to the commencement of examination.</p>
              <p>3. Use of mobile phones, smart watches, or unfair means is strictly prohibited inside the hall.</p>
            </div>
          </div>

          {/* Footer Signatures */}
          <div className="pt-6 border-t border-gray-300 flex items-end justify-between text-xs mt-auto">
            <div className="text-center">
              <div className="w-40 border-b border-gray-400 mb-1"></div>
              <span className="text-gray-600 font-semibold uppercase text-[10px]">Candidate's Signature</span>
            </div>
            <div className="text-center">
              <span className="font-mono font-bold text-[10px] text-red-900 bg-red-50 px-2 py-1 rounded border border-red-200">
                VERIFIED ADMIT CARD
              </span>
            </div>
            <div className="text-center">
              <div className="w-40 border-b border-gray-400 mb-1"></div>
              <span className="text-gray-600 font-semibold uppercase text-[10px]">Principal / Controller of Exams</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
