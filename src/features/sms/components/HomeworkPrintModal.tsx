import React, { useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Download, Loader2, Printer, X } from 'lucide-react';
import { triggerPrintDocument } from '../../../utils/printDocument';
import { exportA4ElementAsPdf } from '../../../utils/mobilePdfExport';
import { getHomeworkDirectionProps } from '../../../utils/homeworkAiHelpers';

export interface PrintableHomeworkData {
  title?: string;
  subject: string;
  grade?: string;
  section?: string;
  duration?: string;
  difficulty?: string;
  topics?: string;
  content?: string;
  description?: string;
  assignedDate?: string;
  dueDate?: string;
  teacherName?: string;
  generatedBy?: string;
}

interface HomeworkPrintModalProps {
  homework: PrintableHomeworkData | null;
  schoolName?: string;
  onClose: () => void;
}

/**
 * Isolated A4 Print & PDF Export modal for AI-generated and Diary homework.
 * Automatically honors RTL (Sindhi/Urdu) and LTR (English) text direction on screen, print, and PDF.
 */
export const HomeworkPrintModal: React.FC<HomeworkPrintModalProps> = ({
  homework,
  schoolName,
  onClose,
}) => {
  const sheetRef = useRef<HTMLDivElement | null>(null);
  const [isExportingPdf, setIsExportingPdf] = useState(false);

  if (!homework || typeof document === 'undefined') {
    return null;
  }

  const bodyText = homework.content || homework.description || '';
  const contentDir = getHomeworkDirectionProps(bodyText);
  const titleDir = getHomeworkDirectionProps(homework.title || bodyText);
  const topicsDir = getHomeworkDirectionProps(homework.topics);

  const safeSubjectSlug = (homework.subject || 'homework')
    .replace(/[^a-zA-Z0-9\u0600-\u06FF_-]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'homework';

  const handleDownloadPdf = async () => {
    if (!sheetRef.current) return;
    setIsExportingPdf(true);
    try {
      await exportA4ElementAsPdf(
        sheetRef.current,
        `Homework-${safeSubjectSlug}-${homework.dueDate || 'Sheet'}.pdf`
      );
    } catch {
      await triggerPrintDocument();
    } finally {
      setIsExportingPdf(false);
    }
  };

  return createPortal(
    <div
      className="homework-print-modal-overlay fixed inset-0 z-[9999] flex items-center justify-center bg-black/75 backdrop-blur-xs p-3 sm:p-6 print:static print:bg-transparent print:p-0 print:block"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Printable Homework Sheet"
    >
      <div
        className="w-full max-w-4xl max-h-[92dvh] bg-[#FFFDF9] text-[#1C1917] rounded-2xl shadow-2xl flex flex-col overflow-hidden print:max-w-none print:max-h-none print:shadow-none print:rounded-none print:overflow-visible print:block"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="no-print print:hidden shrink-0 flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 border-b border-[#E7E0D4] bg-[#FFFDF9]">
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-[#1C1917] truncate">
              Homework Sheet · {homework.subject}
              {homework.grade ? ` (${homework.grade}${homework.section ? ` - ${homework.section}` : ''})` : ''}
            </h3>
            <p className="text-[11px] text-[#57534E]">
              Script Direction: {contentDir.isRtl ? 'RTL (Urdu / Sindhi)' : 'LTR (English)'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={isExportingPdf}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#C2410C] hover:bg-[#9A3412] text-white text-xs font-bold transition cursor-pointer disabled:opacity-60"
            >
              {isExportingPdf ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Download className="w-3.5 h-3.5" />
              )}
              <span>{isExportingPdf ? 'Generating PDF...' : 'Download PDF'}</span>
            </button>
            <button
              type="button"
              onClick={() => void triggerPrintDocument()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#7F1D1D] hover:bg-[#651414] text-white text-xs font-bold transition cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print / Save as PDF</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl bg-[#F3EFEA] hover:bg-[#E7E0D4] text-[#44403C] cursor-pointer"
              aria-label="Close homework print preview"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-6 bg-[#F3EFEA]/60 print:p-0 print:bg-white print:overflow-visible">
          <div
            ref={sheetRef}
            className="printable-a4-sheet bg-white border border-[#E7E0D4] rounded-xl p-6 sm:p-8 text-[#1C1917] space-y-4 shadow-xs"
          >
            <div className="border-b-2 border-[#7F1D1D] pb-3 flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#7F1D1D]">
                  {schoolName || 'PakEdu Institutional School'} · Daily Homework Assignment
                </div>
                {homework.title && (
                  <h1
                    dir={titleDir.dir}
                    className={`${titleDir.directionClass} text-lg sm:text-xl font-extrabold text-[#1C1917] mt-1`}
                  >
                    {homework.title}
                  </h1>
                )}
              </div>
              <div className="text-xs text-right space-y-0.5 shrink-0">
                {homework.grade && (
                  <div>
                    <strong>Class:</strong> {homework.grade}
                    {homework.section ? ` - ${homework.section}` : ''}
                  </div>
                )}
                <div>
                  <strong>Subject:</strong> {homework.subject}
                  {homework.duration ? ` · ${homework.duration}` : ''}
                  {homework.difficulty ? ` (${homework.difficulty})` : ''}
                </div>
                {(homework.assignedDate || homework.dueDate) && (
                  <div>
                    {homework.assignedDate && (
                      <>
                        <strong>Assigned:</strong> {homework.assignedDate}
                      </>
                    )}
                    {homework.assignedDate && homework.dueDate && ' · '}
                    {homework.dueDate && (
                      <>
                        <strong>Due:</strong> {homework.dueDate}
                      </>
                    )}
                  </div>
                )}
                {(homework.generatedBy || homework.teacherName) && (
                  <div>
                    <strong>Prepared By:</strong> {homework.generatedBy || homework.teacherName}
                  </div>
                )}
              </div>
            </div>

            {homework.topics && (
              <div className="p-3 rounded-lg bg-[#FAF8F5] border border-[#E7E0D4] text-xs space-y-1">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#7F1D1D]">
                  Topics / Chapters Covered
                </div>
                <p
                  dir={topicsDir.dir}
                  className={`${topicsDir.directionClass} font-semibold text-[#1C1917]`}
                >
                  {homework.topics}
                </p>
              </div>
            )}

            <pre
              dir={contentDir.dir}
              className={`homework-printable-content ${contentDir.directionClass} text-sm font-sans text-[#1C1917] whitespace-pre-wrap leading-relaxed bg-[#FFFDF9] p-4 sm:p-5 rounded-xl border border-[#E7E0D4]`}
            >
              {bodyText}
            </pre>

            <div className="pt-3 border-t border-[#E7E0D4] flex items-center justify-between text-[10px] text-[#78716C]">
              <span>Generated with PakEdu Portal · Official Student Homework Diary</span>
              <span>Parent Signature: ______________________</span>
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
