import React, { useState, useMemo } from 'react';
import {
  X,
  Upload,
  FileSpreadsheet,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  ArrowLeft,
  Download,
  RefreshCw,
  Table2,
  ShieldCheck,
} from 'lucide-react';
import * as XLSX from 'xlsx';
import Papa from 'papaparse';
import { useSms } from '../context/SmsContext';
import type {
  BulkImportEntityType,
  BulkImportExecutionResult,
  BulkImportFailedRow,
  BulkImportFieldKey,
  BulkImportProgress,
  ColumnMappingMatch,
} from '../types';
import {
  buildImportErrorReportCsv,
  cleanCellString,
  detectSmartColumnMappings,
  extractSheetRowsFromWorkbook,
  getFieldCatalogForEntity,
  parseCsvText,
  parseWorkbookArrayBuffer,
  validateStudentImportRows,
  validateTeacherImportRows,
} from '../utils/bulkImportHelpers';
import { saveFileUniversal } from '../../cv-builder/lib/mobileFileSaver';

interface BulkImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  entityType: BulkImportEntityType;
}

type ImportStep = 'upload' | 'mapping' | 'preview' | 'importing' | 'done';

export const BulkImportModal: React.FC<BulkImportModalProps> = ({
  isOpen,
  onClose,
  entityType,
}) => {
  const {
    activeSchool,
    classes,
    students,
    teachers,
    bulkImportMappings,
    saveBulkImportMapping,
    bulkImportStudents,
    bulkImportTeachers,
  } = useSms();

  const [step, setStep] = useState<ImportStep>('upload');
  const [fileName, setFileName] = useState('');
  const [parseError, setParseError] = useState<string | null>(null);
  const [workbookRef, setWorkbookRef] = useState<XLSX.WorkBook | null>(null);
  const [sheetNames, setSheetNames] = useState<string[]>([]);
  const [activeSheetName, setActiveSheetName] = useState('');
  const [headers, setHeaders] = useState<string[]>([]);
  const [rawRows, setRawRows] = useState<Record<string, any>[]>([]);

  const [mappingMatches, setMappingMatches] = useState<ColumnMappingMatch[]>([]);
  const [rememberMapping, setRememberMapping] = useState(true);
  const [defaultGender, setDefaultGender] = useState<'Male' | 'Female'>('Male');

  const [progress, setProgress] = useState<BulkImportProgress | null>(null);
  const [executionResult, setExecutionResult] = useState<BulkImportExecutionResult | null>(null);
  const [combinedFailedRows, setCombinedFailedRows] = useState<BulkImportFailedRow[]>([]);
  const [importError, setImportError] = useState<string | null>(null);

  const catalog = useMemo(() => getFieldCatalogForEntity(entityType), [entityType]);
  const entityLabel = entityType === 'students' ? 'Students' : 'Teachers';

  const savedSchoolMapping = bulkImportMappings[entityType];

  const columnMap = useMemo<Record<string, BulkImportFieldKey>>(() => {
    const map: Record<string, BulkImportFieldKey> = {};
    mappingMatches.forEach((m) => {
      map[m.sourceHeader] = m.targetField;
    });
    return map;
  }, [mappingMatches]);

  const missingRequiredFields = useMemo(() => {
    const mappedSet = new Set(Object.values(columnMap).filter((v) => v !== 'ignore'));
    return catalog.filter((f) => f.required && !mappedSet.has(f.key));
  }, [catalog, columnMap]);

  const validationOutcome = useMemo(() => {
    if (rawRows.length === 0) {
      return { results: [], validCount: 0, invalidCount: 0 };
    }
    if (entityType === 'students') {
      return validateStudentImportRows({
        rows: rawRows,
        columnMap,
        existingStudents: students,
        schoolClasses: classes,
        defaultGender,
      });
    }
    return validateTeacherImportRows({
      rows: rawRows,
      columnMap,
      existingTeachers: teachers,
      schoolClasses: classes,
    });
  }, [rawRows, entityType, columnMap, students, classes, teachers, defaultGender]);

  const resetModal = () => {
    setStep('upload');
    setFileName('');
    setParseError(null);
    setWorkbookRef(null);
    setSheetNames([]);
    setActiveSheetName('');
    setHeaders([]);
    setRawRows([]);
    setMappingMatches([]);
    setProgress(null);
    setExecutionResult(null);
    setCombinedFailedRows([]);
    setImportError(null);
  };

  const handleClose = () => {
    if (step === 'importing') return;
    resetModal();
    onClose();
  };

  const applyParsedData = (
    parsedHeaders: string[],
    parsedRows: Record<string, any>[],
    sheets: string[],
    sheet: string
  ) => {
    setHeaders(parsedHeaders);
    setRawRows(parsedRows);
    setSheetNames(sheets);
    setActiveSheetName(sheet);
    const detected = detectSmartColumnMappings(parsedHeaders, entityType, savedSchoolMapping);
    setMappingMatches(detected);
    setStep('mapping');
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setParseError(null);
    setFileName(file.name);

    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    try {
      if (ext === 'csv') {
        const text = await file.text();
        const parsed = parseCsvText(text);
        if (parsed.headers.length === 0 || parsed.rows.length === 0) {
          setParseError('The CSV file appears empty or contains no readable header columns.');
          return;
        }
        setWorkbookRef(null);
        applyParsedData(parsed.headers, parsed.rows, parsed.sheetNames, parsed.activeSheetName);
      } else if (ext === 'xlsx' || ext === 'xls') {
        const buffer = await file.arrayBuffer();
        const { workbook, data } = parseWorkbookArrayBuffer(buffer);
        if (data.headers.length === 0 || data.rows.length === 0) {
          setParseError('The selected Excel worksheet has no readable header columns or data rows.');
          return;
        }
        setWorkbookRef(workbook);
        applyParsedData(data.headers, data.rows, data.sheetNames, data.activeSheetName);
      } else {
        setParseError('Unsupported file format. Please upload a .csv, .xlsx, or .xls spreadsheet.');
      }
    } catch (err: any) {
      setParseError(err?.message || 'Unable to read spreadsheet file. Please check file formatting.');
    } finally {
      e.target.value = '';
    }
  };

  const handleSheetChange = (nextSheet: string) => {
    if (!workbookRef) return;
    const data = extractSheetRowsFromWorkbook(workbookRef, nextSheet);
    if (data.headers.length === 0 || data.rows.length === 0) {
      setParseError(`Worksheet "${nextSheet}" has no readable rows.`);
      return;
    }
    setParseError(null);
    applyParsedData(data.headers, data.rows, data.sheetNames, data.activeSheetName);
  };

  const handleManualMappingChange = (sourceHeader: string, nextTarget: BulkImportFieldKey) => {
    setMappingMatches((prev) =>
      prev.map((m) =>
        m.sourceHeader === sourceHeader
          ? {
              ...m,
              targetField: nextTarget,
              confidence: nextTarget === 'ignore' ? 0 : 1,
              matchSource: nextTarget === 'ignore' ? 'unmatched' : 'manual',
            }
          : m
      )
    );
  };

  const handleDownloadSampleTemplate = async () => {
    const sampleRows: Array<Record<string, string>> =
      entityType === 'students'
        ? [
            {
              'Student Name': 'Ayesha Tariq',
              'Father Name': 'Tariq Mahmood',
              'GR Number': 'GR-2051',
              Class: classes[0] ? `${classes[0].grade} - ${classes[0].section}` : 'Class 9 - A',
              Gender: 'Female',
              'Date of Birth': '15/08/2012',
              'Admission Date': '01/04/2025',
              'Guardian Phone': '0300-1234567',
              'B-Form': '41304-1234567-2',
              Address: 'Latifabad Unit 8, Hyderabad',
            },
          ]
        : [
            {
              'Teacher Name': 'Ustad Bilal Soomro',
              'Father Name': 'Ghulam Nabi',
              Designation: 'HST (Science)',
              Email: 'bilal.soomro@seld.gos.pk',
              Phone: '0300-7654321',
              CNIC: '41304-9876543-1',
              'Joining Date': '15/08/2020',
              'Assigned Classes': classes[0] ? `${classes[0].grade} - ${classes[0].section}` : 'Class 9 - A',
            },
          ];

    const csv = Papa.unparse(sampleRows);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    await saveFileUniversal(blob, `pakedu-${entityType}-import-sample.csv`, 'text/csv;charset=utf-8');
  };

  const buildPreValidationFailedRows = (): BulkImportFailedRow[] =>
    validationOutcome.results
      .filter((r) => !r.isValid)
      .map((r) => ({
        rowNumber: r.rowNumber,
        rawRow: r.rawRow,
        reasons: r.errors,
      }));

  const handleDownloadErrorReport = async (rowsToExport?: BulkImportFailedRow[]) => {
    const failed = rowsToExport || combinedFailedRows;
    if (failed.length === 0) return;
    const csv = buildImportErrorReportCsv(failed);
    const dateStamp = new Date().toISOString().split('T')[0];
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    await saveFileUniversal(
      blob,
      `pakedu-${entityType}-failed-rows-${dateStamp}.csv`,
      'text/csv;charset=utf-8'
    );
  };

  const handleStartImport = async () => {
    const validItems = validationOutcome.results.filter((r) => r.isValid && r.record);
    if (validItems.length === 0) {
      setImportError('No valid rows found to import.');
      return;
    }

    setImportError(null);
    if (rememberMapping) {
      await saveBulkImportMapping(entityType, columnMap);
    }

    setStep('importing');
    setProgress({
      processed: 0,
      total: validItems.length,
      imported: 0,
      failed: 0,
      batchIndex: 0,
      totalBatches: Math.ceil(validItems.length / 500),
    });

    const validationFailures = buildPreValidationFailedRows();

    try {
      let execRes: BulkImportExecutionResult;
      if (entityType === 'students') {
        execRes = await bulkImportStudents(
          validItems.map((v) => ({
            rowNumber: v.rowNumber,
            rawRow: v.rawRow,
            record: v.record as any,
          })),
          (p) => setProgress(p)
        );
      } else {
        execRes = await bulkImportTeachers(
          validItems.map((v) => ({
            rowNumber: v.rowNumber,
            rawRow: v.rawRow,
            record: v.record as any,
          })),
          (p) => setProgress(p)
        );
      }

      const allFailed = [...validationFailures, ...execRes.failedRows].sort(
        (a, b) => a.rowNumber - b.rowNumber
      );
      setCombinedFailedRows(allFailed);
      setExecutionResult({
        ...execRes,
        totalRows: rawRows.length,
        failedCount: allFailed.length,
        failedRows: allFailed,
      });
      setStep('done');
    } catch (err: any) {
      setImportError(err?.message || 'Bulk import failed due to permissions or quota limits.');
      setStep('preview');
    }
  };

  if (!isOpen) return null;

  const autoMatchedCount = mappingMatches.filter((m) => m.targetField !== 'ignore').length;
  const unmatchedCount = mappingMatches.filter((m) => m.matchSource === 'unmatched' && m.targetField === 'ignore').length;
  const previewRows = validationOutcome.results.slice(0, 5);
  const invalidValidationRows = validationOutcome.results.filter((r) => !r.isValid);
  const progressPct =
    progress && progress.total > 0
      ? Math.min(100, Math.round((progress.processed / progress.total) * 100))
      : 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/55 backdrop-blur-xs">
      <div className="bg-[#FFFDF9] dark:bg-[#211415] border border-[#E7E0D4] dark:border-[rgba(255,253,249,0.16)] rounded-2xl shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div
          className="px-5 py-4 text-[#FAF8F5] flex items-center justify-between gap-3 shrink-0"
          style={{ background: 'linear-gradient(135deg, #58181D 0%, #3F1014 100%)' }}
        >
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center">
              <FileSpreadsheet className="w-5 h-5 text-[#FED7AA]" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold tracking-tight">
                Bulk Import {entityLabel} · Smart Column Mapping
              </h2>
              <p className="text-[11px] text-[#E7E0D4]">
                {activeSchool.name} · Upload any CSV or Excel (.xlsx / .xls) layout
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            disabled={step === 'importing'}
            className="p-1.5 rounded-lg hover:bg-white/15 text-[#FAF8F5] disabled:opacity-40 cursor-pointer"
            title="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Progress Stepper */}
        <div className="px-5 py-2.5 bg-[#FAF8F5] dark:bg-[#190D0E] border-b border-[#E7E0D4] dark:border-[rgba(255,253,249,0.1)] flex items-center gap-2 text-[11px] font-semibold overflow-x-auto shrink-0">
          {[
            { id: 'upload', label: '1. Upload File' },
            { id: 'mapping', label: '2. Smart Column Mapping' },
            { id: 'preview', label: '3. Preview & Validate' },
            { id: 'done', label: '4. Import Report' },
          ].map((item, idx) => {
            const active =
              step === item.id || (step === 'importing' && item.id === 'done');
            return (
              <React.Fragment key={item.id}>
                <span
                  className={`px-2.5 py-1 rounded-full whitespace-nowrap ${
                    active
                      ? 'bg-[#7F1D1D] text-white'
                      : 'bg-[#F3EFEA] dark:bg-[#2C1215] text-[#57534E] dark:text-[#D6CCC2]'
                  }`}
                >
                  {item.label}
                </span>
                {idx < 3 && <span className="text-[#A8A29E]">/</span>}
              </React.Fragment>
            );
          })}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {parseError && (
            <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 text-xs flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{parseError}</span>
            </div>
          )}

          {importError && (
            <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 text-xs flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{importError}</span>
            </div>
          )}

          {/* STEP 1: UPLOAD */}
          {step === 'upload' && (
            <div className="space-y-4">
              <label className="block border-2 border-dashed border-[#D6CCC2] dark:border-[#7F1D1D]/60 hover:border-[#7F1D1D] rounded-2xl p-8 text-center bg-[#FAF8F5] dark:bg-[#2C1215]/30 transition cursor-pointer">
                <input
                  type="file"
                  accept=".csv,.xlsx,.xls"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <Upload className="w-10 h-10 text-[#7F1D1D] dark:text-[#FED7AA] mx-auto mb-3" />
                <div className="text-sm font-bold text-[#1C1917] dark:text-[#FAF8F5]">
                  Click to select your CSV or Excel file (.csv, .xlsx, .xls)
                </div>
                <p className="text-xs text-[#57534E] dark:text-[#D6CCC2] mt-1 max-w-md mx-auto">
                  Any column order or naming is supported (e.g., &ldquo;Student Name&rdquo;, &ldquo;Name&rdquo;, &ldquo;Talib-e-ilm&rdquo;, &ldquo;Walid ka Naam&rdquo;, &ldquo;GR #&rdquo;). Smart Column Mapping auto-matches headers and saves them for future imports.
                </p>
              </label>

              {savedSchoolMapping && (
                <div className="p-3.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60 text-xs text-emerald-900 dark:text-emerald-200 flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>
                    Saved column mapping detected for <strong>{activeSchool.name}</strong> ({Object.keys(savedSchoolMapping.columnMap || {}).length} remembered column rule(s)). It will auto-apply after upload.
                  </span>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#E7E0D4] dark:border-[rgba(255,253,249,0.1)]">
                <div className="text-xs text-[#57534E] dark:text-[#D6CCC2]">
                  {entityType === 'students' ? (
                    <span>
                      Required fields: <strong>Full Name</strong>, <strong>GR Number</strong> (unique), and <strong>Class</strong> (must exist in school classes: {classes.length} loaded).
                    </span>
                  ) : (
                    <span>
                      Required field: <strong>Full Name</strong>. Email (if present) must be unique across faculty.
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={handleDownloadSampleTemplate}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#F3EFEA] dark:bg-[#2C1215] hover:bg-[#E7E0D4] text-[#58181D] dark:text-[#FED7AA] text-xs font-semibold cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download Sample CSV</span>
                </button>
              </div>
            </div>
          )}

          {/* STEP 2: SMART COLUMN MAPPING */}
          {step === 'mapping' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 bg-[#FAF8F5] dark:bg-[#2C1215]/40 border border-[#E7E0D4] dark:border-[rgba(255,253,249,0.12)] rounded-xl p-3.5">
                <div className="text-xs space-y-0.5">
                  <div className="font-bold text-[#1C1917] dark:text-[#FAF8F5]">
                    File: {fileName} ({rawRows.length} data rows detected)
                  </div>
                  <div className="text-[#57534E] dark:text-[#D6CCC2]">
                    {autoMatchedCount} column(s) matched · {unmatchedCount} unmapped / ignored
                  </div>
                </div>
                {sheetNames.length > 1 && (
                  <div className="flex items-center gap-2 text-xs">
                    <label className="font-semibold text-[#57534E]">Worksheet:</label>
                    <select
                      value={activeSheetName}
                      onChange={(e) => handleSheetChange(e.target.value)}
                      className="px-2.5 py-1.5 rounded-lg border border-[#D6CCC2] bg-[#FFFDF9] dark:bg-[#211415] text-xs font-semibold"
                    >
                      {sheetNames.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              {missingRequiredFields.length > 0 && (
                <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 text-amber-900 dark:text-amber-200 text-xs flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <div>
                    <strong>Map required fields to continue:</strong>{' '}
                    {missingRequiredFields.map((f) => f.label).join(', ')}
                  </div>
                </div>
              )}

              <div className="overflow-x-auto border border-[#E7E0D4] dark:border-[rgba(255,253,249,0.14)] rounded-xl">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#FAF8F5] dark:bg-[#2C1215]/70 text-[#57534E] dark:text-[#D6CCC2] border-b border-[#E7E0D4] dark:border-[rgba(255,253,249,0.14)]">
                    <tr>
                      <th className="py-2.5 px-3.5 font-bold">Uploaded Column Header</th>
                      <th className="py-2.5 px-3.5 font-bold">Sample Cell Value</th>
                      <th className="py-2.5 px-3.5 font-bold">Detection Status</th>
                      <th className="py-2.5 px-3.5 font-bold">Map To PakEdu Field</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E7E0D4]/60 dark:divide-[rgba(255,253,249,0.08)]">
                    {mappingMatches.map((match) => {
                      const sampleVal = cleanCellString(rawRows[0]?.[match.sourceHeader]);
                      return (
                        <tr key={match.sourceHeader} className="hover:bg-[#FAF8F5]/60 dark:hover:bg-[#2C1215]/30">
                          <td className="py-2.5 px-3.5 font-semibold text-[#1C1917] dark:text-[#FAF8F5]">
                            {match.sourceHeader}
                          </td>
                          <td className="py-2.5 px-3.5 text-[#57534E] dark:text-[#D6CCC2] max-w-[180px] truncate font-mono text-[11px]">
                            {sampleVal || <span className="italic opacity-60">empty</span>}
                          </td>
                          <td className="py-2.5 px-3.5">
                            {match.matchSource === 'saved' && (
                              <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                                Saved School Map
                              </span>
                            )}
                            {(match.matchSource === 'exact' || match.matchSource === 'synonym') && (
                              <span className="px-2 py-0.5 rounded-full bg-teal-100 text-teal-800 text-[10px] font-bold">
                                Auto-Matched
                              </span>
                            )}
                            {match.matchSource === 'fuzzy' && (
                              <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold">
                                Fuzzy ({Math.round(match.confidence * 100)}%)
                              </span>
                            )}
                            {match.matchSource === 'manual' && (
                              <span className="px-2 py-0.5 rounded-full bg-[#FEF2F2] text-[#7F1D1D] border border-[#FECACA] text-[10px] font-bold">
                                Manual Map
                              </span>
                            )}
                            {match.matchSource === 'unmatched' && (
                              <span className="px-2 py-0.5 rounded-full bg-stone-100 text-stone-600 text-[10px] font-semibold">
                                Needs Selection / Ignored
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 px-3.5">
                            <select
                              aria-label={`Map column ${match.sourceHeader}`}
                              value={match.targetField}
                              onChange={(e) =>
                                handleManualMappingChange(
                                  match.sourceHeader,
                                  e.target.value as BulkImportFieldKey
                                )
                              }
                              className="w-full min-w-[180px] px-2.5 py-1.5 rounded-lg border border-[#D6CCC2] dark:border-[rgba(255,253,249,0.2)] bg-[#FFFDF9] dark:bg-[#211415] text-xs font-semibold text-[#1C1917] dark:text-[#FAF8F5]"
                            >
                              <option value="ignore">-- Ignore / Do Not Import --</option>
                              {catalog.map((field) => (
                                <option key={field.key} value={field.key}>
                                  {field.label}
                                  {field.required ? ' *' : ''}
                                </option>
                              ))}
                            </select>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <label className="flex items-center gap-2 text-xs text-[#44403C] dark:text-[#D6CCC2] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={rememberMapping}
                    onChange={(e) => setRememberMapping(e.target.checked)}
                    className="rounded text-[#7F1D1D]"
                  />
                  <span>
                    Save column mapping for <strong>{activeSchool.name}</strong> (auto-apply next time)
                  </span>
                </label>

                {entityType === 'students' && (
                  <div className="flex items-center gap-2 text-xs">
                    <span className="text-[#57534E] font-medium">Default Gender (if blank):</span>
                    <select
                      value={defaultGender}
                      onChange={(e) => setDefaultGender(e.target.value as 'Male' | 'Female')}
                      className="px-2.5 py-1 rounded-lg border border-[#D6CCC2] bg-[#FFFDF9] dark:bg-[#211415] text-xs font-semibold"
                    >
                      <option value="Male">Male</option>
                      <option value="Female">Female</option>
                    </select>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* STEP 3: PREVIEW & VALIDATION */}
          {step === 'preview' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-3.5 rounded-xl bg-[#FAF8F5] dark:bg-[#2C1215]/40 border border-[#E7E0D4] dark:border-[rgba(255,253,249,0.12)]">
                  <div className="text-[11px] text-[#57534E] font-semibold">Total Rows Scanned</div>
                  <div className="text-xl font-bold text-[#1C1917] dark:text-[#FAF8F5]">{rawRows.length}</div>
                </div>
                <div className="p-3.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60">
                  <div className="text-[11px] text-emerald-700 dark:text-emerald-300 font-semibold">Valid Rows (Ready)</div>
                  <div className="text-xl font-bold text-emerald-700 dark:text-emerald-300">
                    {validationOutcome.validCount}
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-rose-50/70 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800/60">
                  <div className="text-[11px] text-rose-700 dark:text-rose-300 font-semibold">Invalid Rows (Skipped)</div>
                  <div className="text-xl font-bold text-rose-700 dark:text-rose-300">
                    {validationOutcome.invalidCount}
                  </div>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-[#FAF8F5] dark:bg-[#2C1215]/30 border border-[#E7E0D4] text-xs font-semibold flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 text-[#1C1917] dark:text-[#FAF8F5]">
                  <Table2 className="w-4 h-4 text-[#7F1D1D]" />
                  <span>
                    Validation Report: <strong>{validationOutcome.validCount} rows valid</strong>,{' '}
                    <strong>{validationOutcome.invalidCount} rows invalid</strong> (showing first 5 rows below)
                  </span>
                </span>
                {invalidValidationRows.length > 0 && (
                  <button
                    type="button"
                    onClick={() => handleDownloadErrorReport(buildPreValidationFailedRows())}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-100 text-rose-800 hover:bg-rose-200 text-[11px] font-bold cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Preview Errors CSV</span>
                  </button>
                )}
              </div>

              {/* First 5 Rows Preview */}
              <div className="overflow-x-auto border border-[#E7E0D4] dark:border-[rgba(255,253,249,0.14)] rounded-xl">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#FAF8F5] dark:bg-[#2C1215]/70 border-b border-[#E7E0D4] dark:border-[rgba(255,253,249,0.14)]">
                    <tr>
                      <th className="py-2 px-3">Row</th>
                      <th className="py-2 px-3">Full Name</th>
                      {entityType === 'students' ? (
                        <>
                          <th className="py-2 px-3">GR #</th>
                          <th className="py-2 px-3">Class</th>
                          <th className="py-2 px-3">Gender</th>
                          <th className="py-2 px-3">DOB</th>
                          <th className="py-2 px-3">Phone</th>
                        </>
                      ) : (
                        <>
                          <th className="py-2 px-3">Designation</th>
                          <th className="py-2 px-3">Email</th>
                          <th className="py-2 px-3">Phone</th>
                          <th className="py-2 px-3">Joining Date</th>
                        </>
                      )}
                      <th className="py-2 px-3">Validation</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E7E0D4]/60 dark:divide-[rgba(255,253,249,0.08)]">
                    {previewRows.map((row) => (
                      <tr key={row.rowNumber} className={row.isValid ? '' : 'bg-rose-50/50 dark:bg-rose-950/20'}>
                        <td className="py-2 px-3 font-mono text-[11px]">#{row.rowNumber}</td>
                        <td className="py-2 px-3 font-semibold">{row.mappedValues.fullName || '—'}</td>
                        {entityType === 'students' ? (
                          <>
                            <td className="py-2 px-3 font-mono">{row.mappedValues.grNumber || '—'}</td>
                            <td className="py-2 px-3">{row.mappedValues.className || '—'}</td>
                            <td className="py-2 px-3">{row.mappedValues.gender || '—'}</td>
                            <td className="py-2 px-3 font-mono text-[11px]">{row.mappedValues.dob || '—'}</td>
                            <td className="py-2 px-3 font-mono text-[11px]">{row.mappedValues.guardianPhone || '0300-0000000'}</td>
                          </>
                        ) : (
                          <>
                            <td className="py-2 px-3">{row.mappedValues.designation || '—'}</td>
                            <td className="py-2 px-3">{row.mappedValues.email || '—'}</td>
                            <td className="py-2 px-3 font-mono text-[11px]">{row.mappedValues.phone || '—'}</td>
                            <td className="py-2 px-3 font-mono text-[11px]">{row.mappedValues.joiningDate || '—'}</td>
                          </>
                        )}
                        <td className="py-2 px-3">
                          {row.isValid ? (
                            <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-300 font-bold">
                              <CheckCircle2 className="w-3.5 h-3.5" /> Valid
                            </span>
                          ) : (
                            <span className="text-rose-700 dark:text-rose-300 font-semibold">
                              {row.errors[0]}
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {invalidValidationRows.length > 0 && (
                <div className="border border-rose-200 dark:border-rose-800 rounded-xl p-3.5 bg-rose-50/50 dark:bg-rose-950/20 space-y-2 max-h-44 overflow-y-auto">
                  <div className="text-xs font-bold text-rose-800 dark:text-rose-200">
                    Validation Error Details ({invalidValidationRows.length} invalid rows will be skipped):
                  </div>
                  <ul className="space-y-1 text-[11px] text-rose-700 dark:text-rose-300">
                    {invalidValidationRows.slice(0, 25).map((r) => (
                      <li key={r.rowNumber}>
                        <strong>Row #{r.rowNumber}:</strong> {r.errors.join(' ')}
                      </li>
                    ))}
                    {invalidValidationRows.length > 25 && (
                      <li className="italic font-semibold">
                        ...and {invalidValidationRows.length - 25} more rows (download full CSV error report).
                      </li>
                    )}
                  </ul>
                </div>
              )}
            </div>
          )}

          {/* STEP 4A: IMPORTING PROGRESS */}
          {step === 'importing' && (
            <div className="py-10 px-4 text-center space-y-4">
              <RefreshCw className="w-10 h-10 text-[#7F1D1D] animate-spin mx-auto" />
              <div className="text-base font-bold text-[#1C1917] dark:text-[#FAF8F5]">
                Importing {progress?.processed || 0}/{progress?.total || 0} records...
              </div>
              <div className="max-w-md mx-auto w-full bg-[#E7E0D4] dark:bg-[#2C1215] h-3 rounded-full overflow-hidden">
                <div
                  className="bg-[#7F1D1D] h-full transition-all duration-300"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
              <p className="text-xs text-[#57534E] dark:text-[#D6CCC2]">
                Writing batched chunks (up to 500 records/batch) to institutional Firestore storage...
              </p>
            </div>
          )}

          {/* STEP 4B: COMPLETION REPORT */}
          {step === 'done' && executionResult && (
            <div className="space-y-4 py-2">
              <div className="p-5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 flex items-start gap-3">
                <ShieldCheck className="w-6 h-6 text-emerald-600 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <h3 className="text-base font-bold text-emerald-900 dark:text-emerald-100">
                    Bulk Import Complete
                  </h3>
                  <p className="text-sm font-semibold text-emerald-800 dark:text-emerald-200">
                    {executionResult.importedCount} records imported successfully,{' '}
                    {executionResult.failedCount} failed.
                  </p>
                  {entityType === 'students' &&
                    Object.keys(executionResult.classCountDeltas).length > 0 && (
                      <p className="text-xs text-emerald-700 dark:text-emerald-300">
                        Class student counts updated automatically across{' '}
                        {Object.keys(executionResult.classCountDeltas).length} class(es).
                      </p>
                    )}
                </div>
              </div>

              {combinedFailedRows.length > 0 && (
                <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 flex flex-wrap items-center justify-between gap-3">
                  <div className="text-xs text-rose-800 dark:text-rose-200">
                    <strong>{combinedFailedRows.length} failed row(s)</strong> were skipped and logged. Download the CSV report with exact error reasons to fix and re-upload.
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDownloadErrorReport()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-700 hover:bg-rose-800 text-white text-xs font-bold shadow-xs cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                    <span>Download Error Report (CSV)</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 bg-[#FAF8F5] dark:bg-[#190D0E] border-t border-[#E7E0D4] dark:border-[rgba(255,253,249,0.12)] flex items-center justify-between gap-3 shrink-0">
          {step === 'upload' && (
            <>
              <span className="text-[11px] text-[#57534E]">Supports CSV, XLSX, and XLS workbooks</span>
              <button
                type="button"
                onClick={handleClose}
                className="px-4 py-2 rounded-xl bg-[#F3EFEA] dark:bg-[#2C1215] text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
            </>
          )}

          {step === 'mapping' && (
            <>
              <button
                type="button"
                onClick={() => resetModal()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#F3EFEA] dark:bg-[#2C1215] text-xs font-semibold cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Choose Another File</span>
              </button>
              <button
                type="button"
                disabled={missingRequiredFields.length > 0}
                onClick={() => setStep('preview')}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#7F1D1D] hover:bg-[#651414] disabled:opacity-45 text-white text-xs font-bold cursor-pointer"
              >
                <span>Preview &amp; Validate Rows</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </>
          )}

          {step === 'preview' && (
            <>
              <button
                type="button"
                onClick={() => setStep('mapping')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#F3EFEA] dark:bg-[#2C1215] text-xs font-semibold cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Adjust Column Mapping</span>
              </button>
              <button
                type="button"
                disabled={validationOutcome.validCount === 0}
                onClick={handleStartImport}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[#7F1D1D] hover:bg-[#651414] disabled:opacity-45 text-white text-xs font-bold shadow-xs cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Start Import ({validationOutcome.validCount} Valid Rows)</span>
              </button>
            </>
          )}

          {step === 'done' && (
            <>
              <button
                type="button"
                onClick={() => resetModal()}
                className="px-3.5 py-2 rounded-xl bg-[#F3EFEA] dark:bg-[#2C1215] text-xs font-semibold cursor-pointer"
              >
                Import Another File
              </button>
              <button
                type="button"
                onClick={handleClose}
                className="px-5 py-2 rounded-xl bg-[#7F1D1D] hover:bg-[#651414] text-white text-xs font-bold cursor-pointer"
              >
                Done
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
