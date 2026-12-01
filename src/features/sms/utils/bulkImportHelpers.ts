import Papa from 'papaparse';
import * as XLSX from 'xlsx';
import Fuse from 'fuse.js';
import type {
  BulkImportEntityType,
  BulkImportFailedRow,
  BulkImportFieldKey,
  ClassSection,
  ColumnMappingMatch,
  ImportFieldDefinition,
  ParsedImportRowResult,
  SavedColumnMappingProfile,
  Student,
  TeacherInfo,
} from '../types';

export const STUDENT_IMPORT_FIELDS: ImportFieldDefinition[] = [
  {
    key: 'fullName',
    label: 'Full Name (Student Name)',
    required: true,
    example: 'Ayesha Khan',
    aliases: [
      'full name',
      'fullname',
      'student name',
      'student full name',
      'stuname',
      'stu name',
      'sname',
      'name',
      'pupil name',
      'learner name',
      'candidate name',
      'talib-e-ilm',
      'talib e ilm',
      'talib ilm',
      'talib',
      'naam',
      'name of student',
    ],
  },
  {
    key: 'fatherName',
    label: 'Father / Guardian Name',
    required: false,
    example: 'Tariq Mahmood',
    aliases: [
      'father name',
      "father's name",
      'fathers name',
      'father full name',
      'fname',
      'f name',
      'f.name',
      'guardian name',
      'parent name',
      'walid',
      'walid ka naam',
      'waldait',
      's/o',
      'd/o',
    ],
  },
  {
    key: 'grNumber',
    label: 'GR Number',
    required: true,
    example: 'GR-1042',
    aliases: [
      'gr number',
      'gr no',
      'gr #',
      'gr#',
      'grno',
      'g.r no',
      'g.r. no',
      'g r number',
      'general register',
      'general register no',
      'admission no',
      'admission number',
      'adm no',
      'adm #',
      'registration no',
      'reg no',
      'student id',
      'roll no',
      'roll number',
    ],
  },
  {
    key: 'className',
    label: 'Class / Grade',
    required: true,
    example: 'Class 9 - A',
    aliases: [
      'class',
      'class name',
      'classname',
      'grade',
      'grade name',
      'class/grade',
      'class & section',
      'class section',
      'std',
      'standard',
      'darja',
      'jamaat',
      'level',
    ],
  },
  {
    key: 'section',
    label: 'Section',
    required: false,
    example: 'A',
    aliases: ['section', 'sec', 'class sec', 'division', 'wing', 'group'],
  },
  {
    key: 'gender',
    label: 'Gender',
    required: false,
    example: 'Female',
    aliases: ['gender', 'sex', 'jins', 'm/f', 'boy/girl', 'male/female'],
  },
  {
    key: 'dob',
    label: 'Date of Birth',
    required: false,
    example: '2011-05-14',
    aliases: [
      'dob',
      'd.o.b',
      'date of birth',
      'birth date',
      'birthdate',
      'born on',
      'paidaish',
      'tarikh e paidaish',
    ],
  },
  {
    key: 'admissionDate',
    label: 'Admission Date',
    required: false,
    example: '2025-04-01',
    aliases: [
      'admission date',
      'date of admission',
      'doa',
      'd.o.a',
      'enrollment date',
      'enrolled on',
      'dakhla date',
      'tarikh dakhla',
    ],
  },
  {
    key: 'guardianPhone',
    label: 'Guardian Phone / Mobile',
    required: false,
    example: '0300-1234567',
    aliases: [
      'guardian phone',
      'phone',
      'phone number',
      'phone no',
      'mobile',
      'mobile no',
      'mobile number',
      'mobno',
      'contact',
      'contact no',
      'contact number',
      'cell',
      'whatsapp',
      'whatsapp no',
      'father phone',
      'parent phone',
      'guardian mobile',
      'rabta',
    ],
  },
  {
    key: 'bFormNumber',
    label: 'NADRA B-Form / CRC',
    required: false,
    example: '42101-1234567-1',
    aliases: [
      'b form',
      'b-form',
      'bform',
      'b form number',
      'b-form number',
      'bay form',
      'crc',
      'nadra b-form',
      'nadra',
      'form b',
    ],
  },
  {
    key: 'address',
    label: 'Home Address',
    required: false,
    example: 'Latifabad Unit 8, Hyderabad',
    aliases: ['address', 'home address', 'residential address', 'street', 'pata', 'location', 'city'],
  },
  {
    key: 'parentEmail',
    label: 'Parent Email (Portal)',
    required: false,
    example: 'parent@example.com',
    aliases: ['parent email', 'guardian email', 'father email', 'email', 'e-mail'],
  },
  {
    key: 'studentEmail',
    label: 'Student Email (Portal)',
    required: false,
    example: 'student@example.com',
    aliases: ['student email', 'portal email', 'learner email'],
  },
  {
    key: 'status',
    label: 'Enrollment Status',
    required: false,
    example: 'active',
    aliases: ['status', 'enrollment status', 'state'],
  },
];

export const TEACHER_IMPORT_FIELDS: ImportFieldDefinition[] = [
  {
    key: 'fullName',
    label: 'Full Name (Teacher Name)',
    required: true,
    example: 'Ustad Tariq Aziz',
    aliases: [
      'full name',
      'fullname',
      'teacher name',
      'faculty name',
      'staff name',
      'employee name',
      'tname',
      'name',
      'ustad',
      'naam',
      'name of teacher',
      'educator name',
    ],
  },
  {
    key: 'fatherName',
    label: 'Father Name',
    required: false,
    example: 'Abdul Aziz',
    aliases: ['father name', "father's name", 'fathers name', 'fname', 'f name', 'walid', 'walid ka naam'],
  },
  {
    key: 'designation',
    label: 'Designation / Cadre',
    required: false,
    example: 'HST (Science)',
    aliases: [
      'designation',
      'post',
      'cadre',
      'bps',
      'rank',
      'title',
      'position',
      'role',
      'uhda',
      'subject designation',
    ],
  },
  {
    key: 'email',
    label: 'Official Email',
    required: false,
    example: 'tariq.aziz@seld.gos.pk',
    aliases: ['email', 'e-mail', 'email address', 'official email', 'teacher email', 'mail'],
  },
  {
    key: 'phone',
    label: 'Phone / Mobile Number',
    required: false,
    example: '0300-7654321',
    aliases: ['phone', 'phone number', 'phone no', 'mobile', 'mobile no', 'contact', 'contact no', 'cell', 'whatsapp', 'rabta'],
  },
  {
    key: 'cnic',
    label: 'NADRA CNIC',
    required: false,
    example: '41304-1234567-1',
    aliases: ['cnic', 'nic', 'nadra cnic', 'national id', 'id card', 'shanakhti card', 'cnic no'],
  },
  {
    key: 'joiningDate',
    label: 'Joining Date',
    required: false,
    example: '2021-08-15',
    aliases: ['joining date', 'date of joining', 'doj', 'd.o.j', 'appointment date', 'service start', 'date joined'],
  },
  {
    key: 'assignedClasses',
    label: 'Assigned Classes',
    required: false,
    example: 'Class 9 - A, Class 10 - A',
    aliases: ['assigned classes', 'classes', 'class', 'class teacher', 'classes taught', 'grade', 'jamaat'],
  },
  {
    key: 'status',
    label: 'Duty Status',
    required: false,
    example: 'active',
    aliases: ['status', 'duty status', 'state'],
  },
];

export function getFieldCatalogForEntity(entityType: BulkImportEntityType): ImportFieldDefinition[] {
  return entityType === 'students' ? STUDENT_IMPORT_FIELDS : TEACHER_IMPORT_FIELDS;
}

export function cleanCellString(val: unknown): string {
  if (val === null || val === undefined) return '';
  return String(val)
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function normalizeHeaderKey(header: string): string {
  return cleanCellString(header)
    .toLowerCase()
    .replace(/[_./\\-]+/g, ' ')
    .replace(/[^a-z0-9\s#]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function detectSmartColumnMappings(
  headers: string[],
  entityType: BulkImportEntityType,
  savedMapping?: SavedColumnMappingProfile | Record<string, BulkImportFieldKey> | null
): ColumnMappingMatch[] {
  const catalog = getFieldCatalogForEntity(entityType);
  const validKeys = new Set<string>(catalog.map((f) => f.key));
  const savedMapRaw: Record<string, BulkImportFieldKey> =
    savedMapping &&
    typeof savedMapping === 'object' &&
    'columnMap' in savedMapping &&
    savedMapping.columnMap &&
    typeof savedMapping.columnMap === 'object'
      ? (savedMapping.columnMap as Record<string, BulkImportFieldKey>)
      : ((savedMapping || {}) as Record<string, BulkImportFieldKey>);

  // Build normalized lookup map from saved school mappings
  const normalizedSaved = new Map<string, BulkImportFieldKey>();
  Object.entries(savedMapRaw).forEach(([k, v]) => {
    if (v && (v === 'ignore' || validKeys.has(v))) {
      normalizedSaved.set(normalizeHeaderKey(k), v);
    }
  });

  // Build searchable alias entries for Fuse.js
  interface AliasEntry {
    fieldKey: Exclude<BulkImportFieldKey, 'ignore'>;
    alias: string;
    normalizedAlias: string;
  }
  const aliasEntries: AliasEntry[] = [];
  catalog.forEach((field) => {
    aliasEntries.push({
      fieldKey: field.key,
      alias: field.label,
      normalizedAlias: normalizeHeaderKey(field.key),
    });
    field.aliases.forEach((alias) => {
      aliasEntries.push({
        fieldKey: field.key,
        alias,
        normalizedAlias: normalizeHeaderKey(alias),
      });
    });
  });

  const fuse = new Fuse(aliasEntries, {
    keys: ['normalizedAlias', 'alias'],
    threshold: 0.38,
    includeScore: true,
    ignoreLocation: true,
  });

  const candidates: ColumnMappingMatch[] = headers.map((sourceHeader) => {
    const cleanedHeader = cleanCellString(sourceHeader);
    const norm = normalizeHeaderKey(cleanedHeader);

    // 1. Saved School Mapping
    const exactSaved = savedMapRaw[sourceHeader] || savedMapRaw[cleanedHeader] || normalizedSaved.get(norm);
    if (exactSaved && (exactSaved === 'ignore' || validKeys.has(exactSaved))) {
      return {
        sourceHeader,
        targetField: exactSaved,
        confidence: 1,
        matchSource: 'saved',
      };
    }

    if (!norm) {
      return { sourceHeader, targetField: 'ignore', confidence: 0, matchSource: 'unmatched' };
    }

    // 2. Exact Field Key match
    const exactKey = catalog.find((f) => normalizeHeaderKey(f.key) === norm);
    if (exactKey) {
      return {
        sourceHeader,
        targetField: exactKey.key,
        confidence: 1,
        matchSource: 'exact',
      };
    }

    // 3. Exact Synonym / Alias match
    const exactAlias = aliasEntries.find((entry) => entry.normalizedAlias === norm);
    if (exactAlias) {
      return {
        sourceHeader,
        targetField: exactAlias.fieldKey,
        confidence: 0.96,
        matchSource: 'synonym',
      };
    }

    // 4. Fuse.js Fuzzy match (skip ultra-short 1-2 char headers to avoid false positives)
    if (norm.length >= 3) {
      const compactNorm = norm.replace(/\s+/g, '');
      const compactAliasHit = aliasEntries.find(
        (entry) => entry.normalizedAlias.replace(/\s+/g, '') === compactNorm
      );
      if (compactAliasHit) {
        return {
          sourceHeader,
          targetField: compactAliasHit.fieldKey,
          confidence: 0.92,
          matchSource: 'synonym',
        };
      }

      const fuzzyHits = fuse.search(norm);
      if (fuzzyHits.length > 0 && typeof fuzzyHits[0].score === 'number' && fuzzyHits[0].score <= 0.38) {
        return {
          sourceHeader,
          targetField: fuzzyHits[0].item.fieldKey,
          confidence: Number(Math.max(0.55, 1 - fuzzyHits[0].score).toFixed(2)),
          matchSource: 'fuzzy',
        };
      }
    }

    return {
      sourceHeader,
      targetField: 'ignore',
      confidence: 0,
      matchSource: 'unmatched',
    };
  });

  // Deduplicate auto-mapped targets so highest-confidence column keeps each standard field
  const bestIndexByField = new Map<string, { index: number; confidence: number }>();
  candidates.forEach((cand, idx) => {
    if (cand.targetField === 'ignore') return;
    const existing = bestIndexByField.get(cand.targetField);
    if (!existing || cand.confidence > existing.confidence) {
      bestIndexByField.set(cand.targetField, { index: idx, confidence: cand.confidence });
    }
  });

  return candidates.map((cand, idx) => {
    if (cand.targetField === 'ignore' || cand.matchSource === 'saved') return cand;
    const winner = bestIndexByField.get(cand.targetField);
    if (winner && winner.index !== idx) {
      return {
        sourceHeader: cand.sourceHeader,
        targetField: 'ignore',
        confidence: 0,
        matchSource: 'unmatched',
      };
    }
    return cand;
  });
}

export interface ParsedSpreadsheetData {
  headers: string[];
  rows: Record<string, any>[];
  sheetNames: string[];
  activeSheetName: string;
}

export function parseCsvText(csvText: string): ParsedSpreadsheetData {
  const cleanText = csvText.replace(/^\uFEFF/, '');
  const parsed = Papa.parse<Record<string, any>>(cleanText, {
    header: true,
    skipEmptyLines: 'greedy',
    transformHeader: (header) => cleanCellString(header),
  });

  const headers = (parsed.meta.fields || []).filter((h) => h.length > 0);
  const rows = (parsed.data || []).filter((row) =>
    Object.values(row || {}).some((val) => cleanCellString(val) !== '')
  );

  return {
    headers,
    rows,
    sheetNames: ['CSV'],
    activeSheetName: 'CSV',
  };
}

export function extractSheetRowsFromWorkbook(
  workbook: XLSX.WorkBook,
  sheetName?: string
): ParsedSpreadsheetData {
  const sheetNames = workbook.SheetNames || [];
  if (sheetNames.length === 0) {
    return { headers: [], rows: [], sheetNames: [], activeSheetName: '' };
  }
  const activeSheetName =
    sheetName && sheetNames.includes(sheetName) ? sheetName : sheetNames[0];
  const worksheet = workbook.Sheets[activeSheetName];
  if (!worksheet) {
    return { headers: [], rows: [], sheetNames, activeSheetName };
  }

  const rawRows = XLSX.utils.sheet_to_json<Record<string, any>>(worksheet, {
    defval: '',
    raw: true,
  });

  // Collect ordered union of non-empty header names
  const headerSet = new Set<string>();
  const normalizedRows: Record<string, any>[] = [];

  rawRows.forEach((rawRow) => {
    const cleanRow: Record<string, any> = {};
    let hasValue = false;
    Object.entries(rawRow || {}).forEach(([k, v]) => {
      const cleanKey = cleanCellString(k);
      if (!cleanKey || cleanKey.startsWith('__EMPTY')) return;
      headerSet.add(cleanKey);
      cleanRow[cleanKey] = v;
      if (cleanCellString(v) !== '') hasValue = true;
    });
    if (hasValue) {
      normalizedRows.push(cleanRow);
    }
  });

  return {
    headers: Array.from(headerSet),
    rows: normalizedRows,
    sheetNames,
    activeSheetName,
  };
}

export function parseWorkbookArrayBuffer(
  buffer: ArrayBuffer,
  sheetName?: string
): { workbook: XLSX.WorkBook; data: ParsedSpreadsheetData } {
  const workbook = XLSX.read(buffer, { type: 'array', cellDates: false });
  return {
    workbook,
    data: extractSheetRowsFromWorkbook(workbook, sheetName),
  };
}

function formatDateParts(year: number, month: number, day: number): string | null {
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) return null;
  if (year < 1940 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) return null;
  const dt = new Date(Date.UTC(year, month - 1, day));
  if (
    dt.getUTCFullYear() !== year ||
    dt.getUTCMonth() !== month - 1 ||
    dt.getUTCDate() !== day
  ) {
    return null;
  }
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function parseFlexibleDate(
  val: unknown,
  fallbackIso?: string
): { isoDate: string; valid: boolean; wasEmpty: boolean } {
  if (typeof val === 'number' && Number.isFinite(val)) {
    // Handle Excel serial date numbers (commonly 20000..60000)
    if (val > 1000 && val < 100000) {
      const utcMs = Date.UTC(1899, 11, 30) + Math.round(val) * 86_400_000;
      const dt = new Date(utcMs);
      const formatted = formatDateParts(
        dt.getUTCFullYear(),
        dt.getUTCMonth() + 1,
        dt.getUTCDate()
      );
      if (formatted) return { isoDate: formatted, valid: true, wasEmpty: false };
    }
    return { isoDate: fallbackIso || '', valid: false, wasEmpty: false };
  }

  const raw = cleanCellString(val);
  if (!raw) {
    return { isoDate: fallbackIso || '', valid: true, wasEmpty: true };
  }

  // 1. YYYY-MM-DD or YYYY/MM/DD
  const isoMatch = raw.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/);
  if (isoMatch) {
    const formatted = formatDateParts(
      Number(isoMatch[1]),
      Number(isoMatch[2]),
      Number(isoMatch[3])
    );
    return formatted
      ? { isoDate: formatted, valid: true, wasEmpty: false }
      : { isoDate: '', valid: false, wasEmpty: false };
  }

  // 2. DD/MM/YYYY, DD-MM-YYYY, or MM/DD/YYYY
  const dmyMatch = raw.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})$/);
  if (dmyMatch) {
    let p1 = Number(dmyMatch[1]);
    let p2 = Number(dmyMatch[2]);
    let year = Number(dmyMatch[3]);
    if (year < 100) year += year >= 50 ? 1900 : 2000;

    // Prefer DD/MM/YYYY in Pakistan unless second number exceeds 12 (indicating MM/DD/YYYY)
    let day = p1;
    let month = p2;
    if (p2 > 12 && p1 <= 12) {
      month = p1;
      day = p2;
    }
    const formatted = formatDateParts(year, month, day);
    return formatted
      ? { isoDate: formatted, valid: true, wasEmpty: false }
      : { isoDate: '', valid: false, wasEmpty: false };
  }

  // 3. Named months like "15 Aug 2012" or "August 15, 2012"
  const parsedMs = Date.parse(raw);
  if (Number.isFinite(parsedMs)) {
    const dt = new Date(parsedMs);
    const formatted = formatDateParts(dt.getFullYear(), dt.getMonth() + 1, dt.getDate());
    if (formatted) return { isoDate: formatted, valid: true, wasEmpty: false };
  }

  return { isoDate: '', valid: false, wasEmpty: false };
}

export function normalizeGender(
  val: unknown,
  defaultGender: 'Male' | 'Female' = 'Male'
): { gender: 'Male' | 'Female'; valid: boolean; wasEmpty: boolean } {
  const raw = cleanCellString(val).toLowerCase();
  if (!raw) return { gender: defaultGender, valid: true, wasEmpty: true };
  if (['m', 'male', 'boy', 'boys', 'larka', 'muzakkar', 'son', 's/o'].includes(raw)) {
    return { gender: 'Male', valid: true, wasEmpty: false };
  }
  if (['f', 'female', 'girl', 'girls', 'larki', 'moannas', 'daughter', 'd/o'].includes(raw)) {
    return { gender: 'Female', valid: true, wasEmpty: false };
  }
  return { gender: defaultGender, valid: false, wasEmpty: false };
}

function normalizeStudentStatus(val: unknown): Student['status'] {
  const raw = cleanCellString(val).toLowerCase();
  if (!raw || raw === 'active' || raw === 'enrolled') return 'active';
  if (raw.includes('struck')) return 'struck_off';
  if (raw.includes('transfer') || raw.includes('slc')) return 'transferred';
  if (raw.includes('graduat') || raw.includes('pass')) return 'graduated';
  return 'active';
}

function normalizeTeacherStatus(val: unknown): NonNullable<TeacherInfo['status']> {
  const raw = cleanCellString(val).toLowerCase();
  if (!raw || raw === 'active') return 'active';
  if (raw.includes('leave')) return 'on_leave';
  if (raw.includes('resign') || raw.includes('retired')) return 'resigned';
  return 'active';
}

const ROMAN_GRADE_MAP: Record<string, string> = {
  i: '1',
  ii: '2',
  iii: '3',
  iv: '4',
  v: '5',
  vi: '6',
  vii: '7',
  viii: '8',
  ix: '9',
  x: '10',
  xi: '11',
  xii: '12',
};

function normalizeClassToken(raw: string): string {
  return cleanCellString(raw)
    .toLowerCase()
    .replace(/\b(class|grade|std|standard|darja|jamaat)\b/g, ' ')
    .replace(/\b(ix|viii|vii|vi|iv|iii|ii|i|xii|xi|x|v)\b/g, (m) => ROMAN_GRADE_MAP[m] || m)
    .replace(/[-_/]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function resolveClassMatch(
  rawClassInput: string,
  rawSectionInput: string,
  schoolClasses: ClassSection[]
): ClassSection | null {
  if (schoolClasses.length === 0) return null;
  const cleanClass = cleanCellString(rawClassInput);
  const cleanSection = cleanCellString(rawSectionInput);
  if (!cleanClass) return null;

  // 1. Direct ID match
  const byId = schoolClasses.find((c) => c.id === cleanClass);
  if (byId) return byId;

  const targetSectionNorm = cleanSection.toLowerCase();
  const gradeNormForClassOnly = normalizeClassToken(cleanClass);
  const classAlreadyIncludesSection =
    Boolean(targetSectionNorm) &&
    (gradeNormForClassOnly.endsWith(` ${targetSectionNorm}`) || gradeNormForClassOnly === targetSectionNorm);
  const targetCombo = normalizeClassToken(
    cleanSection && !classAlreadyIncludesSection ? `${cleanClass} ${cleanSection}` : cleanClass
  );

  // 2. Exact label match ("Class 9 - A" or "9 A")
  for (const cls of schoolClasses) {
    const gradeNorm = normalizeClassToken(cls.grade);
    const secNorm = cleanCellString(cls.section).toLowerCase();
    const fullNorm = `${gradeNorm} ${secNorm}`.trim();
    if (fullNorm === targetCombo) return cls;
  }

  // 3. Split "9-A" / "Class 9 - B" tokens vs separate grade/section
  const gradeMatches = schoolClasses.filter((cls) => {
    const gradeNorm = normalizeClassToken(cls.grade);
    const secNorm = cleanCellString(cls.section).toLowerCase();
    if (targetSectionNorm) {
      return gradeNorm === normalizeClassToken(cleanClass) && secNorm === targetSectionNorm;
    }
    return gradeNorm === targetCombo;
  });

  if (gradeMatches.length === 1) {
    return gradeMatches[0];
  }

  // 4. Fuse.js strict fuzzy fallback against formatted class labels
  const corpus = schoolClasses.map((cls) => ({
    cls,
    searchable: `${cls.grade} ${cls.section} ${normalizeClassToken(cls.grade)} ${cls.section}`.trim(),
  }));
  const fuse = new Fuse(corpus, {
    keys: ['searchable'],
    threshold: 0.25,
    includeScore: true,
    ignoreLocation: true,
  });
  const hits = fuse.search(cleanSection ? `${cleanClass} ${cleanSection}` : cleanClass);
  if (hits.length > 0 && typeof hits[0].score === 'number' && hits[0].score <= 0.25) {
    return hits[0].item.cls;
  }

  return null;
}

function buildMappedRowValues(
  rawRow: Record<string, any>,
  columnMap: Record<string, BulkImportFieldKey>
): Record<string, string> {
  const mapped: Record<string, string> = {};
  Object.entries(rawRow || {}).forEach(([sourceCol, rawValue]) => {
    const cleanHeader = cleanCellString(sourceCol);
    const targetField = columnMap[sourceCol] || columnMap[cleanHeader];
    if (!targetField || targetField === 'ignore') return;
    const cleanedVal = cleanCellString(rawValue);
    if (!mapped[targetField] && cleanedVal) {
      mapped[targetField] = cleanedVal;
    } else if (!mapped[targetField]) {
      mapped[targetField] = '';
    }
  });
  return mapped;
}

export function validateStudentImportRows(params: {
  rows: Record<string, any>[];
  columnMap: Record<string, BulkImportFieldKey>;
  existingStudents: Student[];
  schoolClasses: ClassSection[];
  defaultGender?: 'Male' | 'Female';
  generateInviteCodes?: (grNumber: string) => {
    parentInviteCode: string;
    studentInviteCode: string;
  };
}): {
  results: ParsedImportRowResult<Omit<Student, 'id'>>[];
  validCount: number;
  invalidCount: number;
} {
  const {
    rows,
    columnMap,
    existingStudents,
    schoolClasses,
    defaultGender = 'Male',
    generateInviteCodes,
  } = params;

  const existingGrSet = new Set(
    existingStudents.map((s) => cleanCellString(s.grNumber).toUpperCase()).filter(Boolean)
  );
  const seenBatchGrSet = new Set<string>();
  const todayIso = new Date().toISOString().split('T')[0];

  const results: ParsedImportRowResult<Omit<Student, 'id'>>[] = rows.map((rawRow, index) => {
    const rowNumber = index + 2; // Row 1 is spreadsheet header
    const mappedValues = buildMappedRowValues(rawRow, columnMap);
    const errors: string[] = [];
    const warnings: string[] = [];

    const fullName = cleanCellString(mappedValues.fullName).slice(0, 120);
    if (!fullName) {
      errors.push('Full Name is required.');
    }

    const grNumber = cleanCellString(mappedValues.grNumber).slice(0, 50);
    const grKey = grNumber.toUpperCase();
    if (!grNumber) {
      errors.push('GR Number is required.');
    } else if (existingGrSet.has(grKey)) {
      errors.push(`GR Number "${grNumber}" already exists in the school register.`);
    } else if (seenBatchGrSet.has(grKey)) {
      errors.push(`Duplicate GR Number "${grNumber}" found in an earlier row of this file.`);
    }

    const rawClass = cleanCellString(mappedValues.className);
    const rawSection = cleanCellString(mappedValues.section);
    let matchedClass: ClassSection | null = null;
    if (!rawClass) {
      errors.push('Class / Grade is required.');
    } else {
      matchedClass = resolveClassMatch(rawClass, rawSection, schoolClasses);
      if (!matchedClass) {
        errors.push(
          `Class "${rawSection ? `${rawClass} - ${rawSection}` : rawClass}" does not exist in school classes.`
        );
      }
    }

    // Gender normalization
    const genderRawKey = Object.entries(columnMap).find(([, f]) => f === 'gender')?.[0];
    const genderResult = normalizeGender(
      genderRawKey ? rawRow[genderRawKey] ?? mappedValues.gender : mappedValues.gender,
      defaultGender
    );
    if (!genderResult.valid) {
      errors.push(`Invalid gender "${mappedValues.gender}". Expected Male/M or Female/F.`);
    } else if (genderResult.wasEmpty) {
      warnings.push(`Gender defaulted to ${genderResult.gender}.`);
    }

    // Flexible date normalization
    const dobSourceKey = Object.entries(columnMap).find(([, f]) => f === 'dob')?.[0];
    const dobParsed = parseFlexibleDate(
      dobSourceKey ? rawRow[dobSourceKey] : mappedValues.dob,
      '2011-01-01'
    );
    if (!dobParsed.valid) {
      errors.push(`Invalid Date of Birth "${mappedValues.dob}".`);
    }

    const admSourceKey = Object.entries(columnMap).find(([, f]) => f === 'admissionDate')?.[0];
    const admParsed = parseFlexibleDate(
      admSourceKey ? rawRow[admSourceKey] : mappedValues.admissionDate,
      todayIso
    );
    if (!admParsed.valid) {
      errors.push(`Invalid Admission Date "${mappedValues.admissionDate}".`);
    }

    // Optional emails validation
    const parentEmail = cleanCellString(mappedValues.parentEmail).toLowerCase();
    if (parentEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(parentEmail)) {
      errors.push(`Invalid parent email "${parentEmail}".`);
    }
    const studentEmail = cleanCellString(mappedValues.studentEmail).toLowerCase();
    if (studentEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(studentEmail)) {
      errors.push(`Invalid student email "${studentEmail}".`);
    }

    // Ensure Firestore rules requirements on fatherName (min 1 char) & guardianPhone (5..30 chars)
    let fatherName = cleanCellString(mappedValues.fatherName).slice(0, 120);
    if (!fatherName) {
      fatherName = 'Not Provided';
      warnings.push('Father Name omitted; defaulted to "Not Provided".');
    }

    let guardianPhone = cleanCellString(mappedValues.guardianPhone).slice(0, 30);
    if (!guardianPhone || guardianPhone.length < 5) {
      if (guardianPhone && guardianPhone.length < 5) {
        warnings.push('Guardian phone shorter than 5 chars; defaulted to "0300-0000000".');
      }
      guardianPhone = '0300-0000000';
    }

    const isValid = errors.length === 0 && Boolean(matchedClass);
    if (grKey && isValid) {
      seenBatchGrSet.add(grKey);
    }

    const inviteCodes =
      isValid && generateInviteCodes ? generateInviteCodes(grNumber) : undefined;

    const record: Omit<Student, 'id'> | undefined =
      isValid && matchedClass
        ? {
            grNumber,
            fullName,
            fatherName,
            gender: genderResult.gender,
            dob: dobParsed.isoDate || '2011-01-01',
            admissionDate: admParsed.isoDate || todayIso,
            classId: matchedClass.id,
            grade: matchedClass.grade,
            section: matchedClass.section,
            guardianPhone,
            status: normalizeStudentStatus(mappedValues.status),
            ...(mappedValues.bFormNumber ? { bFormNumber: mappedValues.bFormNumber } : {}),
            ...(mappedValues.address ? { address: mappedValues.address } : {}),
            ...(parentEmail ? { parentEmail } : {}),
            ...(studentEmail ? { studentEmail } : {}),
            ...(inviteCodes?.parentInviteCode
              ? { parentInviteCode: inviteCodes.parentInviteCode }
              : {}),
            ...(inviteCodes?.studentInviteCode
              ? { studentInviteCode: inviteCodes.studentInviteCode }
              : {}),
          }
        : undefined;

    return {
      rowNumber,
      rawRow,
      mappedValues: {
        ...mappedValues,
        className: matchedClass ? `${matchedClass.grade} - ${matchedClass.section}` : rawClass,
        gender: genderResult.gender,
        dob: dobParsed.isoDate || mappedValues.dob || '',
        admissionDate: admParsed.isoDate || mappedValues.admissionDate || '',
      },
      isValid,
      errors,
      warnings,
      record,
    };
  });

  const validCount = results.filter((r) => r.isValid).length;
  return {
    results,
    validCount,
    invalidCount: results.length - validCount,
  };
}

export function validateTeacherImportRows(params: {
  rows: Record<string, any>[];
  columnMap: Record<string, BulkImportFieldKey>;
  existingTeachers: TeacherInfo[];
  schoolClasses: ClassSection[];
}): {
  results: ParsedImportRowResult<Omit<TeacherInfo, 'id'>>[];
  validCount: number;
  invalidCount: number;
} {
  const { rows, columnMap, existingTeachers, schoolClasses } = params;
  const existingEmails = new Set(
    existingTeachers.map((t) => cleanCellString(t.email).toLowerCase()).filter(Boolean)
  );
  const seenBatchEmails = new Set<string>();
  const todayIso = new Date().toISOString().split('T')[0];

  const results: ParsedImportRowResult<Omit<TeacherInfo, 'id'>>[] = rows.map((rawRow, index) => {
    const rowNumber = index + 2;
    const mappedValues = buildMappedRowValues(rawRow, columnMap);
    const errors: string[] = [];
    const warnings: string[] = [];

    const name = cleanCellString(mappedValues.fullName).slice(0, 120);
    if (!name) {
      errors.push('Teacher Full Name is required.');
    }

    const rawEmail = cleanCellString(mappedValues.email).toLowerCase();
    if (rawEmail) {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawEmail)) {
        errors.push(`Invalid email address "${rawEmail}".`);
      } else if (existingEmails.has(rawEmail)) {
        errors.push(`Teacher email "${rawEmail}" already exists in faculty records.`);
      } else if (seenBatchEmails.has(rawEmail)) {
        errors.push(`Duplicate teacher email "${rawEmail}" found in an earlier row.`);
      }
    }

    const joinSourceKey = Object.entries(columnMap).find(([, f]) => f === 'joiningDate')?.[0];
    const joinParsed = parseFlexibleDate(
      joinSourceKey ? rawRow[joinSourceKey] : mappedValues.joiningDate,
      todayIso
    );
    if (!joinParsed.valid) {
      errors.push(`Invalid Joining Date "${mappedValues.joiningDate}".`);
    }

    // Match assignedClasses comma/semicolon-separated labels against existing school classes
    const rawClassesText = cleanCellString(mappedValues.assignedClasses);
    const matchedClassIds: string[] = [];
    if (rawClassesText) {
      const tokens = rawClassesText
        .split(/[,;|]+/)
        .map((t) => t.trim())
        .filter(Boolean);
      for (const tok of tokens) {
        const matched = resolveClassMatch(tok, '', schoolClasses);
        if (matched) {
          if (!matchedClassIds.includes(matched.id)) matchedClassIds.push(matched.id);
        } else {
          warnings.push(`Assigned class "${tok}" not matched to existing classes.`);
        }
      }
    }

    const isValid = errors.length === 0;
    if (isValid && rawEmail) {
      seenBatchEmails.add(rawEmail);
    }

    const designation = cleanCellString(mappedValues.designation) || 'Subject Teacher';
    const fatherName = cleanCellString(mappedValues.fatherName);
    const phone = cleanCellString(mappedValues.phone);
    const cnic = cleanCellString(mappedValues.cnic);

    const record: Omit<TeacherInfo, 'id'> | undefined = isValid
      ? {
          name,
          designation,
          email: rawEmail,
          status: normalizeTeacherStatus(mappedValues.status),
          assignedClasses: matchedClassIds,
          isAdmissionIncharge: false,
          ...(fatherName ? { fatherName } : {}),
          ...(phone ? { phone } : {}),
          ...(cnic ? { cnic } : {}),
          ...(joinParsed.isoDate ? { joiningDate: joinParsed.isoDate } : {}),
        }
      : undefined;

    return {
      rowNumber,
      rawRow,
      mappedValues: {
        ...mappedValues,
        designation,
        email: rawEmail,
        joiningDate: joinParsed.isoDate || '',
      },
      isValid,
      errors,
      warnings,
      record,
    };
  });

  const validCount = results.filter((r) => r.isValid).length;
  return {
    results,
    validCount,
    invalidCount: results.length - validCount,
  };
}

export function chunkArray<T>(items: T[], maxBatchSize = 500): T[][] {
  const size = Math.max(1, Math.min(500, Math.floor(maxBatchSize)));
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size));
  }
  return chunks;
}

export function buildImportErrorReportCsv(failedRows: BulkImportFailedRow[]): string {
  const flatRows = failedRows.map((row) => ({
    'Sheet Row #': row.rowNumber,
    'Error Reasons': row.reasons.join(' | '),
    ...row.rawRow,
  }));
  return Papa.unparse(flatRows);
}
