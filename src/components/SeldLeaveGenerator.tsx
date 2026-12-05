import React, { useRef, useState } from 'react';
import { triggerPrintDocument } from '../utils/printDocument';

export const SELD_OFFICIAL_LOGO_URL =
  'https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEhzPcgV4SgADIVC9qDy2i_kveJn_Ur9ZnlZb7j9FLEPc5xCehd0_yKGCYUayAEf43kgNycjJVn95IjY1aCo3BEwt_EBGsSMhNZdvoDfQqBk-cC9k3lf8bUpIOBsgds8MAIcN8bemqvoPVzvjh4Crf0cfUhtl5NaamvFys2rW_l4Amvm2Wnl-bHksIP7Xsg/s1600/126267.jpg';

export const SELD_BLOGGER_LEAVE_TITLES: readonly string[] = [
  '1. Casual Leave',
  '2. Short Leave',
  '3. Emergency Leave',
  '4. Sick Leave',
  '5. Festival / Optional Holiday Leave',
  '6. Compensatory Leave',
  '7. Special Leave (e.g., Hajj/Umrah/Ziyarat)',
  '8. Medical Leave',
  '9. Disability Leave',
  '10. Quarantine Leave',
  '11. Maternity Leave',
  '12. Paternity Leave',
  '13. Family Responsibility / Childcare Leave',
  '14. Rehabilitation / Convalescent Leave',
  '15. Earned Leave',
  '16. Recreation Leave',
  '17. Leave Not Due',
  '18. Leave Preparatory to Retirement',
  '19. Extra-Ordinary Leave',
  '20. Ex-Pakistan Leave',
  '21. Study Leave',
  '22. Study Tour Leave',
  '23. Training Leave',
  '24. Conference / Seminar Leave',
  '25. Examination Leave',
  '26. Sabbatical Leave',
  '27. Special Leave (Iddat / Bereavement)',
  '28. Marriage Leave',
  '29. Court Attendance Leave',
  '30. Voting Leave',
  '31. Deputation Leave',
  '32. Polio Duty Leave / Special Duty Leave',
  '33. Election Duty Leave',
  '34. Census Leave',
  '35. SELECT Project Assessment Day Duty',
  '36. Focal Person Duty',
  '37. Urgent Call from Office',
  '38. Other',
];

export function formatLocalYmd(date: Date = new Date()): string {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export function formatBloggerDate(dStr: string): string {
  if (!dStr) return '-';
  const parts = dStr.split('-');
  if (parts.length !== 3) return dStr;
  return `${parts[2]}-${parts[1]}-${parts[0]}`;
}

export function calculateBloggerService(
  apptDateStr: string,
  refDate: Date = new Date()
): string {
  if (!apptDateStr) return '-';
  const apptDate = new Date(apptDateStr);
  if (Number.isNaN(apptDate.getTime())) return '-';
  if (apptDate > refDate) return '0Y 0M';

  let years = refDate.getFullYear() - apptDate.getFullYear();
  let months = refDate.getMonth() - apptDate.getMonth();
  const days = refDate.getDate() - apptDate.getDate();

  if (days < 0) {
    months--;
  }
  if (months < 0) {
    years--;
    months += 12;
  }
  return `${years}Y ${months}M`;
}

export function calculateBloggerTotalDays(
  fromDateStr: string,
  toDateStr: string
): number {
  const fDate = new Date(fromDateStr);
  const tDate = new Date(toDateStr);
  if (Number.isNaN(fDate.getTime()) || Number.isNaN(tDate.getTime())) {
    return 1;
  }
  const diffTime = tDate.getTime() - fDate.getTime();
  let totalDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;
  if (totalDays < 1) totalDays = 1;
  return totalDays;
}

interface GeneratedProformaData {
  outDate: string;
  outDistrict: string;
  outTaluka: string;
  outUC: string;
  outLocation: string;
  outName: string;
  outPersonnelID: string;
  outInfoRegID: string;
  outStaffID: string;
  outCNIC: string;
  outDesignation: string;
  outStaffType: string;
  outMobile: string;
  outBPS: string;
  outService: string;
  outAppDate: string;
  outSemis: string;
  outSchool: string;
  outTotalDays: number;
  outFromDate: string;
  outToDate: string;
  outPrevTotal: string;
  outPrevAvailed: string;
  outPrevBalance: string;
  selectedLeaveNum: number;
}

const SELD_LEAVE_STYLES = `
  /* Base & Containment */
  #seld-leave-tool {
      width: 100% !important;
      max-width: 100% !important;
      margin: 0 auto;
      padding: 10px;
      font-family: system-ui, -apple-system, sans-serif;
      box-sizing: border-box !important;
      color: #333;
      position: relative;
      --primary-color: #00563B;
      --primary-dark: #00402A;
      --input-border: #cbd5e1;
      color-scheme: light;
  }
  #seld-leave-tool * { box-sizing: border-box !important; }

  /* Form Layout */
  .leave-form-container {
      background: #ffffff;
      color: #333333;
      padding: 18px;
      border-radius: 8px;
      box-shadow: 0 2px 10px rgba(0,0,0,0.08);
      margin-bottom: 25px;
  }
  .form-title {
      color: var(--primary-color);
      text-align: center;
      margin-top: 0;
      margin-bottom: 18px;
      font-size: 20px;
      font-weight: 700;
  }
  .form-section-title {
      font-size: 15px;
      font-weight: 600;
      color: var(--primary-color);
      border-bottom: 2px solid #e2e8f0;
      padding-bottom: 4px;
      margin: 14px 0 10px 0;
  }
  .leave-grid {
      display: grid;
      grid-template-columns: 1fr;
      gap: 10px;
  }
  @media (min-width: 600px) {
      .leave-grid { grid-template-columns: 1fr 1fr; }
      .grid-full { grid-column: span 2; }
      .leave-grid-3 { grid-template-columns: 1fr 1fr 1fr; }
  }
  .form-field {
      display: flex;
      flex-direction: column;
      text-align: left;
  }
  .form-field label {
      font-size: 12px;
      font-weight: 600;
      margin-bottom: 3px;
      color: #475569;
  }
  .form-field input, .form-field select {
      padding: 8px 10px;
      border: 1px solid var(--input-border);
      border-radius: 5px;
      font-size: 13px;
      outline: none;
      color: #1e293b;
      background: #fff;
  }
  .form-field input[readonly] {
      background-color: #f1f5f9;
      cursor: not-allowed;
  }
  .seld-form-error {
      margin-top: 12px;
      padding: 10px 12px;
      border-radius: 6px;
      background-color: #fef2f2;
      border: 1px solid #fecaca;
      color: #991b1b;
      font-size: 13px;
      font-weight: 600;
  }

  /* Action Buttons */
  .tool-btn-group {
      display: flex;
      gap: 10px;
      justify-content: center;
      margin-top: 18px;
      flex-wrap: wrap;
  }
  .btn-action {
      padding: 10px 20px;
      background-color: var(--primary-color);
      color: #ffffff;
      border: none;
      border-radius: 6px;
      cursor: pointer;
      font-weight: 600;
      font-size: 14px;
      transition: background-color 0.2s;
      width: 100%;
  }
  @media (min-width: 600px) { .btn-action { width: auto; min-width: 160px; } }
  .btn-action:hover { background-color: var(--primary-dark); }
  .btn-print-action { background-color: #334155; }
  .btn-print-action:hover { background-color: #1e293b; }

  /* Output Proforma Styling - STRICT SINGLE PAGE & EXACT REPLICA */
  #proforma-output {
      background: #fff;
      padding: 12px 18px;
      border: 1px solid #cbd5e1;
      font-family: Arial, Helvetica, sans-serif;
      color: #000;
      max-width: 780px;
      margin: 0 auto;
      box-sizing: border-box;
      position: relative;
      z-index: 10;
  }

  /* Header Layout */
  .proforma-top-section {
      display: flex;
      align-items: flex-start;
      margin-bottom: 8px;
      position: relative;
  }
  .proforma-logo-left {
      width: 75px;
      height: 75px;
      flex-shrink: 0;
  }
  .proforma-logo-left img {
      width: 75px;
      height: 75px;
      object-fit: contain;
      display: block;
  }
  .proforma-header-right {
      flex-grow: 1;
      padding-left: 10px;
  }
  .proforma-main-titles {
      text-align: center;
      margin-bottom: 8px;
  }
  .proforma-main-titles h2 {
      margin: 0;
      font-size: 14px;
      font-weight: bold;
      letter-spacing: 0.5px;
      color: #000;
      line-height: 1.2;
  }
  .proforma-main-titles h3 {
      margin: 2px 0 0 0;
      font-size: 12.5px;
      font-weight: bold;
      letter-spacing: 0.3px;
      color: #000;
      line-height: 1.2;
  }
  .proforma-dates-meta {
      font-size: 11px;
      color: #000;
      margin-top: 4px;
  }
  .meta-row {
      margin-bottom: 3px;
      display: flex;
      align-items: baseline;
  }
  .meta-line-fill {
      border-bottom: 1px solid #000;
      flex-grow: 1;
      margin-left: 5px;
      padding-left: 6px;
      font-weight: bold;
  }

  .proforma-title-box {
      text-align: center;
      margin: 6px 0 8px 0;
  }
  .proforma-title-box h4 {
      margin: 0;
      font-size: 13px;
      font-weight: bold;
      text-decoration: underline;
      letter-spacing: 0.5px;
      color: #000;
  }
  .proforma-title-box p {
      margin: 2px 0 0 0;
      font-size: 10.5px;
      font-style: italic;
      color: #000;
  }

  /* Table Grid */
  .seld-table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 5px;
      font-size: 10px;
      line-height: 1.2;
      background: #fff;
  }
  .seld-table td, .seld-table th {
      border: 1px solid #000;
      padding: 3px 5px;
      vertical-align: middle;
      color: #000;
  }
  .seld-table th {
      font-weight: bold;
      background: #fdfdfd;
  }
  .field-label {
      font-weight: bold;
      width: 22%;
      background: #fafafa;
  }
  .field-val {
      font-size: 10px;
      font-weight: bold !important;
      color: #000;
  }
  .nature-list {
      display: flex;
      flex-wrap: wrap;
      gap: 1.5px 5px;
      font-size: 8.5px;
      line-height: 1.25;
  }
  .nature-item {
      display: inline-block;
      color: #000;
  }
  .nature-item.selected {
      font-weight: bold;
  }
  .affirmation-text {
      font-size: 9.5px;
      font-weight: bold;
      margin: 3px 0;
      color: #000;
  }
  .sig-table {
      width: 100%;
      border-collapse: collapse;
      margin-top: 2px;
      font-size: 9.5px;
      text-align: center;
      background: #fff;
  }
  .sig-table td {
      border: 1px solid #000;
      padding: 3px;
      vertical-align: top;
      width: 33.33%;
      color: #000;
  }

  /* PRINT SPECIFICS - 1 PAGE FORCED */
  @page {
      size: A4 portrait;
      margin: 5mm;
  }
  @media print {
      html, body {
          background: #ffffff !important;
          margin: 0 !important;
          padding: 0 !important;
          height: auto !important;
          min-height: 0 !important;
          overflow: visible !important;
      }
      body * { visibility: hidden !important; }
      .no-print, header, footer, aside, nav, .comments, .post-title, #comments,
      .app-sidebar, .app-bottom-nav, .app-topbar, .app-footer, .allforu-progress-bar {
          display: none !important;
      }
      .app-shell-viewport, .app-main-wrapper, .app-content-container {
          display: block !important;
          margin: 0 !important;
          padding: 0 !important;
          min-height: 0 !important;
          height: auto !important;
          max-width: 100% !important;
          width: 100% !important;
          overflow: visible !important;
          position: static !important;
      }
      #seld-leave-tool, #proforma-output, #proforma-output * {
          visibility: visible !important;
      }
      #seld-leave-tool {
          padding: 0 !important;
          margin: 0 !important;
          position: static !important;
          width: 100% !important;
      }
      #proforma-output {
          display: block !important;
          border: none !important;
          padding: 0 !important;
          margin: 0 !important;
          width: 100% !important;
          max-width: 100% !important;
          break-inside: avoid !important;
          page-break-inside: avoid !important;
          break-after: avoid !important;
          page-break-after: avoid !important;
      }
  }
`;

export const SeldLeaveGenerator: React.FC = () => {
  const [inDistrict, setInDistrict] = useState('Ghotki');
  const [inTaluka, setInTaluka] = useState('Daharki');
  const [inUC, setInUC] = useState('');
  const [inLocation, setInLocation] = useState('Rural');

  const [inName, setInName] = useState('');
  const [inPersonnelID, setInPersonnelID] = useState('');
  const [inInfoRegID, setInInfoRegID] = useState('');
  const [inStaffID, setInStaffID] = useState('');
  const [inCNIC, setInCNIC] = useState('');
  const [inMobile, setInMobile] = useState('');
  const [inDesignation, setInDesignation] = useState('PST');
  const [inStaffType, setInStaffType] = useState('Teaching');
  const [inBPS, setInBPS] = useState('BPS-14');
  const [inAppDate, setInAppDate] = useState('');
  const [inService, setInService] = useState('');

  const [inSemis, setInSemis] = useState('');
  const [inSchool, setInSchool] = useState('GBHS Detha Bhaya, Ghotki');

  const [inLeaveNature, setInLeaveNature] = useState('1');
  const [inFromDate, setInFromDate] = useState(() => formatLocalYmd(new Date()));
  const [inToDate, setInToDate] = useState(() => formatLocalYmd(new Date()));

  const [inPrevTotal, setInPrevTotal] = useState('25');
  const [inPrevAvailed, setInPrevAvailed] = useState('0');
  const [inPrevBalance, setInPrevBalance] = useState('25');

  const [validationError, setValidationError] = useState<string | null>(null);
  const [appDateErrorBorder, setAppDateErrorBorder] = useState(false);
  const [generatedData, setGeneratedData] = useState<GeneratedProformaData | null>(null);

  const appDateInputRef = useRef<HTMLInputElement | null>(null);
  const proformaOutputRef = useRef<HTMLDivElement | null>(null);

  const handleAppDateChange = (value: string) => {
    setInAppDate(value);
    if (value) {
      setInService(calculateBloggerService(value));
      setAppDateErrorBorder(false);
      setValidationError(null);
    } else {
      setInService('');
    }
  };

  const handleGenerate = () => {
    const name = inName.trim();
    const pId = inPersonnelID.trim();
    const appDateVal = inAppDate;
    const fromDateVal = inFromDate;
    const toDateVal = inToDate;

    if (!name) {
      setValidationError('Please enter Full Name.');
      return;
    }
    if (!pId) {
      setValidationError('Please enter Personnel ID.');
      return;
    }
    if (!appDateVal) {
      setAppDateErrorBorder(true);
      setValidationError('Please select Date of Appointment first.');
      appDateInputRef.current?.focus();
      return;
    }
    if (!fromDateVal || !toDateVal) {
      setValidationError('Please select From and To dates.');
      return;
    }

    setValidationError(null);
    setAppDateErrorBorder(false);

    const totalDays = calculateBloggerTotalDays(fromDateVal, toDateVal);
    const today = new Date();
    const todayStr =
      String(today.getDate()).padStart(2, '0') +
      '-' +
      String(today.getMonth() + 1).padStart(2, '0') +
      '-' +
      today.getFullYear();

    const calculatedServiceStr = calculateBloggerService(appDateVal, today);
    const selectedLeaveNum = parseInt(inLeaveNature, 10) || 1;

    setGeneratedData({
      outDate: todayStr,
      outDistrict: inDistrict || '-',
      outTaluka: inTaluka || '-',
      outUC: inUC.trim() || '-',
      outLocation: inLocation.trim() || '-',
      outName: name,
      outPersonnelID: pId,
      outInfoRegID: inInfoRegID.trim() || '-',
      outStaffID: inStaffID.trim() || '-',
      outCNIC: inCNIC.trim() || '-',
      outDesignation: inDesignation || '-',
      outStaffType: inStaffType || '-',
      outMobile: inMobile.trim() || '-',
      outBPS: inBPS || '-',
      outService: calculatedServiceStr,
      outAppDate: formatBloggerDate(appDateVal),
      outSemis: inSemis.trim() || '-',
      outSchool: inSchool || '-',
      outTotalDays: totalDays,
      outFromDate: formatBloggerDate(fromDateVal),
      outToDate: formatBloggerDate(toDateVal),
      outPrevTotal: inPrevTotal || '-',
      outPrevAvailed: inPrevAvailed || '-',
      outPrevBalance: inPrevBalance || '-',
      selectedLeaveNum,
    });

    setTimeout(() => {
      proformaOutputRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, 30);
  };

  const handlePrint = () => {
    triggerPrintDocument();
  };

  return (
    <>
      <style>{SELD_LEAVE_STYLES}</style>
      <div id="seld-leave-tool">
        {/* FORM GENERATOR SECTION */}
        <div className="leave-form-container no-print">
          <h2 className="form-title">SELD FRAMES Leave Application Generator</h2>

          <div className="form-section-title">School &amp; Administrative Location</div>
          <div className="leave-grid">
            <div className="form-field">
              <label htmlFor="inDistrict">District *</label>
              <input
                type="text"
                id="inDistrict"
                value={inDistrict}
                onChange={(e) => setInDistrict(e.target.value)}
              />
            </div>
            <div className="form-field">
              <label htmlFor="inTaluka">Taluka *</label>
              <input
                type="text"
                id="inTaluka"
                value={inTaluka}
                onChange={(e) => setInTaluka(e.target.value)}
              />
            </div>
            <div className="form-field">
              <label htmlFor="inUC">Union Council (UC)</label>
              <input
                type="text"
                id="inUC"
                placeholder="e.g. UC Detha"
                value={inUC}
                onChange={(e) => setInUC(e.target.value)}
              />
            </div>
            <div className="form-field">
              <label htmlFor="inLocation">School Location</label>
              <input
                type="text"
                id="inLocation"
                placeholder="Rural / Urban"
                value={inLocation}
                onChange={(e) => setInLocation(e.target.value)}
              />
            </div>
          </div>

          <div className="form-section-title">Employee Particulars</div>
          <div className="leave-grid">
            <div className="form-field">
              <label htmlFor="inName">Full Name *</label>
              <input
                type="text"
                id="inName"
                placeholder="Full Name"
                value={inName}
                onChange={(e) => {
                  setInName(e.target.value);
                  if (validationError) setValidationError(null);
                }}
              />
            </div>
            <div className="form-field">
              <label htmlFor="inPersonnelID">Personnel ID *</label>
              <input
                type="text"
                id="inPersonnelID"
                placeholder="8-Digit ID"
                value={inPersonnelID}
                onChange={(e) => {
                  setInPersonnelID(e.target.value);
                  if (validationError) setValidationError(null);
                }}
              />
            </div>
            <div className="form-field">
              <label htmlFor="inInfoRegID">Info Reg ID</label>
              <input
                type="text"
                id="inInfoRegID"
                placeholder="Optional"
                value={inInfoRegID}
                onChange={(e) => setInInfoRegID(e.target.value)}
              />
            </div>
            <div className="form-field">
              <label htmlFor="inStaffID">Staff ID</label>
              <input
                type="text"
                id="inStaffID"
                placeholder="Optional"
                value={inStaffID}
                onChange={(e) => setInStaffID(e.target.value)}
              />
            </div>
            <div className="form-field">
              <label htmlFor="inCNIC">CNIC Number *</label>
              <input
                type="text"
                id="inCNIC"
                placeholder="45102-xxxxxxx-x"
                value={inCNIC}
                onChange={(e) => setInCNIC(e.target.value)}
              />
            </div>
            <div className="form-field">
              <label htmlFor="inMobile">Mobile Number *</label>
              <input
                type="tel"
                id="inMobile"
                placeholder="0300-xxxxxxx"
                value={inMobile}
                onChange={(e) => setInMobile(e.target.value)}
              />
            </div>
            <div className="form-field">
              <label htmlFor="inDesignation">Designation *</label>
              <input
                type="text"
                id="inDesignation"
                value={inDesignation}
                onChange={(e) => setInDesignation(e.target.value)}
              />
            </div>
            <div className="form-field">
              <label htmlFor="inStaffType">Staff Type</label>
              <input
                type="text"
                id="inStaffType"
                value={inStaffType}
                onChange={(e) => setInStaffType(e.target.value)}
              />
            </div>
            <div className="form-field">
              <label htmlFor="inBPS">BPS *</label>
              <input
                type="text"
                id="inBPS"
                value={inBPS}
                onChange={(e) => setInBPS(e.target.value)}
              />
            </div>
            <div className="form-field">
              <label htmlFor="inAppDate">
                Date of Appointment <span style={{ color: 'red' }}>*</span>
              </label>
              <input
                ref={appDateInputRef}
                type="date"
                id="inAppDate"
                value={inAppDate}
                onChange={(e) => handleAppDateChange(e.target.value)}
                style={
                  appDateErrorBorder
                    ? { border: '2px solid #ef4444' }
                    : undefined
                }
              />
            </div>
            <div className="form-field grid-full">
              <label htmlFor="inService">Total Service (Auto Calculated)</label>
              <input
                type="text"
                id="inService"
                placeholder="Auto Calculated from Appointment Date"
                value={inService}
                readOnly
              />
            </div>
          </div>

          <div className="form-section-title">Place of Posting</div>
          <div className="leave-grid">
            <div className="form-field">
              <label htmlFor="inSemis">SEMIS Code *</label>
              <input
                type="text"
                id="inSemis"
                placeholder="SEMIS Code"
                value={inSemis}
                onChange={(e) => setInSemis(e.target.value)}
              />
            </div>
            <div className="form-field">
              <label htmlFor="inSchool">Institution (School Name) *</label>
              <input
                type="text"
                id="inSchool"
                value={inSchool}
                onChange={(e) => setInSchool(e.target.value)}
              />
            </div>
          </div>

          <div className="form-section-title">Leave Request Details (FRAMES)</div>
          <div className="leave-grid">
            <div className="form-field grid-full">
              <label htmlFor="inLeaveNature">Nature of Leave *</label>
              <select
                id="inLeaveNature"
                value={inLeaveNature}
                onChange={(e) => setInLeaveNature(e.target.value)}
              >
                {SELD_BLOGGER_LEAVE_TITLES.map((title, idx) => (
                  <option key={idx + 1} value={String(idx + 1)}>
                    {title}
                  </option>
                ))}
              </select>
            </div>
            <div className="form-field">
              <label htmlFor="inFromDate">From Date *</label>
              <input
                type="date"
                id="inFromDate"
                value={inFromDate}
                onChange={(e) => setInFromDate(e.target.value)}
              />
            </div>
            <div className="form-field">
              <label htmlFor="inToDate">To Date *</label>
              <input
                type="date"
                id="inToDate"
                value={inToDate}
                onChange={(e) => setInToDate(e.target.value)}
              />
            </div>
          </div>

          <div className="form-section-title">Leave Balance / Account Record (Optional)</div>
          <div className="leave-grid leave-grid-3">
            <div className="form-field">
              <label htmlFor="inPrevTotal">Total Allowed</label>
              <input
                type="number"
                id="inPrevTotal"
                value={inPrevTotal}
                onChange={(e) => setInPrevTotal(e.target.value)}
              />
            </div>
            <div className="form-field">
              <label htmlFor="inPrevAvailed">Already Availed</label>
              <input
                type="number"
                id="inPrevAvailed"
                value={inPrevAvailed}
                onChange={(e) => setInPrevAvailed(e.target.value)}
              />
            </div>
            <div className="form-field">
              <label htmlFor="inPrevBalance">Balance</label>
              <input
                type="number"
                id="inPrevBalance"
                value={inPrevBalance}
                onChange={(e) => setInPrevBalance(e.target.value)}
              />
            </div>
          </div>

          {validationError && (
            <div role="alert" className="seld-form-error">
              {validationError}
            </div>
          )}

          <div className="tool-btn-group">
            <button
              type="button"
              className="btn-action"
              id="btnGenerate"
              onClick={handleGenerate}
            >
              Generate Application Proforma
            </button>
            <button
              type="button"
              className="btn-action btn-print-action"
              id="btnPrint"
              style={{ display: generatedData ? 'inline-block' : 'none' }}
              onClick={handlePrint}
            >
              Print / Save PDF
            </button>
          </div>
        </div>

        {/* PROFORMA OUTPUT CONTAINER (SELD OFFICIAL FORMAT) */}
        <div
          ref={proformaOutputRef}
          id="proforma-output"
          style={{ display: generatedData ? 'block' : 'none' }}
        >
          <div className="proforma-top-section">
            <div className="proforma-logo-left">
              <img
                src={SELD_OFFICIAL_LOGO_URL}
                alt="Government of Sindh Logo"
              />
            </div>
            <div className="proforma-header-right">
              <div className="proforma-main-titles">
                <h2>GOVERNMENT OF SINDH</h2>
                <h3>SCHOOL EDUCATION &amp; LITERACY DEPARTMENT</h3>
              </div>
              <div className="proforma-dates-meta">
                <div className="meta-row">
                  <span style={{ fontWeight: 'bold', width: '45px' }}>Dated:</span>
                  <div className="meta-line-fill" id="outDate">
                    {generatedData?.outDate}
                  </div>
                </div>
                <div className="meta-row">
                  <span style={{ fontWeight: 'bold', whiteSpace: 'nowrap' }}>
                    Movement Register/Rawangi/Outward No:
                  </span>
                  <div className="meta-line-fill">&nbsp;</div>
                </div>
              </div>
            </div>
          </div>

          <div className="proforma-title-box">
            <h4>APPLICATION FOR LEAVE</h4>
            <p>(For Non-Gazetted teachers and officials)</p>
          </div>

          {/* Table 1: Location Block */}
          <table className="seld-table">
            <tbody>
              <tr>
                <td style={{ width: '12%', fontWeight: 'bold', background: '#fafafa' }}>
                  District
                </td>
                <td style={{ width: '18%' }} id="outDistrict" className="field-val">
                  {generatedData?.outDistrict}
                </td>
                <td style={{ width: '10%', fontWeight: 'bold', background: '#fafafa' }}>
                  Taluka
                </td>
                <td style={{ width: '15%' }} id="outTaluka" className="field-val">
                  {generatedData?.outTaluka}
                </td>
                <td style={{ width: '15%', fontWeight: 'bold', background: '#fafafa' }}>
                  Union Council
                </td>
                <td style={{ width: '12%' }} id="outUC" className="field-val">
                  {generatedData?.outUC}
                </td>
                <td style={{ width: '10%', fontWeight: 'bold', background: '#fafafa' }}>
                  School Location
                </td>
                <td style={{ width: '8%' }} id="outLocation" className="field-val">
                  {generatedData?.outLocation}
                </td>
              </tr>
            </tbody>
          </table>

          {/* Table 2: Employee Details */}
          <table className="seld-table">
            <tbody>
              <tr>
                <td className="field-label">Full Name</td>
                <td colSpan={3} id="outName" className="field-val">
                  {generatedData?.outName}
                </td>
              </tr>
              <tr>
                <td className="field-label">Personnel ID</td>
                <td colSpan={3} id="outPersonnelID" className="field-val">
                  {generatedData?.outPersonnelID}
                </td>
              </tr>
              <tr>
                <td className="field-label">Info Reg ID</td>
                <td colSpan={3} id="outInfoRegID" className="field-val">
                  {generatedData?.outInfoRegID}
                </td>
              </tr>
              <tr>
                <td className="field-label">Staff ID</td>
                <td colSpan={3} id="outStaffID" className="field-val">
                  {generatedData?.outStaffID}
                </td>
              </tr>
              <tr>
                <td className="field-label">CNIC</td>
                <td colSpan={3} id="outCNIC" className="field-val">
                  {generatedData?.outCNIC}
                </td>
              </tr>
              <tr>
                <td className="field-label">Designation</td>
                <td style={{ width: '38%' }} id="outDesignation" className="field-val">
                  {generatedData?.outDesignation}
                </td>
                <td style={{ width: '15%', fontWeight: 'bold', background: '#fafafa' }}>
                  Staff Type
                </td>
                <td style={{ width: '25%' }} id="outStaffType" className="field-val">
                  {generatedData?.outStaffType}
                </td>
              </tr>
              <tr>
                <td className="field-label">Mobile Number</td>
                <td colSpan={3} id="outMobile" className="field-val">
                  {generatedData?.outMobile}
                </td>
              </tr>
              <tr>
                <td className="field-label">BPS</td>
                <td colSpan={3} id="outBPS" className="field-val">
                  {generatedData?.outBPS}
                </td>
              </tr>
              <tr>
                <td className="field-label">Total Service</td>
                <td style={{ width: '38%' }} id="outService" className="field-val">
                  {generatedData?.outService}
                </td>
                <td
                  style={{
                    width: '15%',
                    fontWeight: 'bold',
                    background: '#fafafa',
                    fontSize: '9px',
                    lineHeight: 1.1,
                  }}
                >
                  Date of
                  <br />
                  Appointment
                </td>
                <td style={{ width: '25%' }} id="outAppDate" className="field-val">
                  {generatedData?.outAppDate}
                </td>
              </tr>
              <tr>
                <td className="field-label">Place of Posting</td>
                <td colSpan={3}>
                  <span style={{ fontWeight: 'bold' }}>SEMIS Code:</span>{' '}
                  <span id="outSemis" className="field-val">
                    {generatedData?.outSemis}
                  </span>{' '}
                  &nbsp;&nbsp;|&nbsp;&nbsp;{' '}
                  <span style={{ fontWeight: 'bold' }}>Institution (School Name):</span>{' '}
                  <span id="outSchool" className="field-val">
                    {generatedData?.outSchool}
                  </span>
                </td>
              </tr>
            </tbody>
          </table>

          {/* Table 3: 38 Nature of Leaves */}
          <table className="seld-table">
            <tbody>
              <tr>
                <td className="field-label" style={{ width: '22%' }}>
                  Nature of Leave
                  <br />
                  <span
                    style={{
                      fontSize: '7.5px',
                      fontWeight: 'normal',
                      fontStyle: 'italic',
                    }}
                  >
                    (Attach Medical Certificate of Medical Leave)
                  </span>
                </td>
                <td colSpan={3}>
                  <div className="nature-list" id="natureListContainer">
                    {generatedData &&
                      SELD_BLOGGER_LEAVE_TITLES.map((title, idx) => {
                        const num = idx + 1;
                        const isSelected = num === generatedData.selectedLeaveNum;
                        return (
                          <React.Fragment key={num}>
                            <span
                              className={`nature-item${isSelected ? ' selected' : ''}`}
                            >
                              {isSelected ? `[☑] ${title}` : `[☐] ${title}`}
                            </span>{' '}
                          </React.Fragment>
                        );
                      })}
                  </div>
                </td>
              </tr>
              <tr>
                <td className="field-label">
                  Leave Applied
                  <br />
                  <span style={{ fontWeight: 'normal', fontSize: '8.5px' }}>
                    Total Days (
                    <span id="outTotalDays" className="field-val">
                      {generatedData?.outTotalDays}
                    </span>
                    )
                  </span>
                </td>
                <td colSpan={3}>
                  <strong>From:</strong>{' '}
                  <span id="outFromDate" className="field-val">
                    {generatedData?.outFromDate}
                  </span>{' '}
                  &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;{' '}
                  <strong>To:</strong>{' '}
                  <span id="outToDate" className="field-val">
                    {generatedData?.outToDate}
                  </span>
                </td>
              </tr>
            </tbody>
          </table>

          {/* Table 4: Record of Previous Leave */}
          <table className="seld-table">
            <tbody>
              <tr>
                <td rowSpan={2} className="field-label" style={{ width: '22%' }}>
                  Record of Previous Leave
                  <br />
                  <span style={{ fontSize: '7px', fontWeight: 'normal' }}>
                    *(1st Jan to 31st Dec)
                    <br />
                    25 Casual Leaves
                  </span>
                </td>
                <th style={{ width: '26%', textAlign: 'center' }}>Total</th>
                <th style={{ width: '26%', textAlign: 'center' }}>Availed</th>
                <th style={{ width: '26%', textAlign: 'center' }}>Balance</th>
              </tr>
              <tr style={{ textAlign: 'center' }}>
                <td id="outPrevTotal" className="field-val">
                  {generatedData?.outPrevTotal}
                </td>
                <td id="outPrevAvailed" className="field-val">
                  {generatedData?.outPrevAvailed}
                </td>
                <td id="outPrevBalance" className="field-val">
                  {generatedData?.outPrevBalance}
                </td>
              </tr>
            </tbody>
          </table>

          <div className="affirmation-text">
            I state on solemn affirmation that I am neither absconder nor habitual absentee.
          </div>

          {/* Table 5: Signatures */}
          <table className="sig-table">
            <tbody>
              <tr>
                <td>
                  <strong>Signature of Applicant</strong>
                  <br />
                  <span style={{ fontSize: '8px' }}>
                    *(Biometric Right Thumb Impression of Applicant)
                  </span>
                </td>
                <td>
                  <strong>Approved By</strong>
                  <br />
                  <span style={{ fontSize: '8px' }}>
                    *(DEO/TEO/Gazetted HM Or Immediate Officer/Senior) With Stamp
                  </span>
                </td>
                <td>
                  <strong>Recommended By</strong>
                  <br />
                  <span style={{ fontSize: '8px' }}>
                    *(In-charge of School) *forwarding Authority With Stamp
                  </span>
                </td>
              </tr>
              <tr style={{ height: '42px' }}>
                <td
                  style={{
                    textAlign: 'left',
                    verticalAlign: 'bottom',
                    paddingBottom: '2px',
                  }}
                >
                  Signature: ________________
                </td>
                <td />
                <td />
              </tr>
              <tr style={{ height: '38px' }}>
                <td
                  style={{
                    textAlign: 'left',
                    verticalAlign: 'bottom',
                    paddingBottom: '2px',
                  }}
                >
                  Right Thumb:
                </td>
                <td />
                <td />
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
};
