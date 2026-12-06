export type HomeworkDuration =
  | '1 Day'
  | '2 Days'
  | '1 Week'
  | '1 Month'
  | 'Summer Vacation'
  | 'Winter Vacation';

export type HomeworkDifficulty = 'Easy' | 'Medium' | 'Hard';

export const HOMEWORK_DURATIONS: readonly HomeworkDuration[] = [
  '1 Day',
  '2 Days',
  '1 Week',
  '1 Month',
  'Summer Vacation',
  'Winter Vacation',
];

export const HOMEWORK_DIFFICULTIES: readonly HomeworkDifficulty[] = ['Easy', 'Medium', 'Hard'];

export interface HomeworkAiRequestPayload {
  board?: string;
  className: string;
  subject: string;
  duration: HomeworkDuration;
  topics?: string;
  difficulty: HomeworkDifficulty;
}

export interface GeneratedHomeworkContent {
  title: string;
  summary: string;
  questions: string[];
  projects: string[];
  readingList: string[];
  instructions: string;
  content: string;
}

export interface DurationPromptSpec {
  questionCountLabel: string;
  projectCountLabel: string;
  includeReadingList: boolean;
  promptDirective: string;
  dueDays: number;
}

const DURATION_SPECS: Record<HomeworkDuration, DurationPromptSpec> = {
  '1 Day': {
    questionCountLabel: '5-10 short questions',
    projectCountLabel: '0 projects',
    includeReadingList: false,
    promptDirective:
      'Generate between 5 and 10 focused short-answer/practice questions (5-10 short questions) suitable for a single evening review. Do NOT include projects or reading lists.',
    dueDays: 1,
  },
  '2 Days': {
    questionCountLabel: '8-12 short & practice questions',
    projectCountLabel: '0 projects',
    includeReadingList: false,
    promptDirective:
      'Generate between 8 and 12 short and structured practice questions suitable for a two-day assignment.',
    dueDays: 2,
  },
  '1 Week': {
    questionCountLabel: '10-15 questions',
    projectCountLabel: '1 practical project',
    includeReadingList: false,
    promptDirective:
      'Generate between 10 and 15 progressive homework questions PLUS exactly 1 structured hands-on weekly project.',
    dueDays: 7,
  },
  '1 Month': {
    questionCountLabel: '20+ questions',
    projectCountLabel: '2 comprehensive projects',
    includeReadingList: false,
    promptDirective:
      'Generate at least 20 comprehensive questions (20 or more items across concept checks, numericals/exercises, and analytical prompts) PLUS 2 substantial monthly projects.',
    dueDays: 30,
  },
  'Summer Vacation': {
    questionCountLabel: '30+ questions',
    projectCountLabel: '3 creative projects',
    includeReadingList: true,
    promptDirective:
      'Generate at least 30 progressive revision questions (30 or more items), PLUS 3 creative hands-on holiday projects, PLUS a curated student reading list (at least 5 age-appropriate books/articles/chapters).',
    dueDays: 45,
  },
  'Winter Vacation': {
    questionCountLabel: '30+ questions',
    projectCountLabel: '3 creative projects',
    includeReadingList: true,
    promptDirective:
      'Generate at least 30 progressive revision questions (30 or more items), PLUS 3 creative hands-on winter holiday projects, PLUS a curated student reading list (at least 5 age-appropriate books/articles/chapters).',
    dueDays: 45,
  },
};

export function normalizeHomeworkDuration(raw: unknown): HomeworkDuration {
  const cleaned = typeof raw === 'string' ? raw.trim().toLowerCase() : '';
  const match = HOMEWORK_DURATIONS.find((d) => d.toLowerCase() === cleaned);
  return match || '1 Day';
}

export function normalizeHomeworkDifficulty(raw: unknown): HomeworkDifficulty {
  const cleaned = typeof raw === 'string' ? raw.trim().toLowerCase() : '';
  if (cleaned === 'easy') return 'Easy';
  if (cleaned === 'hard') return 'Hard';
  return 'Medium';
}

export function getHomeworkRequirementsForDuration(duration: unknown): DurationPromptSpec {
  const normalized = normalizeHomeworkDuration(duration);
  return DURATION_SPECS[normalized];
}

export function computeDueDateForHomeworkDuration(
  duration: unknown,
  fromDate: Date = new Date()
): string {
  const spec = getHomeworkRequirementsForDuration(duration);
  const dt = new Date(fromDate.getTime());
  dt.setDate(dt.getDate() + spec.dueDays);
  return dt.toISOString().split('T')[0];
}

export function validateHomeworkAiRequest(
  rawBody: Record<string, unknown> | null | undefined
): { valid: boolean; error?: string; sanitized?: HomeworkAiRequestPayload } {
  const body = rawBody && typeof rawBody === 'object' ? rawBody : {};
  const className = String(body.className || body.grade || 'All Classes')
    .replace(/[\r\n\u0000-\u001F\u007F]/g, ' ')
    .trim()
    .slice(0, 60);
  const subject = String(body.subject || 'All Subjects')
    .replace(/[\r\n\u0000-\u001F\u007F]/g, ' ')
    .trim()
    .slice(0, 80);
  const topics = String(body.topics || '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, ' ')
    .trim()
    .slice(0, 500);
  const board = String(body.board || 'Sindh Textbook Board (STBB)')
    .replace(/[\r\n\u0000-\u001F\u007F]/g, ' ')
    .trim()
    .slice(0, 80);

  if (!className) {
    return { valid: false, error: 'Class selection is required.' };
  }
  if (!subject) {
    return { valid: false, error: 'Subject is required.' };
  }

  return {
    valid: true,
    sanitized: {
      board: board || 'Sindh Textbook Board (STBB)',
      className,
      subject,
      duration: normalizeHomeworkDuration(body.duration),
      topics,
      difficulty: normalizeHomeworkDifficulty(body.difficulty),
    },
  };
}

export function buildHomeworkGenerationPrompt(payload: HomeworkAiRequestPayload): string {
  const spec = getHomeworkRequirementsForDuration(payload.duration);
  const effectiveTopics =
    payload.topics?.trim() || 'Core textbook syllabus chapters & conceptual practice';

  return `You are a Senior Curriculum Specialist for Pakistani Schools (${payload.board || 'Sindh STBB / Punjab PTB'}).
Generate structured, age-appropriate homework strictly following these specifications:
- Target Class: ${payload.className}
- Subject: ${payload.subject}
- Duration: ${payload.duration}
- Difficulty Level: ${payload.difficulty}
- Topics / Chapters Focus: ${effectiveTopics}

DURATION STRUCTURE REQUIREMENTS (MANDATORY):
- ${spec.promptDirective}
- Difficulty guidance: ${
    payload.difficulty === 'Easy'
      ? 'foundational recall, textbook definitions, and guided fill-in/short exercises'
      : payload.difficulty === 'Hard'
      ? 'analytical reasoning, multi-step numericals/problem-solving, and creative application'
      : 'balanced classroom comprehension, problem-solving, and neat notebook practice'
  }.
- Language rule: If the subject name explicitly specifies Urdu, Sindhi, or Islamiyat, write student tasks in clean Urdu or Sindhi script as appropriate; otherwise write in clear English suited for Pakistani students.
- If Subject is "All Subjects", group questions neatly across core school subjects (English, Mathematics, Science/General Knowledge, Urdu, Social Studies/Islamiyat).

OUTPUT FORMAT:
Return ONLY a valid JSON object (no markdown fences) with these keys:
{
  "title": "Concise assignment headline",
  "summary": "1-2 sentence overview for diary preview",
  "questions": ["1. Question text...", "2. Question text..."],
  "projects": ["Project 1: ..."],
  "readingList": ["Book/Topic 1: ..."],
  "instructions": "Short neat submission & parent signature note"
}`;
}

export function formatGeneratedHomeworkText(data: {
  title: string;
  summary: string;
  questions: string[];
  projects: string[];
  readingList: string[];
  instructions: string;
}): string {
  const sections: string[] = [];
  if (data.summary) {
    sections.push(data.summary);
  }
  if (data.questions.length > 0) {
    const qLines = data.questions.map((q, idx) =>
      /^\s*\d+[\.\)]/.test(q) ? q.trim() : `${idx + 1}. ${q.trim()}`
    );
    sections.push(`Questions & Practice Tasks:\n${qLines.join('\n')}`);
  }
  if (data.projects.length > 0) {
    const pLines = data.projects.map((p, idx) =>
      /^\s*project\s*\d+/i.test(p) ? `- ${p.trim()}` : `- Project ${idx + 1}: ${p.trim()}`
    );
    sections.push(`Projects & Practical Activities:\n${pLines.join('\n')}`);
  }
  if (data.readingList.length > 0) {
    const rLines = data.readingList.map((r) => `- ${r.trim()}`);
    sections.push(`Recommended Reading List:\n${rLines.join('\n')}`);
  }
  if (data.instructions) {
    sections.push(`Instructions: ${data.instructions}`);
  }
  return sections.join('\n\n').trim();
}

export function buildFallbackHomeworkContent(
  payload: HomeworkAiRequestPayload
): GeneratedHomeworkContent {
  const duration = normalizeHomeworkDuration(payload.duration);
  const difficulty = normalizeHomeworkDifficulty(payload.difficulty);
  const topicText = payload.topics?.trim() || `${payload.subject} core textbook units`;
  const subjLabel = payload.subject || 'All Subjects';

  const targetQCount =
    duration === '1 Day'
      ? 6
      : duration === '2 Days'
      ? 10
      : duration === '1 Week'
      ? 12
      : duration === '1 Month'
      ? 22
      : 30;

  const projectCount =
    duration === '1 Week'
      ? 1
      : duration === '1 Month'
      ? 2
      : duration === 'Summer Vacation' || duration === 'Winter Vacation'
      ? 3
      : 0;

  const includeReadingList = duration === 'Summer Vacation' || duration === 'Winter Vacation';

  const questionTemplates = [
    `Define the key terms introduced in ${topicText} (${subjLabel}) in your own words.`,
    `Write three real-life examples from daily Pakistani community life related to ${topicText}.`,
    `Explain the main concept from ${topicText} with a neat labeled diagram or structured table.`,
    `Solve and verify textbook review exercises focused on ${topicText} (${difficulty} level).`,
    `Compare two core ideas covered in ${topicText} and list three differences.`,
    `Summarize the chapter rules/formulas for ${topicText} in 5 clear bullet points.`,
  ];

  const questions: string[] = [];
  for (let i = 0; i < targetQCount; i += 1) {
    const base = questionTemplates[i % questionTemplates.length];
    questions.push(`${i + 1}. [Part ${Math.floor(i / 6) + 1}] ${base}`);
  }

  const projects: string[] = [];
  for (let p = 1; p <= projectCount; p += 1) {
    projects.push(
      `Project ${p}: Prepare a neat A4 chart/mini-workbook illustrating practical applications of ${topicText} (${subjLabel}) for ${payload.className}.`
    );
  }

  const readingList: string[] = includeReadingList
    ? [
        `Textbook Revision Chapters on ${topicText} (${payload.board || 'STBB / PTB'})`,
        'Illustrated Science & Everyday Discovery Reader (Grade-appropriate)',
        'Pakistani Heritage & Biographies Workbook (Urdu / English reading log)',
        'Weekly Newspaper / Children Magazine Reading Summary (4 short reflections)',
        'Vocabulary & Concept Glossary Notebook (25 new words with sentences)',
      ]
    : [];

  const title = `${subjLabel} · ${duration} Homework (${difficulty})`;
  const summary = `${duration} ${difficulty}-level assignment for ${payload.className} covering ${topicText}.`;
  const instructions =
    'Write neatly in your homework register with date and index entry. Parents are requested to review progress before submission.';

  const content = formatGeneratedHomeworkText({
    title,
    summary,
    questions,
    projects,
    readingList,
    instructions,
  });

  return {
    title,
    summary,
    questions,
    projects,
    readingList,
    instructions,
    content,
  };
}

export type HomeworkTextDirection = 'rtl' | 'ltr';

/**
 * Matches Arabic, Urdu, and Sindhi Unicode ranges (\u0600-\u06FF base + Supplement/Presentation forms).
 */
export const RTL_SCRIPT_REGEX =
  /[\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF]/;

/**
 * Returns true when text contains Sindhi, Urdu, or Arabic script characters.
 */
export function isRtlText(text?: string | null): boolean {
  if (typeof text !== 'string' || !text.trim()) return false;
  return RTL_SCRIPT_REGEX.test(text);
}

/**
 * Detects whether homework text should render RTL (Sindhi/Urdu) or LTR (English).
 */
export function detectHomeworkTextDirection(
  text?: string | null
): HomeworkTextDirection {
  return isRtlText(text) ? 'rtl' : 'ltr';
}

/**
 * Returns DOM `dir`, CSS direction class (`rtl-text` / `ltr-text`),
 * and boolean flag for UI cards, editors, and printable PDF/A4 homework sheets.
 */
export function getHomeworkDirectionProps(text?: string | null): {
  dir: HomeworkTextDirection;
  directionClass: 'rtl-text' | 'ltr-text';
  isRtl: boolean;
} {
  const dir = detectHomeworkTextDirection(text);
  return {
    dir,
    directionClass: dir === 'rtl' ? 'rtl-text' : 'ltr-text',
    isRtl: dir === 'rtl',
  };
}
