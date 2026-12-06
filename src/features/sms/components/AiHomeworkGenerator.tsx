import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Calendar,
  CheckCircle2,
  Clock,
  Download,
  Layers,
  Loader2,
  Printer,
  Sparkles,
  Trash2,
  UserCheck,
  Wand2,
} from 'lucide-react';
import { auth } from '../../../firebase';
import { useSms } from '../context/SmsContext';
import {
  HomeworkDifficulty,
  HomeworkDuration,
  HomeworkItem,
} from '../types';
import {
  SUBJECT_OPTIONS,
  SyllabusPreset,
} from '../../../data/syllabusPresets';
import { loadGoogleSheetSyllabusData } from '../../../data/googleSheetLoader';
import { fetchPublicSyllabusForClassFromFirestore } from '../services/smsFirestoreService';
import {
  extractSyllabusStructureForClass,
  normalizeSmsGradeToSyllabusClassName,
} from '../utils/aiIntegrationHelpers';
import {
  HOMEWORK_DIFFICULTIES,
  HOMEWORK_DURATIONS,
  buildFallbackHomeworkContent,
  computeDueDateForHomeworkDuration,
  getHomeworkDirectionProps,
  getHomeworkRequirementsForDuration,
  type GeneratedHomeworkContent,
} from '../../../utils/homeworkAiHelpers';
import { exportA4ElementAsPdf } from '../../../utils/mobilePdfExport';
import { triggerPrintDocument } from '../../../utils/printDocument';
import {
  HomeworkPrintModal,
  type PrintableHomeworkData,
} from './HomeworkPrintModal';

interface AiHomeworkGeneratorProps {
  isAdmin: boolean;
  onNavigateToHomeworkDiary?: () => void;
  titleOverride?: string;
  hideHistory?: boolean;
}

export const AiHomeworkGenerator: React.FC<AiHomeworkGeneratorProps> = ({
  isAdmin,
  onNavigateToHomeworkDiary,
  titleOverride,
  hideHistory = false,
}) => {
  const {
    activeSchool,
    classes,
    filteredClassesForUser,
    homeworkItems,
    saveHomework,
    deleteHomework,
    canPostHomework,
    currentUserProfile,
    activeTeacher,
    isSuperAdmin,
    isReadOnlyImpersonation,
  } = useSms();

  if (isSuperAdmin || isReadOnlyImpersonation || !canPostHomework) {
    return null;
  }

  const selectableClasses = isAdmin ? classes : filteredClassesForUser;

  const [selectedClassId, setSelectedClassId] = useState<string>(
    selectableClasses[0]?.id || (isAdmin ? 'all' : '')
  );
  const [subject, setSubject] = useState<string>('Mathematics');
  const [duration, setDuration] = useState<HomeworkDuration>('1 Day');
  const [topics, setTopics] = useState<string>('');
  const [difficulty, setDifficulty] = useState<HomeworkDifficulty>('Medium');

  const [tsvSyllabus, setTsvSyllabus] = useState<SyllabusPreset[]>([]);
  const [firestoreSyllabusByClass, setFirestoreSyllabusByClass] = useState<
    Record<string, SyllabusPreset[]>
  >({});
  const fetchedClassKeysRef = useRef<Set<string>>(new Set());
  const [isLoadingSyllabus, setIsLoadingSyllabus] = useState(false);

  const [isGenerating, setIsGenerating] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [latestGenerated, setLatestGenerated] = useState<{
    homework: GeneratedHomeworkContent;
    source: 'gemini-ai' | 'offline-template';
    targetSummary: string;
    savedCount: number;
    meta: {
      subject: string;
      grade: string;
      duration: HomeworkDuration;
      difficulty: HomeworkDifficulty;
      topics: string;
      assignedDate: string;
      dueDate: string;
      generatedBy: string;
    };
  } | null>(null);
  const latestPreviewSheetRef = useRef<HTMLDivElement | null>(null);
  const [isExportingLatestPdf, setIsExportingLatestPdf] = useState(false);
  const [printModalHomework, setPrintModalHomework] =
    useState<PrintableHomeworkData | null>(null);

  // Keep selectedClassId aligned with RBAC class pool
  useEffect(() => {
    if (selectableClasses.length === 0) {
      setSelectedClassId('');
      return;
    }
    if (selectedClassId === 'all') {
      if (!isAdmin) {
        setSelectedClassId(selectableClasses[0].id);
      }
      return;
    }
    if (!selectableClasses.some((c) => c.id === selectedClassId)) {
      setSelectedClassId(selectableClasses[0].id);
    }
  }, [selectableClasses, selectedClassId, isAdmin]);

  // Load Google Sheet syllabus TSV once
  useEffect(() => {
    let active = true;
    loadGoogleSheetSyllabusData()
      .then((items) => {
        if (active && Array.isArray(items)) setTsvSyllabus(items);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const selectedClassObj = useMemo(
    () =>
      selectedClassId === 'all'
        ? null
        : selectableClasses.find((c) => c.id === selectedClassId) || null,
    [selectableClasses, selectedClassId]
  );

  const canonicalClassName = useMemo(
    () =>
      selectedClassObj
        ? normalizeSmsGradeToSyllabusClassName(selectedClassObj.grade)
        : 'Class 5',
    [selectedClassObj]
  );

  const board = useMemo(
    () => (activeSchool.board === 'Punjab PTB' ? 'Punjab PTB' : 'Sindh STBB'),
    [activeSchool.board]
  );

  // Fetch Firestore syllabus when specific class changes
  useEffect(() => {
    if (!selectedClassObj || !canonicalClassName) return;
    if (fetchedClassKeysRef.current.has(canonicalClassName)) return;

    let cancelled = false;
    fetchedClassKeysRef.current.add(canonicalClassName);
    setIsLoadingSyllabus(true);

    fetchPublicSyllabusForClassFromFirestore(canonicalClassName)
      .then((items) => {
        if (cancelled) return;
        setFirestoreSyllabusByClass((prev) => ({
          ...prev,
          [canonicalClassName]: items,
        }));
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setIsLoadingSyllabus(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedClassObj, canonicalClassName]);

  const combinedClassSyllabus = useMemo(() => {
    const fsItems = firestoreSyllabusByClass[canonicalClassName] || [];
    const seen = new Set<string>();
    const combined: SyllabusPreset[] = [];
    for (const item of [...fsItems, ...tsvSyllabus]) {
      if (!item) continue;
      const key = `${item.board}|${item.className}|${item.subject}|${item.chapter}|${item.topic}`.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      combined.push(item);
    }
    return combined;
  }, [firestoreSyllabusByClass, canonicalClassName, tsvSyllabus]);

  const classSyllabusSummary = useMemo(
    () =>
      extractSyllabusStructureForClass(
        combinedClassSyllabus,
        selectedClassObj?.grade || canonicalClassName,
        board,
        subject === 'All Subjects' ? undefined : subject
      ),
    [combinedClassSyllabus, selectedClassObj?.grade, canonicalClassName, board, subject]
  );

  const subjectChoices = useMemo(() => {
    const merged = Array.from(
      new Set(['All Subjects', ...classSyllabusSummary.subjects, ...SUBJECT_OPTIONS])
    );
    return merged;
  }, [classSyllabusSummary.subjects]);

  const durationSpec = useMemo(
    () => getHomeworkRequirementsForDuration(duration),
    [duration]
  );

  const handleClassSelectionChange = (nextClassId: string) => {
    setSelectedClassId(nextClassId);
    if (nextClassId === 'all') {
      setSubject('All Subjects');
    } else if (subject === 'All Subjects') {
      setSubject(classSyllabusSummary.subjects[0] || 'Mathematics');
    }
  };

  const handleAutoFillTopicsFromSyllabus = () => {
    const matchedTopics = classSyllabusSummary.topics
      .slice(0, 4)
      .map((t) => `${t.chapter}: ${t.topic}`);
    if (matchedTopics.length > 0) {
      setTopics(matchedTopics.join('; '));
      setFeedback({
        type: 'success',
        text: `Loaded ${matchedTopics.length} syllabus topic(s) for ${
          selectedClassObj ? `${selectedClassObj.grade} - ${selectedClassObj.section}` : 'selected class'
        }.`,
      });
    } else {
      const chapters = classSyllabusSummary.chapters.slice(0, 3);
      if (chapters.length > 0) {
        setTopics(chapters.join('; '));
      } else {
        setTopics(
          `${subject === 'All Subjects' ? 'Core Subjects' : subject} — Key Chapters & Practice Exercises`
        );
      }
    }
  };

  const handleGenerateHomework = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    if (selectableClasses.length === 0) {
      setFeedback({
        type: 'error',
        text: isAdmin
          ? 'Please create at least one Class / Section before generating homework.'
          : 'No classes are assigned to your account. Contact your School Administrator.',
      });
      return;
    }

    const isAllClassesTarget = isAdmin && selectedClassId === 'all';
    const targetClasses = isAllClassesTarget
      ? selectableClasses
      : selectableClasses.filter((c) => c.id === selectedClassId);

    if (targetClasses.length === 0) {
      setFeedback({
        type: 'error',
        text: 'Unauthorized or invalid class selection. You can only generate homework for your authorized classes.',
      });
      return;
    }

    const effectiveSubject =
      subject.trim() || (isAllClassesTarget ? 'All Subjects' : 'General Practice');
    const autoSyllabusTopics = classSyllabusSummary.topics
      .slice(0, 3)
      .map((t) => t.topic)
      .join(', ');
    const effectiveTopics =
      topics.trim() ||
      autoSyllabusTopics ||
      `${effectiveSubject} textbook revision & practice`;

    const classLabelForPrompt = isAllClassesTarget
      ? `All School Classes (${targetClasses.map((c) => c.grade).join(', ')})`
      : `${targetClasses[0].grade} (${targetClasses[0].section || 'General'})`;

    setIsGenerating(true);
    try {
      let generated: GeneratedHomeworkContent | null = null;
      let resolvedSource: 'gemini-ai' | 'offline-template' = 'offline-template';

      const requestPayload = {
        board,
        className: classLabelForPrompt,
        subject: effectiveSubject,
        duration,
        topics: effectiveTopics,
        difficulty,
      };

      if (typeof navigator === 'undefined' || navigator.onLine !== false) {
        try {
          const idToken = auth.currentUser ? await auth.currentUser.getIdToken() : '';
          const response = await fetch('/api/ai?type=homework', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Accept: 'application/json',
              ...(idToken ? { Authorization: `Bearer ${idToken}` } : {}),
            },
            body: JSON.stringify({
              type: 'homework',
              ...requestPayload,
            }),
          });

          const rawText = await response.text();
          if (
            rawText &&
            !rawText.trimStart().toLowerCase().startsWith('<!doctype') &&
            !rawText.trimStart().toLowerCase().startsWith('<html')
          ) {
            const parsed = JSON.parse(rawText) as { homework?: GeneratedHomeworkContent };
            if (response.ok && parsed?.homework?.content) {
              generated = parsed.homework;
              resolvedSource = 'gemini-ai';
            }
          }
        } catch {
          // Gracefully fall through to structured curriculum fallback
        }
      }

      if (!generated) {
        generated = buildFallbackHomeworkContent(requestPayload);
        resolvedSource = 'offline-template';
      }

      const nowIso = new Date().toISOString();
      const todayIso = nowIso.split('T')[0];
      const dueDateIso = computeDueDateForHomeworkDuration(duration);
      const actorUid = currentUserProfile?.uid || activeTeacher?.id || 'school_staff';
      const actorName =
        currentUserProfile?.fullName ||
        activeTeacher?.name ||
        (isAdmin ? 'School Admin' : 'Class Teacher');

      let savedCount = 0;
      for (let i = 0; i < targetClasses.length; i += 1) {
        const cls = targetClasses[i];
        const hwId = `hw_${Date.now().toString(36)}_${i}_${Math.random()
          .toString(36)
          .slice(2, 6)}`;
        const ok = await saveHomework({
          id: hwId,
          classId: cls.id,
          grade: cls.grade,
          section: cls.section,
          subject: effectiveSubject,
          title: generated.title,
          description: generated.content,
          content: generated.content,
          duration,
          topics: effectiveTopics,
          difficulty,
          generatedAt: nowIso,
          generatedBy: actorName,
          isAiGenerated: true,
          assignedDate: todayIso,
          dueDate: dueDateIso,
          teacherId: actorUid,
          teacherName: actorName,
          status: 'active',
        });
        if (ok) {
          savedCount += 1;
        }
      }

      const targetSummary = isAllClassesTarget
        ? `All Classes (${targetClasses.length} section${targetClasses.length === 1 ? '' : 's'})`
        : `${targetClasses[0].grade} - ${targetClasses[0].section}`;

      setLatestGenerated({
        homework: generated,
        source: resolvedSource,
        targetSummary,
        savedCount,
        meta: {
          subject: effectiveSubject,
          grade: targetSummary,
          duration,
          difficulty,
          topics: effectiveTopics,
          assignedDate: todayIso,
          dueDate: dueDateIso,
          generatedBy: actorName,
        },
      });

      if (savedCount > 0) {
        setFeedback({
          type: 'success',
          text: `Generated (${
            resolvedSource === 'gemini-ai' ? 'Gemini AI' : 'Structured Syllabus Fallback'
          }) and saved to Firestore for ${targetSummary} (${savedCount} assignment${
            savedCount === 1 ? '' : 's'
          }). Parents & Students can view read-only copies now.`,
        });
      } else {
        setFeedback({
          type: 'error',
          text: 'Homework was generated, but cloud/local save could not complete for the target classes.',
        });
      }
    } finally {
      setIsGenerating(false);
    }
  };

  const recentClassScopedHomework = useMemo(() => {
    const allowedSet = new Set(selectableClasses.map((c) => c.id));
    return [...homeworkItems]
      .filter((hw) => isAdmin || allowedSet.has(hw.classId))
      .sort((a, b) => {
        const aTime = String(a.generatedAt || a.createdAt || a.assignedDate || '');
        const bTime = String(b.generatedAt || b.createdAt || b.assignedDate || '');
        return bTime.localeCompare(aTime);
      })
      .slice(0, 8);
  }, [homeworkItems, selectableClasses, isAdmin]);

  return (
    <section className="bg-[#FFFDF9] dark:bg-[#211415] border border-[#E7E0D4] dark:border-[rgba(255,253,249,0.14)] rounded-2xl p-5 sm:p-6 shadow-sm space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#E7E0D4] dark:border-[rgba(255,253,249,0.14)]">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-[#7F1D1D] to-[#C2410C] text-[#FFFDF9] flex items-center justify-center shrink-0 shadow-xs">
            <Wand2 className="w-5 h-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base sm:text-lg font-extrabold text-[#1C1917] dark:text-[#FAF8F5]">
                {titleOverride || 'AI Homework Generator'}
              </h2>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-[#FEF2F2] dark:bg-[#3F1014] text-[#7F1D1D] dark:text-[#FED7AA] border border-[#FECACA] dark:border-[#C2410C]/40">
                {isAdmin ? 'Admin · Any Class' : 'Teacher · Assigned Classes'}
              </span>
            </div>
            <p className="text-xs text-[#57534E] dark:text-[#D6CCC2] mt-0.5">
              Generate daily, weekly, monthly, or vacation homework synced directly to class diaries &amp; Parent/Student portals.
            </p>
          </div>
        </div>

        {onNavigateToHomeworkDiary && (
          <button
            type="button"
            onClick={onNavigateToHomeworkDiary}
            className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#FAF8F5] dark:bg-[#2C1215] border border-[#E7E0D4] dark:border-[rgba(255,253,249,0.14)] text-xs font-bold text-[#7F1D1D] dark:text-[#FED7AA] hover:bg-[#F3EFEA] dark:hover:bg-[#3F1014] transition cursor-pointer shrink-0"
          >
            Open Full Homework Diary
          </button>
        )}
      </div>

      {/* Generator Form */}
      <form onSubmit={handleGenerateHomework} className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3.5 text-xs">
          {/* Class Selection */}
          <div>
            <label className="block text-[11px] font-bold text-[#44403C] dark:text-[#E7E0D4] mb-1">
              Class Selection *
            </label>
            <select
              value={selectedClassId}
              onChange={(e) => handleClassSelectionChange(e.target.value)}
              disabled={isGenerating || selectableClasses.length === 0}
              className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-[#FAF8F5] dark:bg-[#2C1215] border border-[#E7E0D4] dark:border-[rgba(255,253,249,0.14)] text-xs font-semibold text-[#1C1917] dark:text-[#FAF8F5] cursor-pointer"
            >
              {isAdmin && selectableClasses.length > 0 && (
                <option value="all">
                  All Classes ({selectableClasses.length} Classes at Once)
                </option>
              )}
              {selectableClasses.map((cls) => (
                <option key={cls.id} value={cls.id}>
                  {cls.grade} - {cls.section}
                </option>
              ))}
              {selectableClasses.length === 0 && (
                <option value="">No classes available</option>
              )}
            </select>
          </div>

          {/* Subject Selection */}
          <div>
            <label className="block text-[11px] font-bold text-[#44403C] dark:text-[#E7E0D4] mb-1">
              Subject *
            </label>
            <select
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              disabled={isGenerating}
              className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-[#FAF8F5] dark:bg-[#2C1215] border border-[#E7E0D4] dark:border-[rgba(255,253,249,0.14)] text-xs font-semibold text-[#1C1917] dark:text-[#FAF8F5] cursor-pointer"
            >
              {subjectChoices.map((subj) => (
                <option key={subj} value={subj}>
                  {subj}
                </option>
              ))}
            </select>
          </div>

          {/* Duration Dropdown */}
          <div>
            <label className="block text-[11px] font-bold text-[#44403C] dark:text-[#E7E0D4] mb-1">
              Duration *
            </label>
            <select
              value={duration}
              onChange={(e) => setDuration(e.target.value as HomeworkDuration)}
              disabled={isGenerating}
              className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-[#FAF8F5] dark:bg-[#2C1215] border border-[#E7E0D4] dark:border-[rgba(255,253,249,0.14)] text-xs font-semibold text-[#1C1917] dark:text-[#FAF8F5] cursor-pointer"
            >
              {HOMEWORK_DURATIONS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>

          {/* Difficulty Level */}
          <div>
            <label className="block text-[11px] font-bold text-[#44403C] dark:text-[#E7E0D4] mb-1">
              Difficulty Level *
            </label>
            <div className="grid grid-cols-3 gap-1.5" role="radiogroup" aria-label="Difficulty Level">
              {HOMEWORK_DIFFICULTIES.map((level) => (
                <button
                  key={level}
                  type="button"
                  disabled={isGenerating}
                  onClick={() => setDifficulty(level)}
                  className={`min-h-[42px] rounded-xl text-xs font-bold border transition cursor-pointer ${
                    difficulty === level
                      ? 'bg-[#7F1D1D] text-white border-[#7F1D1D] shadow-xs'
                      : 'bg-[#FAF8F5] dark:bg-[#2C1215] text-[#44403C] dark:text-[#E7E0D4] border-[#E7E0D4] dark:border-[rgba(255,253,249,0.14)] hover:border-[#C2410C]'
                  }`}
                >
                  {level}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Topics / Chapters + Syllabus Auto-Fetch */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="text-[11px] font-bold text-[#44403C] dark:text-[#E7E0D4]">
              Topics / Chapters (Optional — leave blank or auto-fetch from syllabus)
            </label>
            <button
              type="button"
              onClick={handleAutoFillTopicsFromSyllabus}
              disabled={isGenerating || isLoadingSyllabus}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#FEF2F2] dark:bg-[#3F1014] text-[#7F1D1D] dark:text-[#FED7AA] border border-[#FECACA] dark:border-[#C2410C]/40 text-[11px] font-bold hover:opacity-90 cursor-pointer disabled:opacity-60"
            >
              {isLoadingSyllabus ? (
                <Loader2 className="w-3 h-3 animate-spin" />
              ) : (
                <Sparkles className="w-3 h-3" />
              )}
              <span>Auto-Fetch from Syllabus</span>
            </button>
          </div>
          <input
            type="text"
            value={topics}
            onChange={(e) => setTopics(e.target.value)}
            disabled={isGenerating}
            dir={getHomeworkDirectionProps(topics).dir}
            placeholder="e.g., Chapter 3: Fractions & Percentages, Photosynthesis, Tense Practice..."
            className={`w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-[#FAF8F5] dark:bg-[#2C1215] border border-[#E7E0D4] dark:border-[rgba(255,253,249,0.14)] text-xs text-[#1C1917] dark:text-[#FAF8F5] focus:outline-hidden focus:ring-2 focus:ring-[#7F1D1D] ${
              topics.trim() ? getHomeworkDirectionProps(topics).directionClass : ''
            }`}
          />
        </div>

        {/* Prompt Specification Preview + Generate Action */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#57534E] dark:text-[#D6CCC2]">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#FAF8F5] dark:bg-[#2C1215] border border-[#E7E0D4] dark:border-[rgba(255,253,249,0.14)] font-semibold">
              <Layers className="w-3.5 h-3.5 text-[#C2410C]" />
              <span>
                {duration}: {durationSpec.questionCountLabel}
                {durationSpec.projectCountLabel !== '0 projects'
                  ? ` + ${durationSpec.projectCountLabel}`
                  : ''}
                {durationSpec.includeReadingList ? ' + reading list' : ''}
              </span>
            </span>
          </div>

          <button
            type="submit"
            disabled={isGenerating || selectableClasses.length === 0}
            className="min-h-[44px] px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#7F1D1D] to-[#C2410C] hover:opacity-95 text-white text-xs font-extrabold shadow-sm inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 shrink-0"
          >
            {isGenerating ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Generating Homework with AI...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                <span>Generate Homework with AI</span>
              </>
            )}
          </button>
        </div>
      </form>

      {/* Feedback Banner */}
      {feedback && (
        <div
          role={feedback.type === 'error' ? 'alert' : 'status'}
          className={`p-3.5 rounded-xl text-xs font-semibold flex items-start gap-2.5 border ${
            feedback.type === 'success'
              ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
              : 'bg-rose-50 dark:bg-rose-950/50 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600 dark:text-emerald-400" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600 dark:text-rose-400" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Latest Generated Preview Card */}
      {latestGenerated && (() => {
        const latestContentDir = getHomeworkDirectionProps(
          latestGenerated.homework.content
        );
        const latestTitleDir = getHomeworkDirectionProps(
          latestGenerated.homework.title || latestGenerated.homework.content
        );

        const openLatestPrintModal = () => {
          setPrintModalHomework({
            title: latestGenerated.homework.title,
            subject: latestGenerated.meta.subject,
            grade: latestGenerated.meta.grade,
            duration: latestGenerated.meta.duration,
            difficulty: latestGenerated.meta.difficulty,
            topics: latestGenerated.meta.topics,
            content: latestGenerated.homework.content,
            assignedDate: latestGenerated.meta.assignedDate,
            dueDate: latestGenerated.meta.dueDate,
            generatedBy: latestGenerated.meta.generatedBy,
          });
        };

        const handleDownloadLatestPdf = async () => {
          if (!latestPreviewSheetRef.current) return;
          setIsExportingLatestPdf(true);
          try {
            const safeSubject = (latestGenerated.meta.subject || 'homework')
              .replace(/[^a-zA-Z0-9\u0600-\u06FF_-]+/g, '-')
              .replace(/^-+|-+$/g, '');
            await exportA4ElementAsPdf(
              latestPreviewSheetRef.current,
              `AI-Homework-${safeSubject || 'Sheet'}-${latestGenerated.meta.dueDate}.pdf`
            );
          } catch {
            await triggerPrintDocument();
          } finally {
            setIsExportingLatestPdf(false);
          }
        };

        return (
          <div
            ref={latestPreviewSheetRef}
            className="printable-a4-sheet rounded-2xl bg-[#FAF8F5] dark:bg-[#160D0E] border border-[#E7E0D4] dark:border-[rgba(255,253,249,0.14)] p-4 sm:p-5 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0 flex-1">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#C2410C] dark:text-[#FED7AA]">
                  Latest AI Homework ({latestGenerated.targetSummary})
                </div>
                <h3
                  dir={latestTitleDir.dir}
                  className={`${latestTitleDir.directionClass} text-sm font-extrabold text-[#1C1917] dark:text-[#FAF8F5]`}
                >
                  {latestGenerated.homework.title}
                </h3>
              </div>
              <div className="no-print print:hidden flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleDownloadLatestPdf}
                  disabled={isExportingLatestPdf}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#C2410C] hover:bg-[#9A3412] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                >
                  {isExportingLatestPdf ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Download className="w-3.5 h-3.5" />
                  )}
                  <span>{isExportingLatestPdf ? 'Saving PDF...' : 'Download PDF'}</span>
                </button>
                <button
                  type="button"
                  onClick={openLatestPrintModal}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-[#2C1215] border border-[#E7E0D4] dark:border-[rgba(255,253,249,0.14)] text-xs font-bold text-[#1C1917] dark:text-[#FAF8F5] cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print</span>
                </button>
              </div>
            </div>
            <pre
              dir={latestContentDir.dir}
              className={`homework-printable-content ${latestContentDir.directionClass} text-xs font-sans text-[#44403C] dark:text-[#E7E0D4] whitespace-pre-wrap leading-relaxed bg-white dark:bg-[#211415] p-3.5 rounded-xl border border-[#E7E0D4] dark:border-[rgba(255,253,249,0.14)] max-h-72 overflow-y-auto`}
            >
              {latestGenerated.homework.content}
            </pre>
          </div>
        );
      })()}

      {/* Recent Generated / Class Homework Feed */}
      {!hideHistory && (
        <div className="space-y-3 pt-2 border-t border-[#E7E0D4] dark:border-[rgba(255,253,249,0.14)]">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#44403C] dark:text-[#E7E0D4] flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-[#7F1D1D] dark:text-[#FED7AA]" />
              <span>
                {isAdmin
                  ? `Recent School Homework (${recentClassScopedHomework.length})`
                  : `Assigned Class Homework (${recentClassScopedHomework.length})`}
              </span>
            </h3>
          </div>

          {recentClassScopedHomework.length === 0 ? (
            <div className="p-6 rounded-xl border border-dashed border-[#E7E0D4] dark:border-[rgba(255,253,249,0.14)] text-center text-xs text-[#78716C] dark:text-[#D6CCC2]">
              No homework posted for your selected classes yet. Use &ldquo;Generate Homework with AI&rdquo; above.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {recentClassScopedHomework.map((hw: HomeworkItem) => {
                const canDelete =
                  isAdmin ||
                  hw.teacherId === currentUserProfile?.uid ||
                  hw.teacherId === activeTeacher?.id;
                const bodyText = hw.content || hw.description;
                const contentDir = getHomeworkDirectionProps(bodyText);
                const titleDir = getHomeworkDirectionProps(hw.title || bodyText);
                const topicsDir = getHomeworkDirectionProps(hw.topics);
                return (
                  <div
                    key={hw.id}
                    className="rounded-xl bg-[#FAF8F5] dark:bg-[#2C1215]/70 border border-[#E7E0D4] dark:border-[rgba(255,253,249,0.14)] p-4 flex flex-col justify-between gap-2.5"
                  >
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="px-2 py-0.5 rounded bg-[#FEF2F2] dark:bg-[#3F1014] text-[#7F1D1D] dark:text-[#FCA5A5] text-[10px] font-bold">
                            {hw.subject}
                          </span>
                          <span className="px-2 py-0.5 rounded bg-white dark:bg-[#211415] border border-[#E7E0D4] dark:border-[rgba(255,253,249,0.14)] text-[10px] font-semibold text-[#44403C] dark:text-[#E7E0D4]">
                            {hw.grade} - {hw.section || 'General'}
                          </span>
                          {hw.duration && (
                            <span className="px-2 py-0.5 rounded bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 text-[10px] font-bold">
                              {hw.duration}
                            </span>
                          )}
                          {hw.difficulty && (
                            <span className="px-2 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold">
                              {hw.difficulty}
                            </span>
                          )}
                        </div>
                        <span className="inline-flex items-center gap-1 text-[10px] font-mono font-semibold text-[#57534E] dark:text-[#D6CCC2]">
                          <Clock className="w-3 h-3" />
                          Due: {hw.dueDate}
                        </span>
                      </div>

                      {hw.title && (
                        <div
                          dir={titleDir.dir}
                          className={`${titleDir.directionClass} text-xs font-bold text-[#1C1917] dark:text-[#FAF8F5]`}
                        >
                          {hw.title}
                        </div>
                      )}
                      {hw.topics && (
                        <div className="text-[11px] text-[#78716C] dark:text-[#D6CCC2]">
                          <strong>Topics:</strong>{' '}
                          <span dir={topicsDir.dir} className={topicsDir.directionClass}>
                            {hw.topics}
                          </span>
                        </div>
                      )}
                      <p
                        dir={contentDir.dir}
                        className={`${contentDir.directionClass} text-[11px] text-[#44403C] dark:text-[#E7E0D4] whitespace-pre-line line-clamp-5 leading-relaxed`}
                      >
                        {bodyText}
                      </p>
                    </div>

                    <div className="pt-2 border-t border-[#E7E0D4] dark:border-[rgba(255,253,249,0.14)] flex items-center justify-between gap-2 text-[10px] text-[#78716C] dark:text-[#D6CCC2]">
                      <div className="flex items-center gap-2.5 flex-wrap">
                        <span className="inline-flex items-center gap-1">
                          <UserCheck className="w-3 h-3 text-[#7F1D1D] dark:text-[#FED7AA]" />
                          {hw.generatedBy || hw.teacherName}
                        </span>
                        <span className="inline-flex items-center gap-1 font-mono">
                          <Calendar className="w-3 h-3" />
                          {hw.assignedDate}
                        </span>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => setPrintModalHomework(hw)}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white dark:bg-[#211415] border border-[#E7E0D4] dark:border-[rgba(255,253,249,0.14)] text-[#1C1917] dark:text-[#FAF8F5] hover:border-[#C2410C] font-semibold cursor-pointer transition"
                          title="Print or download PDF"
                        >
                          <Printer className="w-3 h-3" />
                          <span>PDF / Print</span>
                        </button>
                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => void deleteHomework(hw.id)}
                            className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/50 cursor-pointer transition"
                            title="Delete homework"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      <HomeworkPrintModal
        homework={printModalHomework}
        schoolName={activeSchool?.name}
        onClose={() => setPrintModalHomework(null)}
      />
    </section>
  );
};
