/**
 * Unit & Security Tests (Rule 1: TDD & Rule 3: Security Self-Audit)
 * Tests Auth validation, XSS sanitization, brute-force rate limiting,
 * Open Redirect prevention on SSO URLs, and 2026 Salary Calculator edge cases.
 */

import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  validateAuthCredentials,
  sanitizeTextInput,
  checkAuthRateLimit,
  resetAuthRateLimitForTesting,
  diagnoseFirebaseAuthError,
  buildAtlierCvSsoUrl,
  isPortalAccessAllowed,
  shouldTriggerSsoLogoutFromSearch,
  sanitizeReturnPortalOrigin,
  parseIncomingSsoSessionFromSearch,
  DEFAULT_MAIN_PORTAL_URL,
  ATLIER_CV_LIVE_URL,
  UNIFIED_FIREBASE_PROJECT_ID,
  buildSyntheticStudentEmail,
  isSyntheticStudentEmail,
  isGrOrStudentIdInput,
} from './authAndSso';
import { calculateSindhSalary2026 } from '../data/salaryScale2026';
import { determineSmartRoute, hasAdminCapabilities } from './smartRouting';
import { School, UserProfile, ClassFeeStructure, FeeConcessionRule, FeePayment, Student, Exam, StudentExamMarks, DailyClassAttendance, ClassSection } from '../features/sms/types';
import {
  buildApprovedSchoolEmployees,
  validateApprovedSalaryEmployee,
  buildSalaryStructureAuditFeed,
  EMPLOYEE_NOT_FOUND_IN_SCHOOL_ERROR,
} from '../features/sms/utils/payrollCalculations';
import {
  calculateStudentDiscount,
  calculateStudentFeeLedger,
  formatMonthLabel,
  getExpectedClassMonthlyFee,
  getNextMonthKey,
} from '../features/sms/utils/feeCalculations';
import {
  computeAcademicGrade,
  computeStudentExamResult,
  computeClassPositions,
  formatOrdinalPosition,
} from '../features/sms/utils/examCalculations';
import { sanitizeFirestoreData } from './firestoreSanitizer';
import {
  getClassesForSection,
  getFieldExamplesForClass,
  getClassDifficultyProfile,
} from '../data/syllabusPresets';
import {
  DEFAULT_SUBSCRIPTION_PLANS,
  mergeWithDefaultPlans,
  getPlanPriceForCycle,
  createTrialSubscriptionForSchool,
  buildUpdatedSubscription,
  extendSubscriptionDays,
  evaluateSubscriptionStatus,
  evaluatePlanFeatureAccess,
  computeBillingRevenueMetrics,
} from '../features/sms/utils/billingHelpers';
import {
  buildJazzCashSecureHash,
  buildSafepayCheckoutUrl,
  createBillingCheckoutSession,
  createSafepayPaymentSession,
  verifyBillingPaymentSession,
  verifySafepayReturnSignature,
  verifySafepayWebhookSignature,
} from './billingGateway';
import {
  buildDefaultNotificationTemplates,
  mergeWithDefaultNotificationTemplates,
  renderNotificationTemplate,
  normalizePakistaniPhone,
  buildDefaultParentNotificationPreferences,
  resolveChannelsAndContactsForParent,
} from '../features/sms/utils/notificationHelpers';
import { dispatchSingleNotification } from './notificationProvider';
import {
  SERVICE_BOOK_DISCLAIMER,
  calculateQualifyingService,
  calculatePensionEstimate,
  trackTimeScaleGrades,
  calculateLeaveEncashment,
} from './serviceBookLogic';
import {
  computeBalancedMarksDistribution,
  validateSchoolLogoFile,
  validateQuestionPaperRequest,
} from './questionPaperLogic';
import {
  extractReadableApiError,
  parseJsonResponseText,
  parseModelJsonText,
} from './apiResponse';
import {
  normalizeSmsGradeToSyllabusClassName,
  filterSyllabusPresetsForClass,
  extractSyllabusStructureForClass,
  buildSmartSyllabusContextFromLessonPlans,
  buildSmsOfflineFallbackLessonPlan,
  buildSmsOfflineFallbackQuestionPaper,
  filterLessonPlansForRole,
  filterQuestionPapersForRole,
  getAttachedQuestionPapersForExam,
} from '../features/sms/utils/aiIntegrationHelpers';
import { SchoolLessonPlan, SchoolQuestionPaper } from '../features/sms/types';
import {
  isPlaceholderApiKey,
  parseServerEnv,
} from './envConfig';
import { PORTAL_VERSION } from './appVersion';
import { saveFileUniversal } from '../features/cv-builder/lib/mobileFileSaver';
import { triggerPrintDocument } from './printDocument';
import type { ElectronAPI } from '../types/electron';
import { logger, createLogger, isProductionEnvironment } from './logger';
import { computeStudentAttendanceStats as computePortalStudentAttendanceStats } from '../features/sms/utils/portalCalculations';
import {
  computeStudentAttendanceStats as computeAnalyticsStudentAttendanceStats,
  computeStudentMonthFeeStatus,
  computeClassFeeDefaulters,
} from '../features/sms/utils/analyticsHelpers';
import {
  CONTACT_RECEIVER_EMAIL,
  CONTACT_SUCCESS_MESSAGE,
  CONTACT_WHATSAPP_BASE_URL,
  CONTACT_WHATSAPP_DISPLAY,
  CONTACT_WHATSAPP_E164,
  CONTACT_WHATSAPP_NUMBER,
  sanitizeHeaderLine,
  validateContactInquiryPayload,
  buildOnboardingInquiryEmail,
  buildContactInquiryRecord,
  buildWhatsAppContactUrl,
} from './contactInquiry';
import {
  SELD_OFFICIAL_LOGO_URL,
  SELD_BLOGGER_LEAVE_TITLES,
  calculateBloggerService,
  calculateBloggerTotalDays,
  formatBloggerDate,
} from '../components/SeldLeaveGenerator';

async function runAllUnitTests() {
  console.log('=== Running PakEdu & AtlierCV Unit & Security Test Suite ===\n');

  // 1. XSS & Input Sanitization Tests
  {
    const malicious = '<script>alert("xss")</script>Muhammed "Ali" \u0000\u0007';
    const cleaned = sanitizeTextInput(malicious);
    assert.equal(cleaned.includes('<'), false, 'Should strip <');
    assert.equal(cleaned.includes('>'), false, 'Should strip >');
    assert.equal(cleaned.includes('"'), false, 'Should strip quotes');
    assert.equal(cleaned.includes('\u0000'), false, 'Should strip null bytes');
    assert.equal(sanitizeTextInput(null), '', 'Should handle null input safely');
    assert.equal(sanitizeTextInput(undefined), '', 'Should handle undefined input safely');
    console.log('✅ PASS: XSS & Null-Byte Sanitization Tests');
  }

  // 2. Auth Credential Validation Edge Cases
  {
    const nullEmail = validateAuthCredentials({ mode: 'signin', email: null, password: 'secretPassword' });
    assert.equal(nullEmail.valid, false);

    const badEmail = validateAuthCredentials({ mode: 'signin', email: 'not-an-email', password: 'secretPassword' });
    assert.equal(badEmail.valid, false);

    const shortPassSignup = validateAuthCredentials({
      mode: 'signup',
      email: 'teacher@seld.gos.pk',
      password: '123',
      displayName: 'Ustad Ahmed',
    });
    assert.equal(shortPassSignup.valid, false);

    const missingNameSignup = validateAuthCredentials({
      mode: 'signup',
      email: 'teacher@seld.gos.pk',
      password: 'securePassword123',
      displayName: ' ',
    });
    assert.equal(missingNameSignup.valid, false);

    const validSignup = validateAuthCredentials({
      mode: 'signup',
      email: '  Teacher@SELD.gos.pk ',
      password: 'securePassword123',
      displayName: '<b>Ahmed Khan</b>',
    });
    assert.equal(validSignup.valid, true);
    assert.equal(validSignup.sanitizedEmail, 'teacher@seld.gos.pk');
    assert.equal(validSignup.sanitizedDisplayName, 'bAhmed Khan/b');
    console.log('✅ PASS: Auth Credential Validation & Edge Case Tests');
  }

  // 3. Brute-Force Rate Limiter Tests
  {
    resetAuthRateLimitForTesting();
    const baseTime = 1_700_000_000_000;
    for (let i = 0; i < 6; i++) {
      const res = checkAuthRateLimit(baseTime + i * 100);
      assert.equal(res.allowed, true, `Attempt ${i + 1} should be allowed`);
    }
    const blocked = checkAuthRateLimit(baseTime + 1000);
    assert.equal(blocked.allowed, false, '7th rapid attempt within 60s must be blocked');
    assert.equal(blocked.retryAfterSeconds > 0, true);

    // After 61 seconds, window resets
    const afterWindow = checkAuthRateLimit(baseTime + 61_000);
    assert.equal(afterWindow.allowed, true, 'Attempt after 60s window must be allowed');
    resetAuthRateLimitForTesting();
    console.log('✅ PASS: Brute-Force Login Rate Limiter Tests');
  }

  // 4. Open-Redirect & SSO URL Security Tests
  {
    const evilRedirect = buildAtlierCvSsoUrl({
      targetBaseUrl: 'https://evil-phishing-site.example.com/steal-token',
      user: { uid: 'uid_123', email: 'teacher@seld.gos.pk', displayName: 'Sanaullah' },
    });
    assert.equal(
      evilRedirect.startsWith(ATLIER_CV_LIVE_URL),
      true,
      'Untrusted domain must fallback to official AtlierCV URL'
    );

    const javascriptProtocol = buildAtlierCvSsoUrl({
      targetBaseUrl: 'javascript:alert(1)',
      user: { uid: 'uid_123', email: 'teacher@seld.gos.pk', displayName: 'Sanaullah' },
    });
    assert.equal(
      javascriptProtocol.startsWith(ATLIER_CV_LIVE_URL),
      true,
      'javascript: URI must be blocked and fallback to official AtlierCV URL'
    );

    const validSsoUrl = new URL(
      buildAtlierCvSsoUrl({
        user: { uid: 'user_99', email: 'faru@allfaru.dpdns.org', displayName: 'Allforu Teacher' },
        templateHint: 'executive-ats',
        portalOrigin: DEFAULT_MAIN_PORTAL_URL,
      })
    );
    assert.equal(validSsoUrl.hostname, 'atlier-cv.vercel.app');
    assert.equal(validSsoUrl.searchParams.get('firebase_project'), UNIFIED_FIREBASE_PROJECT_ID);
    assert.equal(validSsoUrl.searchParams.get('sso_email'), 'faru@allfaru.dpdns.org');
    assert.equal(validSsoUrl.searchParams.get('template'), 'executive-ats');
    assert.equal(validSsoUrl.searchParams.get('portal_url'), DEFAULT_MAIN_PORTAL_URL);
    assert.equal(
      validSsoUrl.searchParams.get('logout_redirect'),
      `${DEFAULT_MAIN_PORTAL_URL}/?sso_logout=1`
    );
    console.log('✅ PASS: Open-Redirect Prevention & Cross-Platform SSO URL Builder Tests');
  }

  // 5. Firebase Auth Error Diagnostics Tests
  {
    const unauthDiag = diagnoseFirebaseAuthError(
      { code: 'auth/unauthorized-domain', message: 'Firebase: Error (auth/unauthorized-domain).' },
      'preview.run.app'
    );
    assert.equal(unauthDiag.isUnauthorizedDomain, true);
    assert.equal(unauthDiag.shouldOfferDemoFallback, true);

    const disabledDiag = diagnoseFirebaseAuthError(
      new Error('Firebase: Error (auth/operation-not-allowed).')
    );
    assert.equal(disabledDiag.isProviderDisabled, true);
    assert.equal(disabledDiag.shouldOfferDemoFallback, true);
    console.log('✅ PASS: Firebase Auth Error Diagnostics & Fallback Tests');
  }

  // 6. 2026 Salary Calculator Integration & Boundary Edge Cases
  {
    // BPS-14 Stage 5 (Primary/JEST Teacher scale)
    const bps14 = calculateSindhSalary2026(14, 5);
    assert.equal(bps14.bpsRow.bps, 14);
    assert.equal(bps14.adhoc2023RatePercent, 35);
    assert.equal(bps14.differential2026 > 0, true, 'BPS 1-16 receives 2% Differential Allowance 2026');
    assert.equal(bps14.netSalary, bps14.grossSalary - bps14.totalDeductions);

    // BPS-17 Stage 0 (Gazetted Officer / Subject Specialist)
    const bps17 = calculateSindhSalary2026(17, 0);
    assert.equal(bps17.adhoc2023RatePercent, 30);
    assert.equal(bps17.differential2026, 0, 'BPS 17-22 gets 0 Differential Allowance 2026');

    // Out-of-range inputs (e.g. negative stage or invalid BPS)
    const clamped = calculateSindhSalary2026(999, -10, -500);
    assert.equal(clamped.bpsRow.bps, 14, 'Invalid BPS falls back to default BPS-14 teacher scale safely');
    assert.equal(Number.isFinite(clamped.netSalary), true);
    console.log('✅ PASS: Sindh Government Salary Calculator 2026 Boundary & Math Tests');
  }

  // 7. Mandatory Login Gate & Bi-Directional Cross-App SSO / Logout Tests
  {
    const unauthState = isPortalAccessAllowed({
      currentUser: null,
      demoSession: null,
      authInitializing: false,
    });
    assert.equal(unauthState.allowed, false, 'Unauthenticated user must NOT be allowed into portal');
    assert.equal(unauthState.mustShowLoginGate, true, 'Mandatory login gate must be shown');

    const initState = isPortalAccessAllowed({
      currentUser: null,
      demoSession: null,
      authInitializing: true,
    });
    assert.equal(initState.allowed, false);
    assert.equal(initState.isInitializing, true);

    const authedState = isPortalAccessAllowed({
      currentUser: { uid: 'u1', email: 'teacher@seld.gos.pk' },
      demoSession: null,
      authInitializing: false,
    });
    assert.equal(authedState.allowed, true, 'Authenticated user is allowed into portal');
    assert.equal(authedState.mustShowLoginGate, false);

    assert.equal(shouldTriggerSsoLogoutFromSearch('?sso_logout=1'), true);
    assert.equal(shouldTriggerSsoLogoutFromSearch('?logged_out=true'), true);
    assert.equal(shouldTriggerSsoLogoutFromSearch('?tab=atlier'), false);
    assert.equal(sanitizeReturnPortalOrigin('javascript:alert(1)'), DEFAULT_MAIN_PORTAL_URL);

    const parsedIncoming = parseIncomingSsoSessionFromSearch(
      '?sso_email=ZulqarnainShah25%40gmail.com&sso_name=Zulqarnain+Shah&sso_uid=uid_786'
    );
    assert.equal(parsedIncoming, null, 'Unauthenticated ?sso_email query param must return null');
    console.log('✅ PASS: Mandatory Login Gate & Bi-Directional Cross-Platform Logout/SSO Tests');
  }

  // 8. Section-to-Class Filtering, Blank Field Examples, Class/Board Difficulty Calibration & Sidebar Blog Removal Tests
  {
    assert.deepEqual(getClassesForSection('Primary'), [
      'KG',
      'Class 1',
      'Class 2',
      'Class 3',
      'Class 4',
      'Class 5',
    ]);
    assert.deepEqual(getClassesForSection('Middle'), ['Class 6', 'Class 7', 'Class 8']);
    assert.deepEqual(getClassesForSection('Secondary'), ['Class 9', 'Class 10']);
    assert.deepEqual(getClassesForSection('Higher Secondary'), ['Class 11', 'Class 12']);

    const secExamples = getFieldExamplesForClass('Secondary', 'Class 9', 'Sindh STBB');
    assert.equal(secExamples.subjectPlaceholder.includes('Example:'), true);
    assert.equal(secExamples.chapterPlaceholder.includes('Example:'), true);
    assert.equal(secExamples.topicPlaceholder.includes('Example:'), true);

    const kgProfile = getClassDifficultyProfile('Sindh STBB', 'Primary', 'KG', 'Sindhi');
    assert.equal(kgProfile.cognitiveLevel.includes('Early Childhood'), true);
    assert.equal(kgProfile.boardStandard.includes('Sindh Textbook Board'), true);
    assert.equal(kgProfile.languageNote.includes('Sindhi'), true);

    const ptb12Profile = getClassDifficultyProfile('Punjab PTB', 'Higher Secondary', 'Class 12', 'Physics');
    assert.equal(ptb12Profile.cognitiveLevel.includes('Higher Secondary'), true);
    assert.equal(ptb12Profile.boardStandard.includes('Punjab Curriculum & Textbook Board'), true);

    const appTsxSource = fs.readFileSync(path.resolve(process.cwd(), 'src/App.tsx'), 'utf-8');
    assert.equal(
      appTsxSource.includes('Official Blog'),
      false,
      'App.tsx sidebar must not contain the Allfaru/Allforu Official Blog button'
    );
    assert.equal(
      appTsxSource.includes('ALLFORU_BLOG_URL'),
      false,
      'App.tsx must not render ALLFORU_BLOG_URL navigation links'
    );
    console.log('✅ PASS: Section-to-Class Filtering, Blank Field Examples, Board/Class Difficulty & Sidebar Blog Removal Tests');
  }

  // 9. Service Book Calculator (Qualifying Service, Pension, Time Scale, Leave Encashment & Disclaimer)
  {
    assert.equal(
      SERVICE_BOOK_DISCLAIMER,
      'This is an estimation tool for personal planning. It is not an official legal document. Final benefits depend on verified Service Book entries and Sindh Finance Department rules.'
    );

    // 6-month rounding rule test
    const fiveMonths = calculateQualifyingService({
      appointmentDate: '2010-01-01',
      retirementDate: '2020-06-20', // 10y 5m 19d -> 10 yrs
    });
    assert.equal(fiveMonths.valid, true);
    assert.equal(fiveMonths.roundedUpBySixMonthRule, false);
    assert.equal(fiveMonths.qualifyingYearsCapped, 10);

    const sixMonths = calculateQualifyingService({
      appointmentDate: '2010-01-01',
      retirementDate: '2020-07-01', // 10y 6m 0d -> 11 yrs
    });
    assert.equal(sixMonths.valid, true);
    assert.equal(sixMonths.roundedUpBySixMonthRule, true);
    assert.equal(sixMonths.qualifyingYearsCapped, 11);

    // Maximum 30 years cap test
    const over30 = calculateQualifyingService({
      appointmentDate: '1990-01-01',
      retirementDate: '2025-01-01',
      previousServiceYears: 2,
    });
    assert.equal(over30.isCappedAt30, true);
    assert.equal(over30.qualifyingYearsCapped, 30);

    // Invalid date order boundary
    const invalidDates = calculateQualifyingService({
      appointmentDate: '2025-01-01',
      retirementDate: '2020-01-01',
    });
    assert.equal(invalidDates.valid, false);

    // Pension Estimator formula + 35% commutation cap + 30 years cap
    const pension = calculatePensionEstimate({
      pensionableEmoluments: 100_000,
      qualifyingYears: 40, // clamped to 30
      commutationPercent: 50, // clamped to 35%
      ageNextBirthday: 60, // factor 12.3719
    });
    assert.equal(pension.effectiveQualifyingYears, 30);
    assert.equal(pension.effectiveCommutationPercent, 35);
    assert.equal(pension.grossMonthlyPension, 70_000); // (100000 * 30 * 7)/300 = 70000
    assert.equal(pension.commutedMonthlyPortion, 24_500);
    assert.equal(pension.netMonthlyPension, 45_500);
    assert.equal(pension.commutationLumpSum, Math.round(24_500 * 12 * 12.3719));

    // Time Scale Tracker (JEST BS-14 -> 9y BS-15, 14y BS-16; HST BS-15 -> 9y BS-17)
    const jestMilestones = trackTimeScaleGrades(
      'jest-bs14',
      '2018-09-01',
      '2045-01-01',
      '2026-11-18'
    );
    assert.equal(jestMilestones[0].targetBps, 15);
    assert.equal(jestMilestones[0].dueDate, '2027-09-01');
    assert.equal(jestMilestones[1].targetBps, 16);
    assert.equal(jestMilestones[1].dueDate, '2032-09-01');

    const hstMilestones = trackTimeScaleGrades(
      'hst-bs15',
      '2015-01-01',
      '2040-01-01',
      '2026-11-18'
    );
    assert.equal(hstMilestones[0].targetBps, 17);
    assert.equal(hstMilestones[0].status, 'achieved');

    // Leave Encashment (365 days cap)
    const encashment = calculateLeaveEncashment({
      reckonableMonthlyPay: 80_000,
      earnedLeaveDays: 500, // clamped to 365
    });
    assert.equal(encashment.cappedDays, 365);
    assert.equal(encashment.estimatedAmount, 80_000 * 12);
    console.log('✅ PASS: Service Book Calculator Math, Caps, Time Scale & Disclaimer Tests');
  }

  // 10. AI Question Paper Maker Balancing, Input Validation, Logo Security & Version Tests
  {
    for (const total of [10, 25, 50, 75, 100, 120, 150, 200]) {
      const dist = computeBalancedMarksDistribution(total);
      assert.equal(
        dist.mcqTotalMarks + dist.shortTotalMarks + dist.longTotalMarks,
        dist.totalMarks,
        `Marks distribution must strictly sum to ${total}`
      );
      assert.equal(dist.mcqCount >= 2, true);
      assert.equal(dist.shortQuestionsRequired >= 1, true);
      assert.equal(dist.longQuestionsRequired >= 1, true);
    }

    // Security audit: block SVG script-bearing upload and oversized logos
    const svgUpload = validateSchoolLogoFile({ type: 'image/svg+xml', size: 2048 });
    assert.equal(svgUpload.valid, false, 'SVG must be rejected to prevent SVG XSS');
    const hugeUpload = validateSchoolLogoFile({ type: 'image/png', size: 5 * 1024 * 1024 });
    assert.equal(hugeUpload.valid, false, 'Oversized logo (>1.5MB) must be rejected');
    const validPng = validateSchoolLogoFile({ type: 'image/png', size: 120_000 });
    assert.equal(validPng.valid, true);

    const badPaper = validateQuestionPaperRequest({
      className: 'Class 9',
      subject: 'Physics',
      totalMarks: 500,
      syllabusCovered: 'Kinematics',
    });
    assert.equal(badPaper.valid, false);

    const goodPaper = validateQuestionPaperRequest({
      className: 'Class 10',
      subject: '<script>Chemistry</script>',
      difficulty: 'Hard',
      totalMarks: 75,
      language: 'Sindhi',
      syllabusCovered: 'Acids, Bases and Salts',
    });
    assert.equal(goodPaper.valid, true);
    assert.equal(goodPaper.sanitized?.subject.includes('<'), false);
    assert.equal(goodPaper.sanitized?.language, 'Sindhi');
    assert.equal(PORTAL_VERSION, '1.0.6');
    console.log('✅ PASS: Question Paper Marks Balancing, Logo XSS/Size Validation & v1.0.6 Tests');
  }

  // 11. Safe JSON/HTML Response Guard, Markdown JSON Parsing & Gemini Error Resilience Tests
  {
    // Reproduces the exact bug reported: `Unexpected token '<', "<!doctype "... is not valid JSON`
    const htmlFallback = parseJsonResponseText(
      '<!doctype html><html><body>Not JSON</body></html>',
      200,
      'text/html; charset=utf-8'
    );
    assert.equal(htmlFallback.ok, false);
    assert.equal(htmlFallback.isHtml, true);
    assert.equal(htmlFallback.error?.includes('HTML'), true);

    const html502 = parseJsonResponseText(
      '<!DOCTYPE html><html><title>502 Bad Gateway</title></html>',
      502,
      'text/html'
    );
    assert.equal(html502.ok, false);
    assert.equal(html502.isHtml, true);
    assert.equal(html502.error?.includes('502'), true);

    const validJson = parseJsonResponseText<{ ok: boolean }>(
      '{"ok":true}',
      200,
      'application/json'
    );
    assert.equal(validJson.ok, true);
    assert.equal(validJson.data?.ok, true);

    const emptyBody = parseJsonResponseText('', 500, 'application/json');
    assert.equal(emptyBody.ok, false);

    // Markdown fenced JSON stripping from LLM responses
    const fenced = parseModelJsonText<{ paperTitle: string }>(
      '```json\n{"paperTitle":"Class 9 Science"}\n```'
    );
    assert.equal(fenced.paperTitle, 'Class 9 Science');

    // Clean Gemini nested error extraction
    const spike503 = extractReadableApiError(
      new Error(
        '{"error":{"code":503,"message":"This model is currently experiencing high demand.","status":"UNAVAILABLE"}}'
      )
    );
    assert.equal(spike503.status, 503);
    assert.equal(spike503.isTransient, true);
    assert.equal(spike503.message.includes('high demand'), true);

    const auth403 = extractReadableApiError(
      new Error('{"error":{"code":403,"message":"API_KEY_INVALID","status":"PERMISSION_DENIED"}}')
    );
    assert.equal(auth403.status, 403);
    assert.equal(auth403.isTransient, false);
    assert.equal(auth403.message.includes('Settings > Secrets'), true);

    // Integration guard: verify server.ts protects /api/* from Vite/SPA HTML fallback
    const serverTsSource = fs.readFileSync(path.resolve(process.cwd(), 'server.ts'), 'utf-8');
    assert.equal(
      serverTsSource.includes("app.all('/api/*'"),
      true,
      'server.ts must include a strict JSON 404 guard for unmatched /api/* routes'
    );
    assert.equal(
      serverTsSource.includes('generateStructuredJsonWithRetry'),
      true,
      'server.ts must use retry + fallback helper for transient Gemini 503 spikes'
    );
    console.log('✅ PASS: Safe JSON/HTML Fallback Guard, Model Retry & Error Extraction Tests');
  }

  // 12. Environment Configuration (.env / .env.example) & Secret Leakage Security Audit Tests
  {
    assert.equal(isPlaceholderApiKey(''), true);
    assert.equal(isPlaceholderApiKey('MY_GEMINI_API_KEY'), true);
    assert.equal(isPlaceholderApiKey('YOUR_GEMINI_API_KEY_HERE'), true);
    assert.equal(isPlaceholderApiKey('AIzaSyExampleRealLookingKey123456'), false);

    // Rejects deprecated or injected model names and clamps numeric bounds
    const envParsed = parseServerEnv({
      GEMINI_API_KEY: 'YOUR_GEMINI_API_KEY_HERE',
      GEMINI_PRIMARY_MODEL: 'gemini-1.5-flash', // deprecated -> must fall back to allowlist
      GEMINI_FALLBACK_MODEL: 'malicious-model',
      API_RATE_LIMIT_PER_MINUTE: '999999', // must clamp to 500
      API_CACHE_TTL_MINUTES: '-5', // must clamp to 1
    });
    assert.equal(envParsed.hasValidGeminiApiKey, false);
    assert.equal(envParsed.primaryModel, 'gemini-4-hydrogen');
    assert.equal(envParsed.fallbackModel, 'gemini-3.1-flash-lite');
    assert.equal(envParsed.rateLimitPerMinute, 500);
    assert.equal(envParsed.cacheTtlMs, 60_000);

    // Verify .gitignore ignores .env* and .env/.env.example exist with zero leaked live API keys
    const gitignore = fs.readFileSync(path.resolve(process.cwd(), '.gitignore'), 'utf-8');
    const envExample = fs.readFileSync(path.resolve(process.cwd(), '.env.example'), 'utf-8');
    const isCiEnv = process.env.CI === 'true';
    const dotEnvPath = path.resolve(process.cwd(), '.env');
    let dotEnv: string | null = null;
    if (!isCiEnv) {
      try {
        if (fs.existsSync(dotEnvPath)) {
          dotEnv = fs.readFileSync(dotEnvPath, 'utf-8');
        }
      } catch {
        dotEnv = null;
      }
    }

    assert.equal(gitignore.includes('.env'), true, '.gitignore must protect .env files from Git commits');
    assert.equal(envExample.includes('GEMINI_API_KEY='), true);
    assert.equal(envExample.includes('VITE_GEMINI_API_KEY'), false, '.env.example must NOT expose client VITE_GEMINI_API_KEY');
    assert.equal(
      /AIza[0-9A-Za-z_-]{20,}/.test(envExample),
      false,
      '.env.example must never contain a real Google/Gemini API key'
    );
    assert.equal(
      /AQ\.[0-9A-Za-z_-]{20,}/.test(envExample),
      false,
      '.env.example must never contain a real Gemini API key'
    );
    if (dotEnv !== null) {
      assert.equal(dotEnv.includes('GEMINI_API_KEY='), true);
      assert.equal(dotEnv.includes('VITE_GEMINI_API_KEY'), false, '.env must NOT contain client VITE_GEMINI_API_KEY');
      assert.equal(
        /AQ\.[0-9A-Za-z_-]{20,}/.test(dotEnv),
        false,
        '.env must never contain a hardcoded leaked key'
      );
    }
    console.log('✅ PASS: Environment Config Validation, Model Allowlist & Secret Leakage Security Audit Tests');
  }

  // 13. Automatic Smart Login Routing System Tests (All 4 Account Types + Pending)
  {
    const mockActiveSchool: School = {
      id: 'sch_403020101',
      name: 'Govt. Comprehensive High School Latifabad',
      semisCode: '403020101',
      board: 'Sindh STBB',
      district: 'Hyderabad',
      taluka: 'Latifabad',
      adminUids: ['uid_admin_01'],
      activeAcademicYear: '2025-2026',
      status: 'active',
      primaryAdminType: 'principal',
      primaryAdminName: 'Muhammad Farooq',
      primaryAdminEmail: 'admin@pakedu.com',
    };

    const mockSuspendedSchool: School = {
      ...mockActiveSchool,
      id: 'sch_suspended_01',
      semisCode: '403020999',
      status: 'suspended',
    };

    const schoolDirectory = [mockActiveSchool, mockSuspendedSchool];

    // Case A: Super Admin Account via Verified Custom Claims
    const superAdminByClaim = determineSmartRoute(
      { email: 'superadmin@domain.com', uid: 'super_uid_1' },
      null,
      schoolDirectory,
      { superAdmin: true }
    );
    assert.equal(superAdminByClaim.targetTool, 'super-admin');
    assert.equal(superAdminByClaim.role, 'super-admin');

    // Case A2: Plain email (even owner@pakedu.com) without claims or profile must NOT get Super Admin
    const unverifiedEmailRoute = determineSmartRoute(
      { email: 'owner@pakedu.com', uid: 'attacker_uid' },
      null,
      schoolDirectory,
      null
    );
    assert.equal(unverifiedEmailRoute.targetTool, 'dashboard');
    assert.equal(unverifiedEmailRoute.role, 'teacher');

    const superAdminByProfile = determineSmartRoute(
      { email: 'delegate@pakedu.com', uid: 'super_uid_2' },
      {
        uid: 'super_uid_2',
        email: 'delegate@pakedu.com',
        fullName: 'Super Delegate',
        role: 'super-admin',
        isSuperAdmin: true,
        status: 'active',
        assignedClassIds: [],
      },
      schoolDirectory
    );
    assert.equal(superAdminByProfile.targetTool, 'super-admin');
    assert.equal(superAdminByProfile.role, 'super-admin');

    // Case B: Pending Approval (Admin or Teacher)
    const pendingAdmin = determineSmartRoute(
      { email: 'pending.admin@gmail.com', uid: 'admin_req_1' },
      {
        uid: 'admin_req_1',
        email: 'pending.admin@gmail.com',
        fullName: 'Applicant Principal',
        role: 'admin',
        schoolId: 'sch_pending_01',
        schoolName: 'Govt. New School',
        status: 'pending',
        assignedClassIds: [],
      },
      schoolDirectory
    );
    assert.equal(pendingAdmin.targetTool, 'sms-onboarding');
    assert.equal(pendingAdmin.role, 'admin');

    const pendingTeacher = determineSmartRoute(
      { email: 'pending.teacher@gmail.com', uid: 'teacher_req_1' },
      {
        uid: 'teacher_req_1',
        email: 'pending.teacher@gmail.com',
        fullName: 'Applicant Teacher',
        role: 'teacher',
        schoolId: mockActiveSchool.id,
        schoolName: mockActiveSchool.name,
        status: 'pending',
        assignedClassIds: [],
      },
      schoolDirectory
    );
    assert.equal(pendingTeacher.targetTool, 'sms-onboarding');
    assert.equal(pendingTeacher.role, 'teacher');

    // Case C: Verified School Admin
    const verifiedAdmin = determineSmartRoute(
      { email: 'admin@pakedu.com', uid: 'uid_admin_01' },
      {
        uid: 'uid_admin_01',
        email: 'admin@pakedu.com',
        fullName: 'Muhammad Farooq',
        role: 'admin',
        schoolId: mockActiveSchool.id,
        schoolName: mockActiveSchool.name,
        status: 'active',
        assignedClassIds: [],
      },
      schoolDirectory
    );
    assert.equal(verifiedAdmin.targetTool, 'sms-dashboard');
    assert.equal(verifiedAdmin.role, 'admin');

    // Case C2: School Admin with suspended school -> must go to onboarding
    const suspendedAdmin = determineSmartRoute(
      { email: 'suspended@pakedu.com', uid: 'uid_admin_sus' },
      {
        uid: 'uid_admin_sus',
        email: 'suspended@pakedu.com',
        fullName: 'Suspended Admin',
        role: 'admin',
        schoolId: mockSuspendedSchool.id,
        schoolName: mockSuspendedSchool.name,
        status: 'active',
        assignedClassIds: [],
      },
      schoolDirectory
    );
    assert.equal(suspendedAdmin.targetTool, 'sms-onboarding');

    // Case D: Verified Teacher
    const verifiedTeacher = determineSmartRoute(
      { email: 'teacher@seld.gos.pk', uid: 'uid_teacher_01' },
      {
        uid: 'uid_teacher_01',
        email: 'teacher@seld.gos.pk',
        fullName: 'Ms. Shabana Parveen',
        role: 'teacher',
        schoolId: mockActiveSchool.id,
        schoolName: mockActiveSchool.name,
        status: 'active',
        assignedClassIds: ['cls_9_a'],
      },
      schoolDirectory
    );
    assert.equal(verifiedTeacher.targetTool, 'sms-dashboard');
    assert.equal(verifiedTeacher.role, 'teacher');

    // Case E: General Public User (No schoolId or unaffiliated)
    const generalUserWithProfile = determineSmartRoute(
      { email: 'freelancer@gmail.com', uid: 'gen_uid_1' },
      {
        uid: 'gen_uid_1',
        email: 'freelancer@gmail.com',
        fullName: 'General Educator',
        role: 'teacher',
        status: 'none',
        assignedClassIds: [],
      },
      schoolDirectory
    );
    assert.equal(generalUserWithProfile.targetTool, 'dashboard');
    assert.equal(generalUserWithProfile.role, 'teacher');

    const generalUserWithoutProfile = determineSmartRoute(
      { email: 'user@example.com', uid: 'gen_uid_2' },
      null,
      schoolDirectory
    );
    assert.equal(generalUserWithoutProfile.targetTool, 'dashboard');
    assert.equal(generalUserWithoutProfile.role, 'teacher');

    // Case F: User with Admin / Principal capabilities (Waleed Shah, Principal role, Designation)
    // 1. Waleed Shah specifically must route to School Admin Dashboard
    const waleedShahUser = { email: 'waleedshah1@gmail.com', uid: 'uid_waleed_shah' };
    const waleedShahProfile: UserProfile = {
      uid: 'uid_waleed_shah',
      email: 'waleedshah1@gmail.com',
      fullName: 'Waleed Shah',
      role: 'principal',
      designation: 'Principal',
      status: 'active',
      assignedClassIds: [],
    };
    assert.equal(hasAdminCapabilities(waleedShahUser, waleedShahProfile, schoolDirectory), true);

    const waleedShahRoute = determineSmartRoute(waleedShahUser, waleedShahProfile, schoolDirectory);
    assert.equal(waleedShahRoute.targetTool, 'sms-dashboard');
    assert.equal(waleedShahRoute.role, 'admin');

    // 2. Generic Principal with designation 'Headmaster' or role 'principal'
    const principalProfile: UserProfile = {
      uid: 'uid_principal_2',
      email: 'headmaster@school.edu.pk',
      fullName: 'Ghulam Rasool',
      role: 'principal',
      designation: 'Headmaster (BPS-18)',
      status: 'active',
      assignedClassIds: [],
    };
    assert.equal(hasAdminCapabilities(null, principalProfile, schoolDirectory), true);
    const principalRoute = determineSmartRoute({ email: principalProfile.email, uid: principalProfile.uid }, principalProfile, schoolDirectory);
    assert.equal(principalRoute.targetTool, 'sms-dashboard');
    assert.equal(principalRoute.role, 'admin');

    // 3. User affiliated as school administrator in school.adminUids
    const schoolAdminUser = { email: 'inst.admin@district.gov.pk', uid: 'uid_inst_admin' };
    const schoolWithAdmin: School = {
      ...mockActiveSchool,
      adminUids: ['uid_inst_admin'],
    };
    assert.equal(hasAdminCapabilities(schoolAdminUser, null, [schoolWithAdmin]), true);
    const instAdminRoute = determineSmartRoute(schoolAdminUser, null, [schoolWithAdmin]);
    assert.equal(instAdminRoute.targetTool, 'sms-dashboard');
    assert.equal(instAdminRoute.role, 'admin');

    // 4. Regular teacher must NOT have admin capabilities
    assert.equal(hasAdminCapabilities({ email: 'teacher@school.edu' }, {
      uid: 't_1',
      email: 'teacher@school.edu',
      fullName: 'Regular Teacher',
      role: 'teacher',
      status: 'active',
      assignedClassIds: [],
    }, schoolDirectory), false);

    // 5. Custom claims superAdmin gives admin capabilities; plain email does not
    assert.equal(hasAdminCapabilities({ email: 'any.super@domain.com' }, null, null, { superAdmin: true }), true);
    assert.equal(hasAdminCapabilities({ email: 'owner@pakedu.com' }, null, null, null), false);

    console.log('✅ PASS: Automatic Smart Login Routing System Tests (All 4 Account Types + Pending + Admin Capabilities)');
  }

  // 14. Serverless Security & Vercel Headers Security Audit Tests
  {
    const vercelConfig = JSON.parse(
      fs.readFileSync(path.resolve(process.cwd(), 'vercel.json'), 'utf-8')
    );
    assert.ok(vercelConfig.headers, 'vercel.json must define security headers');
    const globalHeaderRule = vercelConfig.headers.find((h: any) => h.source === '/(.*)');
    assert.ok(globalHeaderRule, 'vercel.json must have global /(.*) header rule');

    const headersMap = new Map<string, string>();
    for (const hdr of globalHeaderRule.headers) {
      headersMap.set(hdr.key, hdr.value);
    }

    assert.equal(headersMap.get('X-Content-Type-Options'), 'nosniff');
    assert.equal(headersMap.get('X-Frame-Options'), 'DENY');
    assert.equal(headersMap.get('Referrer-Policy'), 'strict-origin-when-cross-origin');
    assert.ok(headersMap.get('Permissions-Policy')?.includes('camera=()'));
    assert.ok(headersMap.get('Content-Security-Policy')?.includes("default-src 'self'"));
    assert.ok(headersMap.get('Content-Security-Policy')?.includes('https://apis.google.com'));

    const apiHeaderRule = vercelConfig.headers.find((h: any) => h.source === '/api/(.*)');
    assert.ok(apiHeaderRule, 'vercel.json must have /api/(.*) CORS header rule');
    const apiHeadersMap = new Map<string, string>();
    for (const hdr of apiHeaderRule.headers) {
      apiHeadersMap.set(hdr.key, hdr.value);
    }
    assert.equal(apiHeadersMap.get('Access-Control-Allow-Origin'), 'https://pakedu.vercel.app');

    // 15. Verify api/_security.ts uses zero-secret jose JWT verification without firebase-admin
    const securityCode = fs.readFileSync(path.resolve(process.cwd(), 'api/_security.ts'), 'utf-8');
    assert.equal(securityCode.includes('firebase-admin'), false, 'api/_security.ts must NOT use firebase-admin SDK');
    assert.equal(securityCode.includes("from 'jose'"), true, 'api/_security.ts must import from jose');
    assert.equal(securityCode.includes('verifyFirebaseToken'), true, 'api/_security.ts must export verifyFirebaseToken');
    assert.equal(securityCode.includes('securetoken@system.gserviceaccount.com'), true, 'Must use Google public certificates');

    console.log('✅ PASS: Serverless Security & Vercel Headers Security Audit Tests');
  }

  // 16. Advanced Fee Management: Concessions, Partial Payments, Advance Balance & Student Fee Ledger
  {
    const concessionRules: FeeConcessionRule[] = [
      { id: 'c_orphan', schoolId: 'sch_1', title: 'Orphan Discount', discountType: 'percentage', value: 50, isActive: true },
      { id: 'c_staff', schoolId: 'sch_1', title: 'Staff Child', discountType: 'percentage', value: 100, isActive: true },
      { id: 'c_fixed', schoolId: 'sch_1', title: 'Hardship Waiver', discountType: 'fixed', value: 400, isActive: true },
    ];
    const structures: ClassFeeStructure[] = [
      {
        id: 'cls_9_a',
        schoolId: 'sch_1',
        classId: 'cls_9_a',
        grade: 'Class 9',
        monthlyTuitionFee: 1500,
        admissionFee: 2000,
        examFee: 500,
        customCharges: [{ id: 'lab', title: 'Lab Fund', amount: 500 }],
        academicYear: '2025-2026',
      },
    ];

    const orphanStudent: Student = {
      id: 'stu_1',
      grNumber: 'GR-2001',
      fullName: 'Bilal Ahmed',
      fatherName: 'Farooq Ahmed',
      dob: '2011-01-01',
      gender: 'Male',
      classId: 'cls_9_a',
      grade: 'Class 9',
      section: 'A',
      admissionDate: '2025-04-01',
      status: 'active',
      guardianPhone: '0300-1234567',
      concessionId: 'c_orphan',
      concessionTitle: 'Orphan Discount',
      concessionType: 'percentage',
      concessionValue: 50,
    };

    const classFee = getExpectedClassMonthlyFee('cls_9_a', structures);
    assert.equal(classFee.grossMonthlyFee, 2000);

    const orphanDisc = calculateStudentDiscount(orphanStudent, classFee.grossMonthlyFee, concessionRules);
    assert.equal(orphanDisc.discountAmount, 1000);
    assert.equal(orphanDisc.concessionTitle, 'Orphan Discount');
    assert.equal(orphanDisc.percentEffective, 50);

    assert.equal(getNextMonthKey('2026-11'), '2026-12');
    assert.equal(getNextMonthKey('2026-12'), '2027-01');

    // Partial payment + Next Month Advance scenario in Student Fee Ledger
    const partialNov: FeePayment = {
      id: 'p_nov',
      schoolId: 'sch_1',
      studentId: 'stu_1',
      studentName: 'Bilal Ahmed',
      grNumber: 'GR-2001',
      classId: 'cls_9_a',
      grade: 'Class 9',
      section: 'A',
      month: '2026-11',
      monthLabel: 'November 2026',
      academicYear: '2025-2026',
      baseAmount: 1500,
      customChargesAmount: 500,
      discount: 1000,
      netAmount: 1000,
      paidAmount: 600,
      pendingBalance: 400,
      status: 'partial',
    };

    const partialLedger = calculateStudentFeeLedger(
      orphanStudent,
      structures,
      [partialNov],
      concessionRules,
      '2026-11'
    );
    assert.equal(partialLedger.totalDue, 1000);
    assert.equal(partialLedger.totalPaid, 600);
    assert.equal(partialLedger.pendingBalance, 400);
    assert.equal(partialLedger.advanceBalance, 0);

    // Settled Nov + Rs. 500 advance toward Dec 2026
    const paidNov: FeePayment = { ...partialNov, paidAmount: 1000, pendingBalance: 0, advanceGenerated: 500, status: 'paid' };
    const advDec: FeePayment = {
      ...partialNov,
      id: 'p_dec',
      month: '2026-12',
      monthLabel: 'December 2026',
      paidAmount: 500,
      advanceUsed: 500,
      pendingBalance: 500,
      status: 'partial',
    };
    const advanceLedger = calculateStudentFeeLedger(
      orphanStudent,
      structures,
      [paidNov, advDec],
      concessionRules,
      '2026-11'
    );
    assert.equal(advanceLedger.totalDue, 1000);
    assert.equal(advanceLedger.totalPaid, 1500);
    assert.equal(advanceLedger.pendingBalance, 0);
    assert.equal(advanceLedger.advanceBalance, 500);

    console.log('✅ PASS: Advanced Fee Management (Concessions, Partial Payments, Advance Credit & Ledger) Tests');
  }

  // 16. Auto-Role Provisioning & Firestore Rules Security Guard Tests
  {
    const rulesSrc = fs.readFileSync(path.resolve(process.cwd(), 'firestore.rules'), 'utf-8');
    const authCtxSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/context/AuthContext.tsx'), 'utf-8');
    const authModalSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/AuthModal.tsx'), 'utf-8');
    const smsCtxSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/features/sms/context/SmsContext.tsx'), 'utf-8');

    // Verify /users/{uid} rules allow self-registration as teacher or admin (none/pending) without requiring schoolId first
    assert.equal(rulesSrc.includes("(incoming().get('role', '') in ['teacher', 'admin'])"), true);
    assert.equal(rulesSrc.includes("(incoming().get('status', '') in ['none', 'pending'])"), true);
    assert.equal(
      rulesSrc.includes("(!('isSuperAdmin' in incoming()) || incoming().isSuperAdmin == false)"),
      true,
      'firestore.rules must block self-assignment of isSuperAdmin on user create/update'
    );
    assert.equal(
      rulesSrc.includes("incoming().get('isAdmissionIncharge', false) == false"),
      true,
      'firestore.rules must block self-assignment of isAdmissionIncharge on create/onboarding'
    );
    // Verify user can link schoolId after creation when unlinked, while active status remains protected
    assert.equal(rulesSrc.includes("existing().get('schoolId', '') == ''"), true);
    // Verify School Admin can approve teachers in /users/{uid} for their own schoolId
    assert.equal(rulesSrc.includes("isSchoolAdmin(incoming().get('schoolId', ''))"), true);
    // Verify /schools/{schoolId} allows pending_approval creation by creator and reading active schools
    assert.equal(rulesSrc.includes("incoming().get('status', '') == 'pending_approval'"), true);
    assert.equal(rulesSrc.includes("existing().get('status', '') == 'active'"), true);

    // Verify AuthContext prevents signup race condition, self-heals missing user docs with teacher/none, and preserves pending status
    assert.equal(authCtxSrc.includes('setAuthSignupTransactionInFlight'), true);
    assert.equal(authCtxSrc.includes('isExplicitlyPendingOrRejected'), true);
    assert.equal(authCtxSrc.includes("role: 'teacher'"), true);
    assert.equal(authCtxSrc.includes("status: 'none'"), true);

    // Verify smsFirestoreService strips undefined values so setDoc never fails on optional fields
    const serviceSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/features/sms/services/smsFirestoreService.ts'), 'utf-8');
    assert.equal(serviceSrc.includes('sanitizeFirestoreData'), true);

    // Verify AuthModal uses signup transaction lock, follows 3-step admin signup (user -> school -> link), and refreshes AuthContext
    assert.equal(authModalSrc.includes('setAuthSignupTransactionInFlight(true)'), true);
    assert.equal(authModalSrc.includes('await refreshUserProfile()'), true);
    assert.equal(authModalSrc.includes('skipFirestoreSync: true'), true);
    assert.equal(authModalSrc.includes('linkedAdminProfile'), true);

    // Verify Super Admin school approval updates both activatedSchool and admin users/{uid} (with semisCode)
    assert.equal(smsCtxSrc.includes('semisCode: target.semisCode'), true);
    assert.equal(smsCtxSrc.includes('saveSchoolToFirestore(activatedSchool)'), true);

    console.log('✅ PASS: Auto-Role Provisioning, Signup Race Guard & Firestore Rules Security Tests');
  }

  // 17. Phase B: Exams & Results Calculations, Class Positions & Firestore RBAC Rules Tests
  {
    assert.equal(computeAcademicGrade(85).grade, 'A+');
    assert.equal(computeAcademicGrade(75).grade, 'A');
    assert.equal(computeAcademicGrade(65).grade, 'B');
    assert.equal(computeAcademicGrade(55).grade, 'C');
    assert.equal(computeAcademicGrade(45).grade, 'D');
    assert.equal(computeAcademicGrade(33).grade, 'E');
    assert.equal(computeAcademicGrade(25).grade, 'F');

    assert.equal(formatOrdinalPosition(1), '1st');
    assert.equal(formatOrdinalPosition(2), '2nd');
    assert.equal(formatOrdinalPosition(3), '3rd');
    assert.equal(formatOrdinalPosition(11), '11th');
    assert.equal(formatOrdinalPosition(21), '21st');

    const mockExam: Exam = {
      id: 'exam_term1',
      schoolId: 'sch_1',
      title: 'First Term 2026',
      termType: 'First Term',
      academicYear: '2025-2026',
      classIds: ['cls_9_a'],
      subjects: [
        { id: 'eng', name: 'English', totalMarks: 100, passingMarks: 33 },
        { id: 'math', name: 'Mathematics', totalMarks: 100, passingMarks: 33 },
        { id: 'isl', name: 'Islamiyat', totalMarks: 50, passingMarks: 17 },
      ],
      status: 'published',
    };

    const s1: Student = {
      id: 's1',
      grNumber: 'GR-1',
      fullName: 'Amina',
      fatherName: 'Tariq',
      dob: '2011-01-01',
      gender: 'Female',
      classId: 'cls_9_a',
      grade: 'Class 9',
      section: 'A',
      admissionDate: '2025-04-01',
      status: 'active',
      guardianPhone: '0300-1111111',
    };
    const s2: Student = { ...s1, id: 's2', grNumber: 'GR-2', fullName: 'Bilal' };
    const s3: Student = { ...s1, id: 's3', grNumber: 'GR-3', fullName: 'Zainab' };
    const s4: Student = { ...s1, id: 's4', grNumber: 'GR-4', fullName: 'Usman' };

    const resAmina = computeStudentExamResult(mockExam, { eng: 90, math: 95, isl: 45 });
    assert.equal(resAmina.totalObtained, 230);
    assert.equal(resAmina.totalMax, 250);
    assert.equal(resAmina.percentage, 92);
    assert.equal(resAmina.overallGrade, 'A+');
    assert.equal(resAmina.resultStatus, 'Pass');

    // Failing one subject (20 < 33) marks overall resultStatus 'Fail' despite high total
    const resFail = computeStudentExamResult(mockExam, { eng: 90, math: 20, isl: 45 });
    assert.equal(resFail.resultStatus, 'Fail');

    // Absent in one subject marks overall Fail and 0 in absent subject
    const resAbsent = computeStudentExamResult(mockExam, { eng: 80, isl: 40 }, ['math']);
    assert.equal(resAbsent.resultStatus, 'Fail');
    assert.equal(resAbsent.subjectRows[1].isAbsent, true);

    const marksList: StudentExamMarks[] = [
      {
        id: 'm1',
        schoolId: 'sch_1',
        examId: 'exam_term1',
        classId: 'cls_9_a',
        studentId: 's1',
        studentName: 'Amina',
        grNumber: 'GR-1',
        grade: 'Class 9',
        subjectMarks: { eng: 90, math: 95, isl: 45 },
        totalObtained: 230,
        totalMax: 250,
        percentage: 92,
        overallGrade: 'A+',
        resultStatus: 'Pass',
      },
      {
        id: 'm2',
        schoolId: 'sch_1',
        examId: 'exam_term1',
        classId: 'cls_9_a',
        studentId: 's2',
        studentName: 'Bilal',
        grNumber: 'GR-2',
        grade: 'Class 9',
        subjectMarks: { eng: 80, math: 80, isl: 40 },
        totalObtained: 200,
        totalMax: 250,
        percentage: 80,
        overallGrade: 'A+',
        resultStatus: 'Pass',
      },
      {
        id: 'm3',
        schoolId: 'sch_1',
        examId: 'exam_term1',
        classId: 'cls_9_a',
        studentId: 's3',
        studentName: 'Zainab',
        grNumber: 'GR-3',
        grade: 'Class 9',
        subjectMarks: { eng: 80, math: 80, isl: 40 },
        totalObtained: 200,
        totalMax: 250,
        percentage: 80,
        overallGrade: 'A+',
        resultStatus: 'Pass',
      },
    ];

    const standings = computeClassPositions(mockExam, [s1, s2, s3, s4], marksList);
    assert.equal(standings.get('s1')?.position, 1);
    assert.equal(standings.get('s2')?.position, 2);
    assert.equal(standings.get('s3')?.position, 2); // tie handled properly
    assert.equal(standings.get('s4')?.position, undefined); // unentered marks unranked

    // Verify RBAC rules in firestore.rules for /exams and /marks
    const rulesSrc = fs.readFileSync(path.resolve(process.cwd(), 'firestore.rules'), 'utf-8');
    assert.equal(rulesSrc.includes('match /exams/{examId}'), true);
    assert.equal(rulesSrc.includes('match /marks/{markId}'), true);
    assert.equal(rulesSrc.includes('isValidExam(incoming())'), true);
    assert.equal(rulesSrc.includes('isValidExamMarks(incoming())'), true);
    assert.equal(rulesSrc.includes('incoming().classId in userDoc().assignedClassIds'), true);

    console.log('✅ PASS: Phase B Exams & Results Calculations, Class Positions & Firestore RBAC Tests');
  }

  // 18. Global Firestore Undefined-Field Sanitization & Write Coverage Tests
  {
    // Mock Firestore serverTimestamp sentinel (non-plain prototype / FieldValue-like object)
    class MockFieldValue {
      readonly _methodName = 'serverTimestamp';
    }
    const sentinel = new MockFieldValue();

    // 1. Attendance payload with undefined nested record notes & top-level optional fields
    const dirtyAttendance = {
      id: '2026-11-25_cls_9_a',
      schoolId: 'sch_1',
      classId: 'cls_9_a',
      date: '2026-11-25',
      conductedBy: undefined,
      notes: undefined,
      records: {
        stu_1: { status: 'present', note: undefined },
        stu_2: { status: 'absent', note: 'Medical leave' },
      },
      updatedAt: sentinel,
    };
    const cleanAtt = sanitizeFirestoreData(dirtyAttendance);
    assert.equal('conductedBy' in cleanAtt, false);
    assert.equal('notes' in cleanAtt, false);
    assert.equal('note' in cleanAtt.records.stu_1, false);
    assert.equal(cleanAtt.records.stu_2.note, 'Medical leave');
    assert.equal(cleanAtt.updatedAt, sentinel, 'FieldValue sentinel must be preserved untouched');

    // 2. Fee payment payload with undefined installment note & optional concession fields
    const dirtyPayment = {
      id: 'pay_1',
      schoolId: 'sch_1',
      studentId: 'stu_1',
      month: '2026-11',
      receiptNumber: 'RCPT-2026-0001',
      paymentMethod: 'Cash',
      notes: 'Paid in full',
      concessionId: undefined,
      allocatedNextMonth: undefined,
      installments: [
        { amount: 1500, date: '2026-11-25', receiptNumber: 'RCPT-1', note: undefined },
      ],
    };
    const cleanPay = sanitizeFirestoreData(dirtyPayment);
    assert.equal('concessionId' in cleanPay, false);
    assert.equal('allocatedNextMonth' in cleanPay, false);
    assert.equal('note' in cleanPay.installments[0], false);
    assert.equal(cleanPay.installments[0].amount, 1500);

    // 3. Student payload with optional undefined fields
    const dirtyStudent = {
      id: 'stu_1',
      grNumber: 'GR-100',
      fullName: 'Ali',
      fatherName: 'Ahmed',
      bFormNumber: undefined,
      address: undefined,
      classId: 'cls_9_a',
      status: 'active',
    };
    const cleanStu = sanitizeFirestoreData(dirtyStudent);
    assert.equal('bFormNumber' in cleanStu, false);
    assert.equal('address' in cleanStu, false);
    assert.equal(cleanStu.fullName, 'Ali');

    // 4. Verify global coverage in firebase config, smsFirestoreService, LessonPlanTool, and cv-builder service
    const firebaseTs = fs.readFileSync(path.resolve(process.cwd(), 'src/firebase.ts'), 'utf-8');
    const cvFirebaseTs = fs.readFileSync(path.resolve(process.cwd(), 'src/features/cv-builder/lib/firebase.ts'), 'utf-8');
    const smsServiceTs = fs.readFileSync(path.resolve(process.cwd(), 'src/features/sms/services/smsFirestoreService.ts'), 'utf-8');
    const cvServiceTs = fs.readFileSync(path.resolve(process.cwd(), 'src/features/cv-builder/lib/firestoreService.ts'), 'utf-8');
    const lessonPlanTsx = fs.readFileSync(path.resolve(process.cwd(), 'src/components/LessonPlanTool.tsx'), 'utf-8');
    const rulesSrc = fs.readFileSync(path.resolve(process.cwd(), 'firestore.rules'), 'utf-8');

    assert.equal(firebaseTs.includes('ignoreUndefinedProperties: true'), true);
    assert.equal(cvFirebaseTs.includes('ignoreUndefinedProperties: true'), true);
    assert.equal(smsServiceTs.includes("from '../../../utils/firestoreSanitizer'"), true);
    assert.equal(cvServiceTs.includes("from '../../../utils/firestoreSanitizer'"), true);
    assert.equal(lessonPlanTsx.includes("from '../utils/firestoreSanitizer'"), true);
    assert.equal(rulesSrc.includes("'markedByUid', 'markedByName'"), true);

    // Ensure zero raw `setDoc(..., {` remain in smsFirestoreService.ts without sanitizeFirestoreData
    const setDocCount = (smsServiceTs.match(/\bsetDoc\(/g) || []).length;
    const sanitizedCount = (smsServiceTs.match(/sanitizeFirestoreData\(/g) || []).length;
    assert.equal(sanitizedCount >= setDocCount, true, 'Every setDoc in smsFirestoreService must be sanitized');

    console.log('✅ PASS: Global Firestore Undefined-Field Sanitization & Write Coverage Tests');
  }

  // 19. Phase C: Parent Portal Routing, Strict Read-Only RBAC & Child Isolation Tests
  {
    const parentSchool: any = {
      id: 'sch_401020304',
      name: 'Govt. Boys High School Latifabad',
      semisCode: '401020304',
      status: 'active',
      primaryAdminEmail: 'parent@family.pk', // Even if email collides, role==='parent' must NEVER get admin powers
    };

    const linkedParentProfile: any = {
      uid: 'uid_parent_1',
      email: 'parent@family.pk',
      fullName: 'Ghulam Mustafa',
      role: 'parent',
      status: 'active',
      schoolId: 'sch_401020304',
      schoolName: 'Govt. Boys High School Latifabad',
      semisCode: '401020304',
      childStudentId: 'stu_ali_101',
      childGrNumber: 'GR-1001',
      childName: 'Ali Raza',
      parentLinkId: 'sch_401020304__GR-1001',
      assignedClassIds: [],
      isSuperAdmin: false,
      isAdmissionIncharge: false,
    };

    assert.equal(
      hasAdminCapabilities({ email: 'parent@family.pk', uid: 'uid_parent_1' }, linkedParentProfile, [parentSchool]),
      false,
      'Parent role must NEVER inherit Admin capabilities'
    );

    const linkedParentRoute = determineSmartRoute(
      { email: 'parent@family.pk', uid: 'uid_parent_1' },
      linkedParentProfile,
      [parentSchool]
    );
    assert.equal(linkedParentRoute.role, 'parent');
    assert.equal(linkedParentRoute.targetTool, 'sms-parent');
    assert.equal(typeof linkedParentRoute.reason, 'string');

    const unlinkedParentProfile: any = {
      uid: 'uid_parent_2',
      email: 'newparent@family.pk',
      fullName: 'Abdul Karim',
      role: 'parent',
      status: 'pending',
      assignedClassIds: [],
      isSuperAdmin: false,
      isAdmissionIncharge: false,
    };
    assert.equal(
      hasAdminCapabilities({ email: 'newparent@family.pk', uid: 'uid_parent_2' }, unlinkedParentProfile, [parentSchool]),
      false
    );
    const unlinkedParentRoute = determineSmartRoute(
      { email: 'newparent@family.pk', uid: 'uid_parent_2' },
      unlinkedParentProfile,
      [parentSchool]
    );
    assert.equal(unlinkedParentRoute.role, 'parent');
    assert.equal(unlinkedParentRoute.targetTool, 'sms-parent');

    // Verify Firestore Rules enforce strict read-only child-scoped isolation
    const rulesSrc = fs.readFileSync(path.resolve(process.cwd(), 'firestore.rules'), 'utf-8');
    assert.equal(rulesSrc.includes("in ['teacher', 'admin', 'principal']"), true, 'isSchoolMember must exclude parent');
    assert.equal(rulesSrc.includes('function isSchoolParent(schoolId)'), true);
    assert.equal(rulesSrc.includes('function isVerifiedParentClaim(data)'), true);
    assert.equal(rulesSrc.includes("match /parentLinks/{linkId}"), true);
    assert.equal(rulesSrc.includes("studentId == userDoc().get('childStudentId', '')"), true, 'Parent student read must be scoped to childStudentId');
    assert.equal(rulesSrc.includes("existing().get('studentId', '') == userDoc().get('childStudentId', '')"), true, 'Parent marks & fees must be scoped to childStudentId');
    assert.equal(rulesSrc.includes("existing().get('status', '') == 'published'"), true, 'Parent exam reads must be restricted to published exams');

    // Verify SmsContext uses strict child-scoped Firestore queries for parents
    const smsContextSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/features/sms/context/SmsContext.tsx'), 'utf-8');
    assert.equal(smsContextSrc.includes('fetchSingleStudentFromFirestore'), true);
    assert.equal(smsContextSrc.includes('fetchChildFeePaymentsFromFirestore'), true);
    assert.equal(smsContextSrc.includes('fetchChildMarksFromFirestore'), true);
    assert.equal(smsContextSrc.includes('fetchPublishedExamsFromFirestore'), true);
    assert.equal(smsContextSrc.includes('generateParentInviteForStudent'), true);

    // Verify Parent Portal UI across StudentDirectory, AuthModal, ParentDashboard, and App
    const studentDirSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/features/sms/components/StudentDirectory.tsx'), 'utf-8');
    const authModalSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/AuthModal.tsx'), 'utf-8');
    const parentDashSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/features/sms/components/ParentDashboard.tsx'), 'utf-8');
    const appSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/App.tsx'), 'utf-8');

    assert.equal(studentDirSrc.includes('Parent Portal Access'), true);
    assert.equal(studentDirSrc.includes('Generate Invite Code & Link'), true);
    assert.equal(studentDirSrc.includes('parentEmail'), true);
    assert.equal(authModalSrc.includes("accountIntent === 'parent'"), true);
    assert.equal(authModalSrc.includes('verifyAndClaimParentLink'), true);
    assert.equal(authModalSrc.includes('parent_invite'), true);
    assert.equal(parentDashSrc.includes('calculateStudentFeeLedger'), true);
    assert.equal(parentDashSrc.includes('triggerPrintDocument'), true);
    assert.equal(parentDashSrc.includes('Parent Portal · Strict Read-Only'), true);
    assert.equal(appSrc.includes('isParentUser'), true);
    assert.equal(appSrc.includes('path="/parent/dashboard"'), true);

    console.log('✅ PASS: Phase C Parent Portal Routing, Strict Read-Only RBAC & Isolation Tests');
  }

  // 20. Mobile Split-Screen Auth, Splash Screen, Appointment Letter & Phase D Modules Tests
  {
    const authModalSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/AuthModal.tsx'), 'utf-8');
    const appSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/App.tsx'), 'utf-8');
    const indexCss = fs.readFileSync(path.resolve(process.cwd(), 'src/index.css'), 'utf-8');
    const mobilePdfSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/utils/mobilePdfExport.ts'), 'utf-8');
    const letterModalSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/features/sms/components/AppointmentLetterModal.tsx'), 'utf-8');
    const teacherProfileSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/features/sms/components/TeacherProfile.tsx'), 'utf-8');
    const teacherMgmtSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/features/sms/components/TeacherManagement.tsx'), 'utf-8');
    const timetableSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/features/sms/components/TimetableManager.tsx'), 'utf-8');
    const homeworkSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/features/sms/components/HomeworkManager.tsx'), 'utf-8');
    const certificatesSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/features/sms/components/CertificatesManager.tsx'), 'utf-8');
    const rulesSrc = fs.readFileSync(path.resolve(process.cwd(), 'firestore.rules'), 'utf-8');
    const smsContextSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/features/sms/context/SmsContext.tsx'), 'utf-8');

    // 1. Split-screen AuthModal (Desktop Form Left + Navy/Indigo Branding Right, Mobile Slim Banner Top + 44px touch targets)
    assert.equal(authModalSrc.includes('order-2 lg:order-1 lg:col-span-7'), true);
    assert.equal(authModalSrc.includes('order-1 lg:order-2 lg:col-span-5'), true);
    assert.equal(authModalSrc.includes('min-h-[44px]'), true);
    assert.equal(authModalSrc.includes('handleGoogleAuth'), true);

    // 2. Mobile-responsive startup splash screen
    assert.equal(appSrc.includes('min-h-[100dvh] w-[100vw]'), true);
    assert.equal(appSrc.includes('pakedu-splash-ring'), true);
    assert.equal(appSrc.includes('pakedu-splash-bar'), true);
    assert.equal(indexCss.includes('@keyframes pakeduSplashPulse'), true);
    assert.equal(indexCss.includes('@keyframes pakeduSplashSlide'), true);

    // 3. Appointment / Job Offer Letter & Mobile PDF Exporter
    assert.equal(mobilePdfSrc.includes('exportA4ElementAsPdf'), true);
    assert.equal(mobilePdfSrc.includes('saveFileUniversal'), true);
    assert.equal(letterModalSrc.includes('Appointment &amp; Job Offer Letter'), true);
    assert.equal(letterModalSrc.includes('exportA4ElementAsPdf'), true);
    assert.equal(letterModalSrc.includes('triggerPrintDocument'), true);
    assert.equal(teacherProfileSrc.includes('Generate Appointment Letter'), true);
    assert.equal(teacherProfileSrc.includes('AppointmentLetterModal'), true);
    assert.equal(teacherMgmtSrc.includes('AppointmentLetterModal'), true);

    // 4. Phase D: Timetable, Homework & Certificates (TC / Character) + RBAC rules
    assert.equal(timetableSrc.includes('overflow-x-auto'), true);
    assert.equal(timetableSrc.includes('canManageTimetable'), true);
    assert.equal(homeworkSrc.includes('canPostHomework'), true);
    assert.equal(homeworkSrc.includes('Assign Homework'), true);
    assert.equal(certificatesSrc.includes('canManageCertificates'), true);
    assert.equal(certificatesSrc.includes('Transfer / School Leaving Certificate (TC)'), true);
    assert.equal(certificatesSrc.includes('Character Certificate'), true);
    assert.equal(certificatesSrc.includes('exportA4ElementAsPdf'), true);

    assert.equal(appSrc.includes('path="/sms/timetable"'), true);
    assert.equal(appSrc.includes('path="/sms/homework"'), true);
    assert.equal(appSrc.includes('path="/sms/certificates"'), true);
    assert.equal(smsContextSrc.includes('saveTimetableEntry'), true);
    assert.equal(smsContextSrc.includes('saveHomework'), true);
    assert.equal(smsContextSrc.includes('saveCertificate'), true);

    assert.equal(rulesSrc.includes('match /timetable/{entryId}'), true);
    assert.equal(rulesSrc.includes('match /homework/{homeworkId}'), true);
    assert.equal(rulesSrc.includes('match /certificates/{certificateId}'), true);

    console.log('✅ PASS: Mobile Split-Screen Auth, Splash, Appointment Letter & Phase D Tests');
  }

  // 21. Super Admin Strict RBAC Isolation, Global Notice Board & Read-Only Oversight Tests
  {
    const rulesSrc = fs.readFileSync(path.resolve(process.cwd(), 'firestore.rules'), 'utf-8');
    const smsContextSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/features/sms/context/SmsContext.tsx'), 'utf-8');
    const appSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/App.tsx'), 'utf-8');
    const superAdminDashSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/features/sms/components/SuperAdminDashboard.tsx'), 'utf-8');
    const smsDashSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/features/sms/components/SmsDashboard.tsx'), 'utf-8');

    // 1. firestore.rules isolates tenant subcollections away from Super Admin & enables Global Notice Board + analytics summary
    const isSchoolMemberStart = rulesSrc.indexOf('function isSchoolMember(schoolId)');
    const isSchoolParentStart = rulesSrc.indexOf('function isSchoolParent(schoolId)');
    const isSchoolAdminStart = rulesSrc.indexOf('function isSchoolAdmin(schoolId)');
    const canAuthorStart = rulesSrc.indexOf('function canAuthorSyllabus()');
    const isParentHelperBlock = rulesSrc.slice(isSchoolMemberStart, isSchoolParentStart);
    assert.equal(isSchoolMemberStart > -1 && isSchoolParentStart > isSchoolMemberStart && isSchoolAdminStart > isSchoolMemberStart && canAuthorStart > isSchoolAdminStart, true);
    assert.equal(isParentHelperBlock.includes('isSuperAdmin()'), false);
    const isSchoolAdminBlock = rulesSrc.slice(isSchoolAdminStart, canAuthorStart);
    assert.equal(isSchoolAdminBlock.includes('isSuperAdmin()'), false);
    assert.equal(rulesSrc.includes('match /globalNotices/{noticeId}'), true);
    assert.equal(rulesSrc.includes("'analytics'"), true);

    // 2. SmsContext enforces read-only impersonation, blocks school-level writes & manages notices
    assert.equal(smsContextSrc.includes('isReadOnlyImpersonation'), true);
    assert.equal(smsContextSrc.includes('blockSchoolMutation'), true);
    assert.equal(smsContextSrc.includes('PLATFORM_SYNC_OPERATIONS'), true);
    assert.equal(smsContextSrc.includes('publishGlobalNotice'), true);
    assert.equal(smsContextSrc.includes('markNoticeAsRead'), true);
    assert.equal(smsContextSrc.includes('saveSchoolAnalyticsToFirestore'), true);
    assert.equal(smsContextSrc.includes('Strict Super Admin RBAC Isolation'), true);

    // 3. App.tsx hides school-level modules from Super Admin & renders Read-Only banner
    assert.equal(appSrc.includes('isSuperAdminActive'), true);
    assert.equal(appSrc.includes('You are viewing as School Admin - Read Only'), true);
    assert.equal(appSrc.includes('Platform Overview'), true);
    assert.equal(appSrc.includes('Super Admin Fleet'), true);
    assert.equal(appSrc.includes('Notice Board'), true);

    // 4. SuperAdminDashboard & SmsDashboard Notice Board + Read-Only View controls
    assert.equal(superAdminDashSrc.includes('View as School Admin'), true);
    assert.equal(superAdminDashSrc.includes('Notice Board'), true);
    assert.equal(superAdminDashSrc.includes('publishGlobalNotice'), true);
    assert.equal(superAdminDashSrc.includes('PLATFORM ANALYTICS OVERVIEW'), true);
    assert.equal(smsDashSrc.includes('Notifications &amp; Notices'), true);
    assert.equal(smsDashSrc.includes('markNoticeAsRead'), true);
    assert.equal(smsDashSrc.includes('Read-Only School Admin View'), true);

    console.log('✅ PASS: Super Admin RBAC Isolation, Global Notice Board & Read-Only Oversight Tests');
  }

  // 22. Student Portal Authentication, Self-Scoped Queries & Strict Read-Only RBAC Tests
  {
    const studentSchool: School = {
      id: 'sch_student_01',
      name: 'GBHS Latifabad',
      semisCode: '403020111',
      board: 'Sindh STBB',
      district: 'Hyderabad',
      taluka: 'Latifabad',
      adminUids: ['uid_admin_1'],
      activeAcademicYear: '2025-2026',
      status: 'active',
      primaryAdminType: 'principal',
      primaryAdminName: 'Head Master',
      primaryAdminEmail: 'student.portal@school.pk', // Collision check: student role never gets admin powers
    };

    const linkedStudentProfile: UserProfile = {
      uid: 'uid_student_1',
      email: 'student.portal@school.pk',
      fullName: 'Bilal Ahmed',
      role: 'student',
      schoolId: 'sch_student_01',
      schoolName: 'GBHS Latifabad',
      semisCode: '403020111',
      status: 'active',
      studentId: 'std_101',
      studentGrNumber: 'GR-1042',
      studentLinkId: 'sch_student_01__GR-1042',
      assignedClassIds: [],
      isSuperAdmin: false,
      isAdmissionIncharge: false,
    };

    assert.equal(
      hasAdminCapabilities({ email: 'student.portal@school.pk', uid: 'uid_student_1' }, linkedStudentProfile, [studentSchool]),
      false,
      'Student role must NEVER receive administrative privileges even if email collides'
    );

    const linkedStudentRoute = determineSmartRoute(
      { email: 'student.portal@school.pk', uid: 'uid_student_1' },
      linkedStudentProfile,
      [studentSchool]
    );
    assert.equal(linkedStudentRoute.role, 'student');
    assert.equal(linkedStudentRoute.targetTool, 'sms-student-portal');

    const pendingStudentRoute = determineSmartRoute(
      { email: 'newstudent@school.pk', uid: 'uid_student_2' },
      { ...linkedStudentProfile, uid: 'uid_student_2', status: 'pending', studentId: undefined },
      [studentSchool]
    );
    assert.equal(pendingStudentRoute.role, 'student');
    assert.equal(pendingStudentRoute.targetTool, 'sms-student-portal');

    const rulesSrc = fs.readFileSync(path.resolve(process.cwd(), 'firestore.rules'), 'utf-8');
    const serviceSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/features/sms/services/smsFirestoreService.ts'), 'utf-8');
    const smsContextSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/features/sms/context/SmsContext.tsx'), 'utf-8');
    const studentDirSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/features/sms/components/StudentDirectory.tsx'), 'utf-8');
    const authModalSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/AuthModal.tsx'), 'utf-8');
    const studentDashSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/features/sms/components/StudentDashboard.tsx'), 'utf-8');
    const sharedSectionsSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/features/sms/components/StudentAcademicSections.tsx'), 'utf-8');
    const appSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/App.tsx'), 'utf-8');

    // Firestore rules Student Isolation
    assert.equal(rulesSrc.includes('function isSchoolStudent(schoolId)'), true);
    assert.equal(rulesSrc.includes('function isSchoolStudentInClass(schoolId, targetClassId)'), true);
    assert.equal(rulesSrc.includes('function isVerifiedStudentClaim(data)'), true);
    assert.equal(rulesSrc.includes('match /studentLinks/{linkId}'), true);
    assert.equal(rulesSrc.includes("studentId == userDoc().get('studentId', '')"), true);
    assert.equal(rulesSrc.includes("existing().get('studentId', '') == userDoc().get('studentId', '')"), true);

    // Service & SmsContext student self-link & class-scoped queries
    assert.equal(serviceSrc.includes('verifyAndClaimStudentLink'), true);
    assert.equal(serviceSrc.includes('fetchStudentPortalLinksForSchoolFromFirestore'), true);
    assert.equal(serviceSrc.includes('fetchSingleClassFromFirestore'), true);
    assert.equal(serviceSrc.includes('fetchSingleFeeStructureFromFirestore'), true);
    assert.equal(smsContextSrc.includes('fetchSingleFeeStructureFromFirestore'), true);
    assert.equal(smsContextSrc.includes('generateStudentInviteForStudent'), true);
    assert.equal(smsContextSrc.includes('linkStudentAccount'), true);
    assert.equal(smsContextSrc.includes('studentPortalLinks'), true);

    // UI Components & Routing Isolation
    assert.equal(studentDirSrc.includes('Student Portal Access'), true);
    assert.equal(studentDirSrc.includes('Generate Student Invite'), true);
    assert.equal(authModalSrc.includes("accountIntent === 'student'"), true);
    assert.equal(authModalSrc.includes('verifyAndClaimStudentLink'), true);
    assert.equal(authModalSrc.includes('student_invite'), true);
    assert.equal(studentDashSrc.includes('Student Portal · Strict Read-Only'), true);
    assert.equal(sharedSectionsSrc.includes('Daily Homework Diary'), true);
    assert.equal(sharedSectionsSrc.includes('Class Timetable (Read-Only)'), true);
    assert.equal(appSrc.includes('isStudentUser'), true);
    assert.equal(appSrc.includes('path="/student/dashboard"'), true);

    console.log('✅ PASS: Student Portal Auth, Invite Claim, Strict Read-Only RBAC & Isolation Tests');
  }

  // 23. Email-Free Student Auth, GR / Student ID Login, & Admin/Parent Dashboard Invite Creation
  {
    assert.equal(
      buildSyntheticStudentEmail('sch_419030330', 'GR-1001'),
      'stu.gr1001.sch_419030330@student.pakedu.app'
    );
    assert.equal(
      buildSyntheticStudentEmail('sch_419030330', '  gr1001 '),
      'stu.gr1001.sch_419030330@student.pakedu.app'
    );
    assert.equal(isSyntheticStudentEmail('stu.gr1001.sch_419030330@student.pakedu.app'), true);
    assert.equal(isSyntheticStudentEmail('teacher@seld.gos.pk'), false);

    assert.equal(isGrOrStudentIdInput('GR-1001'), true);
    assert.equal(isGrOrStudentIdInput('std_001'), true);
    assert.equal(isGrOrStudentIdInput('teacher@seld.gos.pk'), false);
    assert.equal(isGrOrStudentIdInput(''), false);

    const syntheticValidation = validateAuthCredentials({
      mode: 'signup',
      email: buildSyntheticStudentEmail('sch_419030330', 'GR-1001'),
      password: 'password123',
      displayName: 'Shazia Bibi',
    });
    assert.equal(syntheticValidation.valid, true);

    const authModalSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/AuthModal.tsx'), 'utf-8');
    const smsDashSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/features/sms/components/SmsDashboard.tsx'), 'utf-8');
    const parentDashSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/features/sms/components/ParentDashboard.tsx'), 'utf-8');
    const smsContextSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/features/sms/context/SmsContext.tsx'), 'utf-8');
    const rulesSrc = fs.readFileSync(path.resolve(process.cwd(), 'firestore.rules'), 'utf-8');

    // AuthModal email-free student signup + GR login UI & Auth rollback
    assert.equal(authModalSrc.includes('buildSyntheticStudentEmail'), true);
    assert.equal(authModalSrc.includes('isGrOrStudentIdInput'), true);
    assert.equal(authModalSrc.includes('newlyCreatedStudentUser.delete()'), true);
    assert.equal(authModalSrc.includes('Email Address or Student GR / ID *'), true);
    assert.equal(authModalSrc.includes('Student GR / ID detected — Select Your School *'), true);

    // Admin Dashboard (SmsDashboard) + Parent Dashboard + SmsContext Invite Creation
    assert.equal(smsDashSrc.includes('generateMissingStudentInvites'), true);
    assert.equal(smsDashSrc.includes('generateStudentInviteForStudent'), true);
    assert.equal(smsDashSrc.includes('Student Portal Invite Codes'), true);
    assert.equal(parentDashSrc.includes('ensureChildStudentInviteForParent'), true);
    assert.equal(parentDashSrc.includes('Create Student Invite Code'), true);
    assert.equal(smsContextSrc.includes('generateMissingStudentInvites'), true);
    assert.equal(smsContextSrc.includes('ensureChildStudentInviteForParent'), true);

    // Firestore Rules parent-scoped studentInviteCode init guard
    assert.equal(rulesSrc.includes("existing().get('studentInviteCode', '') == ''"), true);

    console.log('✅ PASS: Email-Free Student Signup, GR/ID Login & Admin/Parent Dashboard Invite Code Tests');
  }

  // 24. Windows Desktop Electron Shell, Preload IPC, Frontend File Saver & Print Integration Tests
  {
    const root = process.cwd();
    const electronTypesSrc = fs.readFileSync(path.resolve(root, 'src/types/electron.d.ts'), 'utf-8');
    const fileSaverSrc = fs.readFileSync(path.resolve(root, 'src/features/cv-builder/lib/mobileFileSaver.ts'), 'utf-8');
    const printDocSrc = fs.readFileSync(path.resolve(root, 'src/utils/printDocument.ts'), 'utf-8');
    const mainJsSrc = fs.readFileSync(path.resolve(root, 'electron/main.js'), 'utf-8');
    const preloadCjsSrc = fs.readFileSync(path.resolve(root, 'electron/preload.cjs'), 'utf-8');
    const builderJson = JSON.parse(fs.readFileSync(path.resolve(root, 'electron-builder.json'), 'utf-8'));
    const pkgJson = JSON.parse(fs.readFileSync(path.resolve(root, 'package.json'), 'utf-8'));
    const viteConfigSrc = fs.readFileSync(path.resolve(root, 'vite.config.ts'), 'utf-8');
    const gitignoreSrc = fs.readFileSync(path.resolve(root, '.gitignore'), 'utf-8');
    const winWorkflowSrc = fs.readFileSync(path.resolve(root, '.github/workflows/windows-build.yml'), 'utf-8');

    // 1. TypeScript declarations contract
    assert.equal(electronTypesSrc.includes('export interface ElectronSaveFileResult'), true);
    assert.equal(electronTypesSrc.includes('export interface ElectronPrintResult'), true);
    assert.equal(electronTypesSrc.includes('export interface ElectronAPI'), true);
    assert.equal(electronTypesSrc.includes('interface Window'), true);
    assert.equal(electronTypesSrc.includes('electronAPI?: ElectronAPI'), true);

    // 2. mobileFileSaver.ts Strategy 0 precedes Strategy 1 (Capacitor) & preserves Web fallbacks
    const electronIdx = fileSaverSrc.indexOf('window.electronAPI?.saveFile');
    const capacitorIdx = fileSaverSrc.indexOf('isNativePlatform');
    assert.equal(electronIdx > -1 && capacitorIdx > electronIdx, true, 'Electron Strategy 0 must run before Capacitor Strategy 1');
    assert.equal(fileSaverSrc.includes('blob.arrayBuffer()'), true);
    assert.equal(fileSaverSrc.includes('new Uint8Array'), true);
    assert.equal(fileSaverSrc.includes('if (result?.canceled)'), true);
    assert.equal(fileSaverSrc.includes('if (result?.error)'), true);
    assert.equal(fileSaverSrc.includes('navigator.share'), true);
    assert.equal(fileSaverSrc.includes('URL.createObjectURL(blob)'), true);

    // 3. printDocument.ts preserves printing-mode isolation & routes to Electron IPC or window.print()
    assert.equal(printDocSrc.includes("document.body.classList.add('printing-mode')"), true);
    assert.equal(printDocSrc.includes("document.body.classList.remove('printing-mode')"), true);
    assert.equal(printDocSrc.includes('window.electronAPI?.printDocument'), true);
    assert.equal(printDocSrc.includes('silent: false'), true);
    assert.equal(printDocSrc.includes('printBackground: true'), true);
    assert.equal(printDocSrc.includes('window.print()'), true);

    // 4. Electron main process security, navigation guards, and IPC channels
    assert.equal(mainJsSrc.includes('contextIsolation: true'), true);
    assert.equal(mainJsSrc.includes('nodeIntegration: false'), true);
    assert.equal(mainJsSrc.includes('sandbox: true'), true);
    assert.equal(mainJsSrc.includes('preload.cjs'), true);
    assert.equal(mainJsSrc.includes("ipcMain.handle('save-file'"), true);
    assert.equal(mainJsSrc.includes("ipcMain.handle('print-document'"), true);
    assert.equal(mainJsSrc.includes('dialog.showSaveDialog'), true);
    assert.equal(mainJsSrc.includes('event.sender.print('), true);
    assert.equal(mainJsSrc.includes('http://localhost:3000'), true);
    assert.equal(mainJsSrc.includes('../dist/index.html'), true);
    assert.equal(mainJsSrc.includes('setWindowOpenHandler'), true);
    assert.equal(mainJsSrc.includes('shell.openExternal'), true);

    // 5. Electron preload bridge matches ElectronAPI contract
    assert.equal(preloadCjsSrc.includes("contextBridge.exposeInMainWorld('electronAPI'"), true);
    assert.equal(preloadCjsSrc.includes('isElectron: true'), true);
    assert.equal(preloadCjsSrc.includes("ipcRenderer.invoke('save-file'"), true);
    assert.equal(preloadCjsSrc.includes("ipcRenderer.invoke('print-document'"), true);

    // 6. Packaging & CI workflow configuration
    assert.equal(builderJson.appId, 'pk.pakedu.portal');
    assert.equal(builderJson.productName, 'PakEdu Portal');
    assert.equal(builderJson.directories?.output, 'release');
    assert.equal(Array.isArray(builderJson.files) && builderJson.files.includes('dist/**/*'), true);
    assert.equal(Array.isArray(builderJson.files) && builderJson.files.includes('electron/**/*'), true);
    assert.equal(builderJson.win?.signAndEditExecutable, false);
    assert.equal(
      Array.isArray(builderJson.win?.target) &&
        builderJson.win.target.some((t: { target?: string; arch?: string[] }) => t.target === 'nsis' && t.arch?.includes('x64')),
      true
    );

    assert.equal(pkgJson.main, 'electron/main.js');
    assert.equal(typeof pkgJson.scripts?.['electron:dev'] === 'string' && pkgJson.scripts['electron:dev'].includes('electron'), true);
    assert.equal(
      typeof pkgJson.scripts?.['electron:build'] === 'string' &&
        pkgJson.scripts['electron:build'].includes('vite build') &&
        pkgJson.scripts['electron:build'].includes('electron-builder'),
      true
    );
    assert.equal(Boolean(pkgJson.devDependencies?.electron), true);
    assert.equal(Boolean(pkgJson.devDependencies?.['electron-builder']), true);
    assert.equal(Boolean(pkgJson.devDependencies?.concurrently), true);

    assert.equal(viteConfigSrc.includes("isElectronTarget ? './' : '/'"), true);
    assert.equal(pkgJson.scripts?.['electron:build']?.includes('--base=./'), true);
    assert.equal(winWorkflowSrc.includes("ELECTRON_BUILD: 'true'"), true);
    assert.equal(gitignoreSrc.includes('release/'), true);
    assert.equal(winWorkflowSrc.includes('windows-latest'), true);
    assert.equal(winWorkflowSrc.includes('npm install --legacy-peer-deps'), true);
    assert.equal(winWorkflowSrc.includes('npm run build'), true);
    assert.equal(winWorkflowSrc.includes('npx electron-builder --win --x64 --publish never'), true);
    assert.equal(winWorkflowSrc.includes('dist-electron/*.exe'), true);

    // 7. Runtime mock test for saveFileUniversal & triggerPrintDocument via window.electronAPI
    const g = globalThis as unknown as {
      window?: Record<string, unknown>;
      document?: Record<string, unknown>;
    };
    const hadWindow = Object.prototype.hasOwnProperty.call(globalThis, 'window');
    const hadDocument = Object.prototype.hasOwnProperty.call(globalThis, 'document');
    const prevWindow = g.window;
    const prevDocument = g.document;

    try {
      let capturedSavePayload: { data: Uint8Array; fileName: string; mimeType?: string } | null = null;
      let capturedPrintOpts: { silent?: boolean; printBackground?: boolean } | undefined;
      const bodyClasses = new Set<string>();

      g.document = {
        createElement: () => {
          throw new Error('Web anchor fallback must not run when Electron IPC handles saveFile');
        },
        body: {
          classList: {
            add: (cls: string) => bodyClasses.add(cls),
            remove: (cls: string) => bodyClasses.delete(cls),
          },
        },
      };

      const happyElectronApi: ElectronAPI = {
        isElectron: true,
        saveFile: async (payload) => {
          capturedSavePayload = payload;
          return { canceled: false, filePath: 'C:\\Users\\PakEdu\\Documents\\Challan.pdf' };
        },
        printDocument: async (options) => {
          capturedPrintOpts = options;
          return { success: true };
        },
      };

      g.window = {
        electronAPI: happyElectronApi,
        addEventListener: () => {},
        removeEventListener: () => {},
      };

      // Happy path: Blob bytes converted to Uint8Array and passed to Electron IPC
      await saveFileUniversal(new Blob(['%PDF-1.4'], { type: 'application/pdf' }), 'Challan.pdf', 'application/pdf');
      assert.notEqual(capturedSavePayload, null);
      assert.equal(capturedSavePayload!.fileName, 'Challan.pdf');
      assert.equal(capturedSavePayload!.mimeType, 'application/pdf');
      assert.equal(capturedSavePayload!.data instanceof Uint8Array, true);
      assert.equal(new TextDecoder().decode(capturedSavePayload!.data), '%PDF-1.4');

      // Cancel path: must resolve cleanly without falling through to Web anchor download
      g.window.electronAPI = {
        ...happyElectronApi,
        saveFile: async () => ({ canceled: true }),
      };
      await saveFileUniversal(new Blob(['cancel-data'], { type: 'text/plain' }), 'Canceled.txt', 'text/plain');

      // Error path: must surface IPC write failure rather than silently swallowing it
      g.window.electronAPI = {
        ...happyElectronApi,
        saveFile: async () => ({ canceled: false, error: 'Write permission denied' }),
      };
      await assert.rejects(
        () => saveFileUniversal(new Blob(['err-data'], { type: 'application/pdf' }), 'Fail.pdf', 'application/pdf'),
        /Write permission denied/
      );

      // Print IPC path: applies printing-mode, invokes printDocument inside 80ms timeout, cleans up in finally
      g.window.electronAPI = happyElectronApi;
      triggerPrintDocument();
      assert.equal(bodyClasses.has('printing-mode'), true, 'printing-mode must be applied immediately');
      await new Promise((resolve) => setTimeout(resolve, 140));
      assert.deepEqual(capturedPrintOpts, { silent: false, printBackground: true });
      assert.equal(bodyClasses.has('printing-mode'), false, 'printing-mode must be removed in finally after Electron print');
    } finally {
      if (hadWindow) {
        g.window = prevWindow;
      } else {
        delete g.window;
      }
      if (hadDocument) {
        g.document = prevDocument;
      } else {
        delete g.document;
      }
    }

    console.log('✅ PASS: Windows Desktop Electron Shell, IPC Save/Print & Packaging Tests');
  }

  // 25. Warm Ivory, Terracotta & Deep Burgundy Editorial Theme + Print Isolation Tests
  {
    const root = process.cwd();
    const indexCss = fs.readFileSync(path.resolve(root, 'src/index.css'), 'utf-8');
    const authModalSrc = fs.readFileSync(path.resolve(root, 'src/components/AuthModal.tsx'), 'utf-8');
    const appSrc = fs.readFileSync(path.resolve(root, 'src/App.tsx'), 'utf-8');
    const superAdminSrc = fs.readFileSync(path.resolve(root, 'src/features/sms/components/SuperAdminDashboard.tsx'), 'utf-8');

    // Core CSS tokens & print isolation
    assert.equal(indexCss.includes('#FAF8F5'), true);
    assert.equal(indexCss.includes('#FFFDF9'), true);
    assert.equal(indexCss.includes('#E7E0D4'), true);
    assert.equal(indexCss.includes('#2C1215'), true);
    assert.equal(indexCss.includes('#58181D'), true);
    assert.equal(indexCss.includes('#7F1D1D'), true);
    assert.equal(indexCss.includes('#C2410C'), true);
    assert.equal(indexCss.includes('background: #ffffff !important;'), true);
    assert.equal(indexCss.includes('color: #000000 !important;'), true);

    // Flagship screen tokens
    assert.equal(authModalSrc.includes('bg-[#F3EFEA]'), true);
    assert.equal(authModalSrc.includes('#58181D'), true);
    assert.equal(authModalSrc.includes('rgba(255, 253, 249, 0.06)'), true);
    assert.equal(authModalSrc.includes('bg-[#7F1D1D]'), true);
    assert.equal(authModalSrc.includes('bg-[#C2410C]'), true);
    assert.equal(appSrc.includes('bg-[#2C1215]'), true);
    assert.equal(appSrc.includes('bg-[#FFFDF9]'), true);
    assert.equal(appSrc.includes('#58181D'), true);
    assert.equal(superAdminSrc.includes('#58181D'), true);
    assert.equal(superAdminSrc.includes('bg-[#C2410C]'), true);

    // Zero leftover indigo-*, violet-*, purple-*, or UI blue-* brand classes across .tsx/.css UI
    const walkUi = (dir: string): string[] => {
      const out: string[] = [];
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) out.push(...walkUi(full));
        else if (full.endsWith('.tsx') || full.endsWith('.css')) out.push(full);
      }
      return out;
    };
    const bannedPattern = /\b(?:indigo|violet|purple|blue)-(?:50|100|200|300|400|500|600|700|800|900|950)\b/;
    for (const file of walkUi(path.resolve(root, 'src'))) {
      const content = fs.readFileSync(file, 'utf-8');
      assert.equal(
        bannedPattern.test(content),
        false,
        `Leftover cool brand class found in ${path.relative(root, file)}`
      );
    }

    console.log('✅ PASS: Warm Ivory, Terracotta & Deep Burgundy Editorial Theme & Print Isolation Tests');
  }

  // Test 26: Sidebar badge alignment/overflow guard & stale Super Admin session reset guard
  {
    const fs = await import('fs');
    const path = await import('path');
    const root = process.cwd();
    const appSrc = fs.readFileSync(path.resolve(root, 'src/App.tsx'), 'utf-8');
    const sidebarSrc = fs.readFileSync(path.resolve(root, 'src/components/Sidebar.tsx'), 'utf-8');
    const authCtxSrc = fs.readFileSync(path.resolve(root, 'src/context/AuthContext.tsx'), 'utf-8');
    const smsCtxSrc = fs.readFileSync(path.resolve(root, 'src/features/sms/context/SmsContext.tsx'), 'utf-8');

    // 1. Sidebar width, inner horizontal padding, flex-1 min-w-0 pr-2 wrapper, and flush shrink-0 ml-auto badges
    assert.equal(sidebarSrc.includes('w-[272px] lg:w-72'), true);
    assert.equal(sidebarSrc.includes('px-3 py-3 space-y-1 overflow-x-hidden'), true);
    assert.equal(sidebarSrc.includes('flex items-center gap-2.5 flex-1 min-w-0 pr-2'), true);
    assert.equal(
      sidebarSrc.includes('shrink-0 ml-auto text-[10px] px-1.5 py-0.5 rounded font-semibold tracking-wider'),
      true
    );
    assert.equal(sidebarSrc.includes('ENTERPRISE'), true);

    // 2. Logout & role-switch state reset across AuthContext, SmsContext, and App shell
    assert.equal(authCtxSrc.includes("'pakedu_active_tool'"), true);
    assert.equal(authCtxSrc.includes('window.history.replaceState'), true);

    assert.equal(smsCtxSrc.includes('resetSmsSessionState'), true);
    assert.equal(smsCtxSrc.includes('!authCtx.authLoading && !authCtx.currentUser'), true);
    assert.equal(smsCtxSrc.includes("setUserRoleState('teacher')"), true);
    assert.equal(smsCtxSrc.includes('if (demoMode)'), true);

    assert.equal(appSrc.includes('resetSmsSessionState()'), true);
    assert.equal(appSrc.includes('shellIdentityKey'), true);
    assert.equal(appSrc.includes('path="/super-admin"'), true);
    assert.equal(appSrc.includes("allowedRoles={['super-admin']}"), true);
    assert.equal(appSrc.includes('effectiveRole'), true);

    console.log('✅ PASS: Sidebar Badge Alignment & Stale Super Admin Logout/Role-Switch Reset Tests');
  }

  // Test 27: Offline Data Sync (idb IndexedDB Queue, Background Auto-Sync, Manual Sync & Conflict Handling)
  {
    const fs = await import('fs');
    const path = await import('path');
    const offlineSync = await import('../services/offlineSyncService');
    const root = process.cwd();

    // 1. Package dependency and source integration checks
    const pkgJson = JSON.parse(fs.readFileSync(path.resolve(root, 'package.json'), 'utf-8'));
    assert.equal(Boolean(pkgJson.dependencies?.idb), true, 'idb package must be installed in dependencies');

    const offlineSyncSrc = fs.readFileSync(path.resolve(root, 'src/services/offlineSyncService.ts'), 'utf-8');
    const smsServiceSrc = fs.readFileSync(path.resolve(root, 'src/features/sms/services/smsFirestoreService.ts'), 'utf-8');
    const smsCtxSrc = fs.readFileSync(path.resolve(root, 'src/features/sms/context/SmsContext.tsx'), 'utf-8');
    const appSrc = fs.readFileSync(path.resolve(root, 'src/App.tsx'), 'utf-8');
    const syncModalSrc = fs.readFileSync(
      path.resolve(root, 'src/features/sms/components/OfflineSyncCenterModal.tsx'),
      'utf-8'
    );

    assert.equal(offlineSyncSrc.includes("from 'idb'"), true);
    assert.equal(offlineSyncSrc.includes('openDB'), true);
    assert.equal(smsServiceSrc.includes('syncOfflineQueueItemToFirestore'), true);
    assert.equal(smsServiceSrc.includes('getDocFromServer'), true);
    assert.equal(smsServiceSrc.includes('recordServerBaselinesBatch'), true);
    assert.equal(smsCtxSrc.includes('syncNow'), true);
    assert.equal(smsCtxSrc.includes('resolveSyncConflict'), true);
    assert.equal(smsCtxSrc.includes("window.addEventListener('online'"), true);
    assert.equal(smsCtxSrc.includes('OfflineSyncCenterModal'), true);
    assert.equal(
      appSrc.includes('You are offline. Data is saved locally and will sync when online.'),
      true
    );
    assert.equal(appSrc.includes('Sync Now'), true);
    assert.equal(syncModalSrc.includes('Keep Local Version'), true);
    assert.equal(syncModalSrc.includes('Keep Online Version'), true);

    // 2. IndexedDB queue behavior, FIFO order, coalescing, and create-then-delete cleanup
    offlineSync.resetInMemoryOfflineStoreForTests();

    const baseAtt = {
      id: '2026-11-27_cls_9a',
      date: '2026-11-27',
      classId: 'cls_9a',
      grade: 'Class 9',
      section: 'A',
      markedByUid: 't_1',
      markedByName: 'Ali',
      markedAt: '2026-11-27T08:00:00.000Z',
      records: { std_1: { status: 'present' } },
      summary: { total: 1, present: 1, absent: 0, leave: 0, late: 0, percentage: 100 },
      updatedAt: '2026-11-27T08:00:00.000Z',
    };
    await offlineSync.recordServerBaseline(
      'schools/sch_1/attendance/2026-11-27_cls_9a',
      baseAtt,
      baseAtt.updatedAt
    );

    await offlineSync.enqueueOfflineMutation({
      entityType: 'attendance',
      action: 'upsert',
      operation: 'saveAttendance',
      schoolId: 'sch_1',
      docPath: 'schools/sch_1/attendance/2026-11-27_cls_9a',
      recordId: '2026-11-27_cls_9a',
      recordLabel: 'Attendance · Class 9 - A (2026-11-27)',
      payload: {
        ...baseAtt,
        records: { std_1: { status: 'absent' } },
        summary: { total: 1, present: 0, absent: 1, leave: 0, late: 0, percentage: 0 },
      },
      baseUpdatedAt: baseAtt.updatedAt,
      baseSnapshot: baseAtt,
    });

    // Second offline edit to same attendance coalesces while preserving initial baseline
    await offlineSync.enqueueOfflineMutation({
      entityType: 'attendance',
      action: 'upsert',
      operation: 'saveAttendance',
      schoolId: 'sch_1',
      docPath: 'schools/sch_1/attendance/2026-11-27_cls_9a',
      recordId: '2026-11-27_cls_9a',
      recordLabel: 'Attendance · Class 9 - A (2026-11-27)',
      payload: {
        ...baseAtt,
        records: { std_1: { status: 'late' } },
        summary: { total: 1, present: 0, absent: 0, leave: 0, late: 1, percentage: 100 },
      },
    });

    await offlineSync.enqueueOfflineMutation({
      entityType: 'feePayment',
      action: 'upsert',
      operation: 'saveFeePayment',
      schoolId: 'sch_1',
      docPath: 'schools/sch_1/feePayments/pay_1',
      recordId: 'pay_1',
      recordLabel: 'Fee Payment · Student 1',
      payload: {
        id: 'pay_1',
        studentId: 'std_1',
        studentName: 'Student 1',
        month: '2026-11',
        paidAmount: 1500,
        pendingBalance: 0,
        status: 'paid',
      },
    });

    const tempStu = await offlineSync.enqueueOfflineMutation({
      entityType: 'student',
      action: 'upsert',
      operation: 'addStudent',
      schoolId: 'sch_1',
      docPath: 'schools/sch_1/students/std_temp_offline',
      recordId: 'std_temp_offline',
      recordLabel: 'Student Admission · Temp',
      payload: { id: 'std_temp_offline', fullName: 'Temp Student' },
    });
    assert.equal(Boolean(tempStu.id), true);

    // Deleting a student created while offline cancels its own pending upsert
    await offlineSync.enqueueOfflineMutation({
      entityType: 'student',
      action: 'delete',
      operation: 'deleteStudent',
      schoolId: 'sch_1',
      docPath: 'schools/sch_1/students/std_temp_offline',
      recordId: 'std_temp_offline',
      recordLabel: 'Delete Student · Temp',
      payload: { id: 'std_temp_offline' },
    });

    const queue = await offlineSync.getOfflineQueue();
    assert.equal(queue.length, 2);
    assert.equal(queue[0].recordId, '2026-11-27_cls_9a');
    assert.equal(queue[0].baseUpdatedAt, '2026-11-27T08:00:00.000Z');
    assert.equal(queue[0].payload.records.std_1.status, 'late');
    assert.equal(queue[1].recordId, 'pay_1');

    // 3. Conflict Detection Matrix
    const noConflictSameServer = offlineSync.detectOfflineConflict({
      action: 'upsert',
      baseUpdatedAt: baseAtt.updatedAt,
      baseSnapshot: baseAtt,
      localPayload: queue[0].payload,
      remoteExists: true,
      remoteData: { ...baseAtt, updatedAt: '2026-11-27T08:00:05.000Z' },
      remoteUpdatedAt: '2026-11-27T08:00:05.000Z',
    });
    assert.equal(noConflictSameServer.hasConflict, false);

    const serverModifiedOnline = offlineSync.detectOfflineConflict({
      action: 'upsert',
      baseUpdatedAt: baseAtt.updatedAt,
      baseSnapshot: baseAtt,
      localPayload: queue[0].payload,
      remoteExists: true,
      remoteData: {
        ...baseAtt,
        records: { std_1: { status: 'absent' } },
        summary: { total: 1, present: 0, absent: 1, leave: 0, late: 0, percentage: 0 },
        markedByName: 'Principal',
      },
      remoteUpdatedAt: '2026-11-27T09:15:00.000Z',
    });
    assert.equal(serverModifiedOnline.hasConflict, true);

    const concurrentCreateOffline = offlineSync.detectOfflineConflict({
      action: 'upsert',
      localPayload: { ...baseAtt, records: { std_1: { status: 'late' } } },
      remoteExists: true,
      remoteData: baseAtt,
      remoteUpdatedAt: '2026-11-27T09:00:00.000Z',
    });
    assert.equal(concurrentCreateOffline.hasConflict, true);

    const idempotentRetry = offlineSync.detectOfflineConflict({
      action: 'upsert',
      localPayload: baseAtt,
      remoteExists: true,
      remoteData: { ...baseAtt, updatedAt: '2026-11-27T09:05:00.000Z' },
      remoteUpdatedAt: '2026-11-27T09:05:00.000Z',
    });
    assert.equal(idempotentRetry.hasConflict, false);

    const deletedOnlineConflict = offlineSync.detectOfflineConflict({
      action: 'upsert',
      baseUpdatedAt: baseAtt.updatedAt,
      baseSnapshot: baseAtt,
      localPayload: queue[0].payload,
      remoteExists: false,
      remoteData: null,
    });
    assert.equal(deletedOnlineConflict.hasConflict, true);

    const diffRows = offlineSync.buildConflictComparisonFields({
      ...queue[0],
      status: 'conflict',
      remoteSnapshot: { ...baseAtt, markedByName: 'Principal' },
      remoteUpdatedAt: '2026-11-27T09:15:00.000Z',
    });
    assert.equal(diffRows.some((r) => r.label === 'Marked By' && r.changed), true);

    offlineSync.resetInMemoryOfflineStoreForTests();
    console.log('✅ PASS: Offline Data Sync (IndexedDB Queue, Coalescing & Conflict Detection) Tests');
  }

  // Test 28: Android APK & Mobile Responsive UI (Sidebar Scroll, Mobile Bottom Nav & Safe Viewport Guards)
  {
    const fs = await import('fs');
    const path = await import('path');
    const root = process.cwd();
    const indexHtmlSrc = fs.readFileSync(path.resolve(root, 'index.html'), 'utf-8');
    const indexCssSrc = fs.readFileSync(path.resolve(root, 'src/index.css'), 'utf-8');
    const appSrc = fs.readFileSync(path.resolve(root, 'src/App.tsx'), 'utf-8');
    const classesSrc = fs.readFileSync(
      path.resolve(root, 'src/features/sms/components/ClassesManagement.tsx'),
      'utf-8'
    );
    const teacherMgmtSrc = fs.readFileSync(
      path.resolve(root, 'src/features/sms/components/TeacherManagement.tsx'),
      'utf-8'
    );
    const studentDirSrc = fs.readFileSync(
      path.resolve(root, 'src/features/sms/components/StudentDirectory.tsx'),
      'utf-8'
    );
    const sidebarSrc = fs.readFileSync(path.resolve(root, 'src/components/Sidebar.tsx'), 'utf-8');

    // 1. Viewport safe-area cover & mobile sidebar scroll rules
    assert.equal(indexHtmlSrc.includes('viewport-fit=cover'), true);
    assert.equal(indexCssSrc.includes('.app-sidebar'), true);
    assert.equal(indexCssSrc.includes('overflow-y: auto;'), true);
    assert.equal(indexCssSrc.includes('max-height: 100dvh;'), true);
    assert.equal(indexCssSrc.includes('.app-bottom-nav'), true);
    assert.equal(indexCssSrc.includes('body.printing-mode .app-bottom-nav'), true);

    // 2. Sidebar drawer & inner scroll container fixes in Sidebar.tsx
    assert.equal(sidebarSrc.includes('h-[100dvh] max-h-[100dvh] overflow-y-auto overscroll-contain'), true);
    assert.equal(sidebarSrc.includes('flex-1 min-h-0 min-w-0 overflow-y-auto overflow-x-hidden'), true);
    assert.equal(appSrc.includes('pb-24 lg:py-6'), true);

    // 3. Mobile-only Bottom Navigation Bar with 5 core items (Home, Profile, Sync, Notices, More)
    assert.equal(appSrc.includes('aria-label="Mobile Bottom Navigation"'), true);
    assert.equal(appSrc.includes('app-bottom-nav no-print lg:hidden fixed bottom-0'), true);
    assert.equal(appSrc.includes('>Home<'), true);
    assert.equal(appSrc.includes('>Profile<'), true);
    assert.equal(appSrc.includes('>Sync<'), true);
    assert.equal(appSrc.includes('>Notices<'), true);
    assert.equal(appSrc.includes('>More<'), true);

    // 4. Responsive scrollable modals across core SMS components (safe at 375px / 414px)
    assert.equal(classesSrc.includes('max-h-[90dvh] overflow-y-auto'), true);
    assert.equal(teacherMgmtSrc.includes('max-h-[90dvh] overflow-y-auto'), true);
    assert.equal(studentDirSrc.includes('max-h-[90dvh] overflow-y-auto'), true);

    console.log('✅ PASS: Android APK & Mobile Responsive Sidebar Scroll, Bottom Nav & Modal Viewport Tests');
  }

  // Test 29: Salary & Payroll Module (Calculations, History Tracker, RBAC, Firestore Rules & PDF Export)
  {
    const root = process.cwd();
    const {
      buildPayrollMonthKey,
      buildPayslipDocId,
      buildPayslipFromStructure,
      calculateSalaryTotals,
      buildEmployeeYearlyPayrollTracker,
      doesPayslipBelongToUser,
      numberToRupeesWords,
    } = await import('../features/sms/utils/payrollCalculations');

    // 1. Net Salary = (Basic + Allowances) - Deductions + Adjustments
    const baseTotals = calculateSalaryTotals({
      basicSalary: 60000,
      allowances: [
        { id: 'hra', label: 'House Rent', amount: 12000 },
        { id: 'med', label: 'Medical', amount: 5000 },
        { id: 'trp', label: 'Transport', amount: 4000 },
      ],
      deductions: [
        { id: 'tax', label: 'Income Tax', amount: 1500 },
        { id: 'gpf', label: 'Provident Fund', amount: 3500 },
        { id: 'loan', label: 'Loan', amount: 2000 },
      ],
    });
    assert.equal(baseTotals.totalAllowances, 21000);
    assert.equal(baseTotals.grossSalary, 81000);
    assert.equal(baseTotals.totalDeductions, 7000);
    assert.equal(baseTotals.netSalary, 74000);

    // Pre-finalization individual salary bonus/deduction adjustment & floor-at-zero guard
    const bonusTotals = calculateSalaryTotals({
      basicSalary: 60000,
      allowances: [{ id: 'hra', label: 'House Rent', amount: 12000 }],
      deductions: [{ id: 'tax', label: 'Tax', amount: 2000 }],
      adjustmentAmount: 5000,
    });
    assert.equal(bonusTotals.netSalary, 75000);

    const floorTotals = calculateSalaryTotals({
      basicSalary: 10000,
      allowances: [],
      deductions: [{ id: 'loan', label: 'Loan', amount: 15000 }],
      adjustmentAmount: -1000,
    });
    assert.equal(floorTotals.netSalary, 0, 'Net salary should clamp cleanly at 0');

    // 2. Monthly Payslip Builder & 12-Month Tracker
    const sampleStructure: any = {
      id: 'emp_01',
      schoolId: 'sch_1',
      employeeId: 'emp_01',
      employeeUid: 'uid_teacher_1',
      employeeName: 'Ms. Hina',
      employeeEmail: 'hina@seld.gos.pk',
      designation: 'HST Science',
      employeeType: 'teaching',
      basicSalary: 50000,
      allowances: [{ id: 'a1', label: 'House Rent', amount: 8000 }],
      deductions: [{ id: 'd1', label: 'Provident Fund', amount: 3000 }],
      totalAllowances: 8000,
      grossSalary: 58000,
      totalDeductions: 3000,
      netSalary: 55000,
    };
    const novKey = buildPayrollMonthKey(2026, 11);
    assert.equal(novKey, '2026-11');
    assert.equal(buildPayslipDocId(novKey, 'emp_01'), '2026-11__emp_01');

    const draftSlip = buildPayslipFromStructure(sampleStructure, {
      schoolId: 'sch_1',
      month: novKey,
    });
    assert.equal(draftSlip.netSalary, 55000);
    assert.equal(draftSlip.status, 'draft');
    assert.equal(draftSlip.isFinalized, false);

    const octPaidSlip = {
      ...draftSlip,
      id: '2026-10__emp_01',
      month: '2026-10',
      monthNumber: 10,
      status: 'paid' as const,
      isFinalized: true,
    };
    const decFinalizedSlip = {
      ...draftSlip,
      id: '2026-12__emp_01',
      month: '2026-12',
      monthNumber: 12,
      status: 'finalized' as const,
      isFinalized: true,
    };
    const tracker = buildEmployeeYearlyPayrollTracker('emp_01', 2026, [octPaidSlip, decFinalizedSlip]);
    assert.equal(tracker.length, 12);
    assert.equal(tracker[9].trackerState, 'paid'); // Oct
    assert.equal(tracker[10].trackerState, 'unpaid'); // Nov
    assert.equal(tracker[11].trackerState, 'pending'); // Dec

    // 3. Teacher payslip ownership check & words formatter
    assert.equal(
      doesPayslipBelongToUser(draftSlip, { uid: 'uid_teacher_1', email: 'other@seld.gos.pk' }),
      true
    );
    assert.equal(
      doesPayslipBelongToUser(draftSlip, { uid: 'someone_else', email: 'HINA@seld.gos.pk' }),
      true
    );
    assert.equal(
      doesPayslipBelongToUser(draftSlip, { uid: 'someone_else', email: 'other@seld.gos.pk' }),
      false
    );
    assert.equal(numberToRupeesWords(55000), 'Rupees Fifty-Five Thousand Only');

    // 4. Firestore rules, Service layer, UI & RBAC checks
    const rulesSrc = fs.readFileSync(path.resolve(root, 'firestore.rules'), 'utf-8');
    const serviceSrc = fs.readFileSync(
      path.resolve(root, 'src/features/sms/services/smsFirestoreService.ts'),
      'utf-8'
    );
    const smsCtxSrc = fs.readFileSync(
      path.resolve(root, 'src/features/sms/context/SmsContext.tsx'),
      'utf-8'
    );
    const appSrc = fs.readFileSync(path.resolve(root, 'src/App.tsx'), 'utf-8');
    const payrollSrc = fs.readFileSync(
      path.resolve(root, 'src/features/sms/components/SalaryPayroll.tsx'),
      'utf-8'
    );
    const payslipModalSrc = fs.readFileSync(
      path.resolve(root, 'src/features/sms/components/PayslipPreviewModal.tsx'),
      'utf-8'
    );
    const teacherProfileSrc = fs.readFileSync(
      path.resolve(root, 'src/features/sms/components/TeacherProfile.tsx'),
      'utf-8'
    );

    assert.equal(rulesSrc.includes('match /salaryStructures/{employeeId}'), true);
    assert.equal(rulesSrc.includes('match /payrollSettings/{settingId}'), true);
    assert.equal(rulesSrc.includes('match /payslips/{payslipId}'), true);
    assert.equal(rulesSrc.includes('function isTeacherPayslipPortalEnabled(schoolId)'), true);
    assert.equal(serviceSrc.includes('saveSalaryStructureToFirestore'), true);
    assert.equal(serviceSrc.includes('savePayslipToFirestore'), true);
    assert.equal(serviceSrc.includes('fetchTeacherOwnPayslipsFromFirestore'), true);
    assert.equal(smsCtxSrc.includes('canAccessSalaryPayroll'), true);
    assert.equal(smsCtxSrc.includes('canViewOwnPayslips'), true);
    assert.equal(smsCtxSrc.includes('ownTeacherPayslips'), true);
    assert.equal(appSrc.includes('path="/sms/salary"'), true);
    assert.equal(appSrc.includes('requirePayrollAccess'), true);
    assert.equal(payrollSrc.includes('Salary Structure'), true);
    assert.equal(payrollSrc.includes('Generate'), true);
    assert.equal(payrollSrc.includes('Salary History'), true);
    assert.equal(payslipModalSrc.includes('exportA4ElementAsPdf'), true);
    assert.equal(payslipModalSrc.includes('triggerPrintDocument'), true);
    assert.equal(teacherProfileSrc.includes('ownTeacherPayslips'), true);
    assert.equal(teacherProfileSrc.includes('PayslipPreviewModal'), true);

    console.log('✅ PASS: Salary & Payroll Calculations, Monthly Tracker, RBAC, Firestore Rules & PDF Tests');
  }

  // Test 30: Deep SMS AI Integration (Lesson Plans, Question Papers, Smart Context Linking & Strict RBAC)
  {
    console.log('\n--- Test 30: AI Lesson Planner & Question Paper SMS Integration ---');

    // 1. Smart Grade Normalization & Syllabus Auto-Population
    assert.equal(normalizeSmsGradeToSyllabusClassName('Grade 9'), 'Class 9');
    assert.equal(normalizeSmsGradeToSyllabusClassName('IX'), 'Class 9');
    assert.equal(normalizeSmsGradeToSyllabusClassName('ECE / Prep'), 'KG');
    assert.equal(normalizeSmsGradeToSyllabusClassName('Class 10'), 'Class 10');

    const baseOfflinePlan = buildSmsOfflineFallbackLessonPlan({
      board: 'Sindh STBB',
      section: 'Secondary',
      className: 'Class 9',
      subject: 'Physics',
      chapter: 'Chapter 2: Kinematics',
      topic: 'Uniform Acceleration',
      duration: '40 Minutes',
      planType: 'Daily',
    });

    const mockPresets = [
      {
        id: 'p1',
        board: 'Sindh STBB' as const,
        section: 'Secondary' as const,
        className: 'Class 9',
        subject: 'Physics',
        chapter: 'Chapter 2: Kinematics',
        topic: 'Uniform Acceleration',
        duration: '40 Minutes',
        planType: 'Daily' as const,
        ...baseOfflinePlan,
      },
      {
        id: 'p2',
        board: 'Sindh STBB' as const,
        section: 'Middle' as const,
        className: 'Class 6',
        subject: 'Science',
        chapter: 'Chapter 1: Cells',
        topic: 'Animal Cell',
        duration: '40 Minutes',
        planType: 'Daily' as const,
        ...baseOfflinePlan,
      },
    ];

    const class9Filtered = filterSyllabusPresetsForClass(mockPresets, 'Grade 9', 'Sindh STBB');
    assert.equal(class9Filtered.length, 1);
    assert.equal(class9Filtered[0].subject, 'Physics');

    const extracted = extractSyllabusStructureForClass(mockPresets, 'IX', 'Sindh STBB', 'Physics');
    assert.deepEqual(extracted.subjects, ['Physics']);
    assert.deepEqual(extracted.chapters, ['Chapter 2: Kinematics']);
    assert.equal(extracted.topics.length, 1);

    // 2. Smart Context Injection from Lesson Plans -> Question Paper Generation
    const lpAssignedShared: SchoolLessonPlan = {
      id: 'lp_9a_1',
      schoolId: 'sch_1',
      classId: 'cls_9a',
      grade: 'Class 9',
      section: 'A',
      teacherId: 't_1',
      teacherName: 'Sir Ahmed',
      board: 'Sindh STBB',
      curriculumSection: 'Secondary',
      subject: 'Physics',
      chapter: 'Chapter 2: Kinematics',
      topic: 'Equations of Motion',
      duration: '40 Minutes',
      planType: 'Daily',
      ...baseOfflinePlan,
      sharedWithParents: true,
    };
    const lpAssignedPrivate: SchoolLessonPlan = {
      ...lpAssignedShared,
      id: 'lp_9a_2',
      topic: 'Scalars vs Vectors',
      sharedWithParents: false,
    };
    const lpOtherClassShared: SchoolLessonPlan = {
      ...lpAssignedShared,
      id: 'lp_10a_1',
      classId: 'cls_10a',
      grade: 'Class 10',
      topic: 'Simple Harmonic Motion',
      sharedWithParents: true,
    };

    const injectedContext = buildSmartSyllabusContextFromLessonPlans({
      plans: [lpAssignedShared, lpAssignedPrivate],
      manualNotes: 'Focus on graphical proofs',
    });
    assert.equal(injectedContext.includes('Equations of Motion'), true);
    assert.equal(injectedContext.includes('Scalars vs Vectors'), true);
    assert.equal(injectedContext.includes('Focus on graphical proofs'), true);
    assert.equal(injectedContext.length <= 2400, true);

    const offlinePaper = buildSmsOfflineFallbackQuestionPaper({
      className: 'Class 9 (A)',
      subject: 'Physics',
      difficulty: 'Medium',
      totalMarks: 50,
      timeAllowed: '2 Hours',
      language: 'English',
      syllabusCovered: injectedContext,
    });
    assert.equal(offlinePaper.totalMarks, 50);
    assert.equal(
      offlinePaper.sectionAMarks + offlinePaper.sectionBMarks + offlinePaper.sectionCMarks,
      50
    );

    const allPlans = [lpAssignedShared, lpAssignedPrivate, lpOtherClassShared];
    const qpAssigned: SchoolQuestionPaper = {
      id: 'qp_9a_1',
      schoolId: 'sch_1',
      examId: 'exam_1',
      examTitle: 'Mid Term 2026',
      attachedToExam: true,
      classId: 'cls_9a',
      className: 'Class 9 - A',
      grade: 'Class 9',
      subject: 'Physics',
      difficulty: 'Medium',
      totalMarks: 50,
      timeAllowed: '2 Hours',
      language: 'English',
      syllabusCovered: injectedContext,
      linkedLessonPlanIds: ['lp_9a_1'],
      paper: offlinePaper,
      createdByUid: 't_1',
      createdByName: 'Sir Ahmed',
    };
    const qpOtherClass: SchoolQuestionPaper = {
      ...qpAssigned,
      id: 'qp_10a_1',
      classId: 'cls_10a',
      className: 'Class 10 - A',
      grade: 'Class 10',
      attachedToExam: false,
    };
    const allPapers = [qpAssigned, qpOtherClass];

    // 3. Strict RBAC Matrix Verification
    // Teachers: assigned classes only
    assert.deepEqual(
      filterLessonPlansForRole(allPlans, { role: 'teacher', assignedClassIds: ['cls_9a'] }).map((p) => p.id),
      ['lp_9a_1', 'lp_9a_2']
    );
    assert.deepEqual(
      filterQuestionPapersForRole(allPapers, { role: 'teacher', assignedClassIds: ['cls_9a'] }).map((p) => p.id),
      ['qp_9a_1']
    );
    // Admins: all school plans & papers
    assert.equal(filterLessonPlansForRole(allPlans, { role: 'admin' }).length, 3);
    assert.equal(filterQuestionPapersForRole(allPapers, { role: 'admin' }).length, 2);
    // Parents: ONLY shared plans for child's class; ZERO question papers
    assert.deepEqual(
      filterLessonPlansForRole(allPlans, { role: 'parent', childClassId: 'cls_9a' }).map((p) => p.id),
      ['lp_9a_1']
    );
    assert.equal(filterQuestionPapersForRole(allPapers, { role: 'parent' }).length, 0);
    // Super Admin & Read-Only Impersonation: ZERO access to school-level AI content
    assert.equal(filterLessonPlansForRole(allPlans, { role: 'super-admin', isSuperAdmin: true }).length, 0);
    assert.equal(filterQuestionPapersForRole(allPapers, { role: 'super-admin', isSuperAdmin: true }).length, 0);
    assert.equal(
      filterLessonPlansForRole(allPlans, { role: 'admin', isReadOnlyImpersonation: true }).length,
      0
    );
    assert.equal(
      filterQuestionPapersForRole(allPapers, { role: 'admin', isReadOnlyImpersonation: true }).length,
      0
    );
    // Exam Attachment lookup
    assert.deepEqual(
      getAttachedQuestionPapersForExam(allPapers, 'exam_1').map((p) => p.id),
      ['qp_9a_1']
    );

    // 4. Wiring, Firestore Rules, Sanitization & Print/PDF Checks
    const root = process.cwd();
    const rulesSrc = fs.readFileSync(path.resolve(root, 'firestore.rules'), 'utf-8');
    const serviceSrc = fs.readFileSync(
      path.resolve(root, 'src/features/sms/services/smsFirestoreService.ts'),
      'utf-8'
    );
    const smsCtxSrc = fs.readFileSync(
      path.resolve(root, 'src/features/sms/context/SmsContext.tsx'),
      'utf-8'
    );
    const dashboardSrc = fs.readFileSync(
      path.resolve(root, 'src/features/sms/components/SmsDashboard.tsx'),
      'utf-8'
    );
    const parentDashSrc = fs.readFileSync(
      path.resolve(root, 'src/features/sms/components/ParentDashboard.tsx'),
      'utf-8'
    );
    const examsSrc = fs.readFileSync(
      path.resolve(root, 'src/features/sms/components/ExamsResults.tsx'),
      'utf-8'
    );
    const lpCompSrc = fs.readFileSync(
      path.resolve(root, 'src/features/sms/components/SmsLessonPlansSection.tsx'),
      'utf-8'
    );
    const qpCompSrc = fs.readFileSync(
      path.resolve(root, 'src/features/sms/components/ExamQuestionPapersSection.tsx'),
      'utf-8'
    );

    assert.equal(rulesSrc.includes('match /lessonPlans/{planId}'), true);
    assert.equal(rulesSrc.includes('match /questionPapers/{paperId}'), true);
    assert.equal(rulesSrc.includes('isSchoolParentInClass(schoolId, existing().get(\'classId\', \'\'))'), true);
    assert.equal(serviceSrc.includes('saveSchoolLessonPlanToFirestore'), true);
    assert.equal(serviceSrc.includes('saveSchoolQuestionPaperToFirestore'), true);
    assert.equal(serviceSrc.includes('fetchSharedLessonPlansForParentFromFirestore'), true);
    assert.equal(serviceSrc.includes('fetchPublicSyllabusForClassFromFirestore'), true);
    assert.equal(smsCtxSrc.includes('saveSchoolLessonPlan'), true);
    assert.equal(smsCtxSrc.includes('saveSchoolQuestionPaper'), true);
    assert.equal(smsCtxSrc.includes('attachQuestionPaperToExam'), true);
    assert.equal(dashboardSrc.includes('AiHomeworkGenerator'), true);
    assert.equal(dashboardSrc.includes('SmsLessonPlansSection'), false);
    assert.equal(parentDashSrc.includes('Class Syllabus &amp; Shared Lesson Overview'), true);
    assert.equal(examsSrc.includes('Generate Question Paper with AI'), true);
    assert.equal(examsSrc.includes('ExamQuestionPapersSection'), true);
    assert.equal(lpCompSrc.includes('My Lesson Plans (AI Integrated)'), true);
    assert.equal(qpCompSrc.includes('Print Question Paper'), true);
    assert.equal(qpCompSrc.includes('exportA4ElementAsPdf'), true);

    console.log('✅ PASS: AI Lesson Planner & Question Paper SMS Integration, Smart Linking & RBAC Tests');
  }

  // Test 31: Strict Approved-Employee Salary Validation, Audit History Log & Teacher Salary Notifications
  {
    console.log('\n--- Test 31: Salary Strict Employee Selection, Validation, Audit Log & Teacher Notifications ---');

    const teachersList = [
      {
        id: 'uid_teacher_a',
        name: 'Sir Tariq Mehmood',
        designation: 'PST',
        email: 'tariq@seld.gos.pk',
        phone: '03001112233',
        status: 'active' as const,
        assignedClasses: ['cls_9a'],
      },
      {
        id: 'uid_resigned_teacher',
        name: 'Resigned Former Teacher',
        designation: 'JEST',
        email: 'resigned@seld.gos.pk',
        status: 'resigned' as const,
        assignedClasses: [],
      },
    ];
    const staffUsersList: UserProfile[] = [
      {
        uid: 'uid_admin_a',
        email: 'admin@seld.gos.pk',
        fullName: 'Asif Ali',
        role: 'admin',
        schoolId: 'school_gbps_1',
        status: 'active',
        designation: 'Headmaster',
        assignedClassIds: [],
      },
      {
        uid: 'uid_pending_teacher',
        email: 'pending@seld.gos.pk',
        fullName: 'Unapproved Applicant',
        role: 'teacher',
        schoolId: 'school_gbps_1',
        status: 'pending',
        designation: 'JEST',
        assignedClassIds: [],
      },
      {
        uid: 'uid_other_school_teacher',
        email: 'external@seld.gos.pk',
        fullName: 'External Teacher',
        role: 'teacher',
        schoolId: 'school_other_2',
        status: 'active',
        designation: 'HST',
        assignedClassIds: [],
      },
    ];

    // 1. Only verified active members of school_gbps_1 appear in dropdown roster
    const approved = buildApprovedSchoolEmployees({
      schoolId: 'school_gbps_1',
      teachers: teachersList,
      staffUsers: staffUsersList,
    });
    assert.equal(approved.length, 2);
    assert.equal(approved.some((e) => e.employeeName === 'Sir Tariq Mehmood'), true);
    assert.equal(approved.some((e) => e.employeeName === 'Asif Ali'), true);
    assert.equal(approved.some((e) => e.employeeName === 'Resigned Former Teacher'), false);
    assert.equal(approved.some((e) => e.employeeName === 'Unapproved Applicant'), false);
    assert.equal(approved.some((e) => e.employeeName === 'External Teacher'), false);

    // 2. Random / unapproved employee rejected with exact error message
    const badCheck = validateApprovedSalaryEmployee({
      employeeId: 'random_person_999',
      employeeEmail: 'nobody@example.com',
      approvedEmployees: approved,
    });
    assert.equal(badCheck.valid, false);
    assert.equal(badCheck.error, EMPLOYEE_NOT_FOUND_IN_SCHOOL_ERROR);

    const goodCheck = validateApprovedSalaryEmployee({
      employeeId: 'uid_teacher_a',
      approvedEmployees: approved,
    });
    assert.equal(goodCheck.valid, true);
    assert.equal(goodCheck.matchedEmployee?.employeeName, 'Sir Tariq Mehmood');

    // 3. Audit Feed tracks created & updated events with Admin actor and timestamp
    const feed = buildSalaryStructureAuditFeed([
      {
        id: 'uid_teacher_a',
        schoolId: 'school_gbps_1',
        employeeId: 'uid_teacher_a',
        employeeUid: 'uid_teacher_a',
        employeeName: 'Sir Tariq Mehmood',
        employeeEmail: 'tariq@seld.gos.pk',
        designation: 'PST',
        employeeType: 'teaching',
        basicSalary: 35000,
        allowances: [],
        deductions: [],
        totalAllowances: 0,
        grossSalary: 35000,
        totalDeductions: 0,
        netSalary: 35000,
        createdByName: 'Asif Ali',
        updatedByName: 'Asif Ali',
        createdAt: '2026-11-26T09:00:00.000Z',
        updatedAt: '2026-11-27T10:00:00.000Z',
        auditTrail: [
          {
            id: 'a2',
            action: 'updated',
            actorUid: 'uid_admin_a',
            actorName: 'Asif Ali',
            timestamp: '2026-11-27T10:00:00.000Z',
            basicSalary: 35000,
            netSalary: 35000,
          },
          {
            id: 'a1',
            action: 'created',
            actorUid: 'uid_admin_a',
            actorName: 'Asif Ali',
            timestamp: '2026-11-26T09:00:00.000Z',
            basicSalary: 30000,
            netSalary: 30000,
          },
        ],
      },
    ]);
    assert.equal(feed.length, 2);
    assert.equal(feed[0].action, 'updated');
    assert.equal(feed[0].actorName, 'Asif Ali');
    assert.equal(feed[1].action, 'created');

    // 4. Static Verification across Rules, Services, Context, Payroll UI & TeacherProfile
    const root = process.cwd();
    const rulesSrc = fs.readFileSync(path.resolve(root, 'firestore.rules'), 'utf-8');
    const serviceSrc = fs.readFileSync(
      path.resolve(root, 'src/features/sms/services/smsFirestoreService.ts'),
      'utf-8'
    );
    const payrollSrc = fs.readFileSync(
      path.resolve(root, 'src/features/sms/components/SalaryPayroll.tsx'),
      'utf-8'
    );
    const teacherProfileSrc = fs.readFileSync(
      path.resolve(root, 'src/features/sms/components/TeacherProfile.tsx'),
      'utf-8'
    );
    const dashSrc = fs.readFileSync(
      path.resolve(root, 'src/features/sms/components/SmsDashboard.tsx'),
      'utf-8'
    );

    assert.equal(rulesSrc.includes('isSchoolMember(schoolId)'), true);
    assert.equal(rulesSrc.includes("'auditTrail'"), true);
    assert.equal(serviceSrc.includes('fetchApprovedSchoolStaffUsersFromFirestore'), true);
    assert.equal(serviceSrc.includes('fetchTeacherOwnSalaryStructureFromFirestore'), true);
    assert.equal(serviceSrc.includes('subscribeTeacherOwnPayrollFromFirestore'), true);
    assert.equal(payrollSrc.includes('Select Verified School Teacher / Active Staff'), true);
    assert.equal(payrollSrc.includes('Salary Structure Audit Log'), true);
    assert.equal(teacherProfileSrc.includes('hasUnreadSalaryStructureUpdate'), true);
    assert.equal(teacherProfileSrc.includes('Your salary structure has been updated by Admin'), true);
    assert.equal(dashSrc.includes('hasUnreadSalaryStructureUpdate'), true);

    console.log('✅ PASS: Strict Approved-Employee Salary Validation, Audit History & Teacher Auto-Sync Notification Tests');
  }

  // Test 32: React Router v7 Migration, ProtectedRoute RBAC Guards, Dynamic URL Params & Smart Routing Paths
  {
    console.log('\n--- Test 32: React Router Migration & ProtectedRoute RBAC Tests ---');
    const fs = await import('fs');
    const path = await import('path');
    const { getRoutePathForTool, navigateBySmartRoute } = await import('./smartRouting');
    const {
      evaluateRouteAccess,
      sanitizePostLoginRedirectPath,
      savePostLoginRedirectPath,
      consumePostLoginRedirectPath,
      getPostLoginRedirectPath,
      clearPostLoginRedirectPath,
      POST_LOGIN_REDIRECT_STORAGE_KEY,
    } = await import('../components/ProtectedRoute');

    // 1. Canonical route path resolution & navigateBySmartRoute helper
    assert.equal(getRoutePathForTool('dashboard'), '/dashboard');
    assert.equal(getRoutePathForTool('sms-dashboard'), '/sms');
    assert.equal(getRoutePathForTool('sms-classes'), '/sms/classes');
    assert.equal(getRoutePathForTool('sms-students'), '/sms/students');
    assert.equal(getRoutePathForTool('sms-attendance'), '/sms/attendance');
    assert.equal(getRoutePathForTool('sms-fees'), '/sms/fees');
    assert.equal(getRoutePathForTool('sms-exams'), '/sms/exams');
    assert.equal(getRoutePathForTool('sms-timetable'), '/sms/timetable');
    assert.equal(getRoutePathForTool('sms-homework'), '/sms/homework');
    assert.equal(getRoutePathForTool('sms-payroll'), '/sms/salary');
    assert.equal(getRoutePathForTool('sms-profile'), '/sms/profile');
    assert.equal(getRoutePathForTool('super-admin'), '/super-admin');
    assert.equal(getRoutePathForTool('lesson-plan'), '/teacher/lesson-planner');
    assert.equal(getRoutePathForTool('question-paper'), '/teacher/question-paper');
    assert.equal(getRoutePathForTool('sms-parent'), '/parent/dashboard');
    assert.equal(getRoutePathForTool('sms-student-portal'), '/student/dashboard');

    const adminSmart = determineSmartRoute(
      { email: 'principal@school.pk', uid: 'p_1' },
      { uid: 'p_1', email: 'principal@school.pk', fullName: 'Principal', role: 'admin', status: 'active', schoolId: 'sch_1', assignedClassIds: [] },
      []
    );
    assert.equal(adminSmart.targetPath, '/sms');

    let capturedPath = '';
    let capturedOpts: { replace?: boolean } | undefined;
    navigateBySmartRoute(
      (to, opts) => {
        capturedPath = to;
        capturedOpts = opts;
      },
      adminSmart
    );
    assert.equal(capturedPath, '/sms');
    assert.equal(capturedOpts?.replace, true);

    // 2. ProtectedRoute RBAC & Role Isolation evaluation
    // Unauthenticated blocked to '/'
    const unauthDecision = evaluateRouteAccess(
      { isAuthenticated: false, effectiveRole: 'general' },
      { allowedRoles: ['admin'] }
    );
    assert.equal(unauthDecision.allowed, false);
    assert.equal(unauthDecision.redirectTo, '/');

    // Teacher blocked from Salary & Payroll -> redirects to /dashboard with error message
    const teacherSalaryDecision = evaluateRouteAccess(
      {
        isAuthenticated: true,
        effectiveRole: 'teacher',
        isAffiliated: true,
        canAccessSalaryPayroll: false,
      },
      {
        allowedRoles: ['admin', 'principal', 'super-admin'],
        requirePayrollAccess: true,
        requireAffiliated: true,
      }
    );
    assert.equal(teacherSalaryDecision.allowed, false);
    assert.equal(teacherSalaryDecision.redirectTo, '/dashboard');
    assert.equal(Boolean(teacherSalaryDecision.reason && teacherSalaryDecision.reason.includes('Access Denied')), true);

    // School Admin allowed on Salary & Payroll
    const adminSalaryDecision = evaluateRouteAccess(
      {
        isAuthenticated: true,
        effectiveRole: 'admin',
        isAffiliated: true,
        canAccessSalaryPayroll: true,
      },
      {
        allowedRoles: ['admin', 'principal', 'super-admin'],
        requirePayrollAccess: true,
        requireAffiliated: true,
      }
    );
    assert.equal(adminSalaryDecision.allowed, true);

    // Non-super-admin blocked from /super-admin
    const adminSuperDecision = evaluateRouteAccess(
      { isAuthenticated: true, effectiveRole: 'admin', isAffiliated: true },
      { allowedRoles: ['super-admin'] }
    );
    assert.equal(adminSuperDecision.allowed, false);
    assert.equal(adminSuperDecision.redirectTo, '/dashboard');

    // Super Admin allowed on /sms ONLY while impersonating
    const superNoImpersonateSms = evaluateRouteAccess(
      { isAuthenticated: true, effectiveRole: 'super-admin', isImpersonating: false },
      { allowedRoles: ['admin', 'principal', 'teacher'], requireAffiliated: true, allowDuringImpersonation: true }
    );
    assert.equal(superNoImpersonateSms.allowed, false);

    const superWithImpersonateSms = evaluateRouteAccess(
      { isAuthenticated: true, effectiveRole: 'super-admin', isImpersonating: true },
      { allowedRoles: ['admin', 'principal', 'teacher'], requireAffiliated: true, allowDuringImpersonation: true }
    );
    assert.equal(superWithImpersonateSms.allowed, true);

    // Parent strictly blocked from Student/SMS routes
    const parentToStudentDecision = evaluateRouteAccess(
      { isAuthenticated: true, effectiveRole: 'parent' },
      { allowedRoles: ['student'] }
    );
    assert.equal(parentToStudentDecision.allowed, false);
    assert.equal(parentToStudentDecision.redirectTo, '/dashboard');

    // 3. Source-level Verification: React Router hooks, routes, links, dynamic params, no legacy activeTool/selectTool state
    const root = process.cwd();
    const pkgJson = JSON.parse(fs.readFileSync(path.resolve(root, 'package.json'), 'utf-8'));
    assert.equal(Boolean(pkgJson.dependencies?.['react-router-dom']), true);

    const appSrc = fs.readFileSync(path.resolve(root, 'src/App.tsx'), 'utf-8');
    const studentDirSrc = fs.readFileSync(
      path.resolve(root, 'src/features/sms/components/StudentDirectory.tsx'),
      'utf-8'
    );
    const sidebarSrc = fs.readFileSync(path.resolve(root, 'src/components/Sidebar.tsx'), 'utf-8');
    const examsSrc = fs.readFileSync(
      path.resolve(root, 'src/features/sms/components/ExamsResults.tsx'),
      'utf-8'
    );

    assert.equal(appSrc.includes('<BrowserRouter>'), true);
    assert.equal(appSrc.includes('<Routes>'), true);
    assert.equal(appSrc.includes('useNavigate'), true);
    assert.equal(appSrc.includes('useLocation'), true);
    assert.equal(appSrc.includes('useParams'), true);
    assert.equal(appSrc.includes('<Link'), true);
    assert.equal(appSrc.includes('activeTool'), false, 'activeTool state must be completely removed from App.tsx');
    assert.equal(appSrc.includes('selectTool'), false, 'selectTool helper must be completely removed from App.tsx');

    for (const expectedRoute of [
      'path="/"',
      'path="/dashboard"',
      'path="/sms"',
      'path="/sms/classes"',
      'path="/sms/students"',
      'path="/sms/students/:studentId"',
      'path="/sms/attendance"',
      'path="/sms/fees"',
      'path="/sms/exams"',
      'path="/sms/exams/:examId/report/:studentId"',
      'path="/sms/timetable"',
      'path="/sms/homework"',
      'path="/sms/salary"',
      'path="/sms/profile"',
      'path="/super-admin"',
      'path="/teacher/lesson-planner"',
      'path="/teacher/question-paper"',
      'path="/parent/dashboard"',
      'path="/student/dashboard"',
      'path="*"',
    ]) {
      assert.equal(appSrc.includes(expectedRoute), true, `Missing route definition: ${expectedRoute}`);
    }

    const viteConfigSrc = fs.readFileSync(path.resolve(root, 'vite.config.ts'), 'utf-8');
    assert.equal(viteConfigSrc.includes("isElectronTarget ? './' : '/'"), true, 'Web builds must use root / base so nested React Router routes do not break relative asset loading');
    assert.equal(appSrc.includes('RouteErrorBoundary'), true);
    assert.equal(studentDirSrc.includes('initialStudentId'), true);
    assert.equal(studentDirSrc.includes('onOpenStudentProfile'), true);
    assert.equal(studentDirSrc.includes('decodeURIComponent'), true);
    assert.equal(examsSrc.includes('initialExamId'), true);
    assert.equal(examsSrc.includes('initialReportStudentId'), true);
    assert.equal(examsSrc.includes('onOpenReportCardRoute'), true);

    // 4. Redirect-After-Login sanitization, sessionStorage round-trip, and open-redirect prevention
    assert.equal(sanitizePostLoginRedirectPath('/sms/attendance'), '/sms/attendance');
    assert.equal(sanitizePostLoginRedirectPath('/sms/students/GR-1001?tab=fees'), '/sms/students/GR-1001?tab=fees');
    assert.equal(sanitizePostLoginRedirectPath('/'), null);
    assert.equal(sanitizePostLoginRedirectPath('/dist/index.html'), null);
    assert.equal(sanitizePostLoginRedirectPath('//evil.example/phish'), null);
    assert.equal(sanitizePostLoginRedirectPath('https://evil.example/phish'), null);
    assert.equal(sanitizePostLoginRedirectPath('/sms\\bad'), null);

    const gObj = globalThis as unknown as {
      window?: Record<string, unknown>;
    };
    const hadWin = Object.prototype.hasOwnProperty.call(globalThis, 'window');
    const prevWin = gObj.window;
    const mockSessionMap = new Map<string, string>();
    gObj.window = {
      sessionStorage: {
        getItem: (k: string) => (mockSessionMap.has(k) ? mockSessionMap.get(k)! : null),
        setItem: (k: string, v: string) => {
          mockSessionMap.set(k, String(v));
        },
        removeItem: (k: string) => {
          mockSessionMap.delete(k);
        },
      },
    };
    try {
      clearPostLoginRedirectPath();
      assert.equal(savePostLoginRedirectPath('/sms/attendance'), '/sms/attendance');
      assert.equal(mockSessionMap.get(POST_LOGIN_REDIRECT_STORAGE_KEY), '/sms/attendance');
      assert.equal(getPostLoginRedirectPath(), '/sms/attendance');
      assert.equal(consumePostLoginRedirectPath(), '/sms/attendance');
      assert.equal(getPostLoginRedirectPath(), null);
      assert.equal(consumePostLoginRedirectPath(), null);
    } finally {
      if (hadWin) {
        gObj.window = prevWin;
      } else {
        delete gObj.window;
      }
    }

    const protectedRouteSrc = fs.readFileSync(
      path.resolve(root, 'src/components/ProtectedRoute.tsx'),
      'utf-8'
    );
    const authCtxSrc = fs.readFileSync(path.resolve(root, 'src/context/AuthContext.tsx'), 'utf-8');
    assert.equal(protectedRouteSrc.includes('savePostLoginRedirectPath'), true);
    assert.equal(authCtxSrc.includes('consumePostLoginRedirect'), true);
    assert.equal(authCtxSrc.includes('postLoginRedirectPath'), true);
    assert.equal(appSrc.includes('consumePostLoginRedirect'), true);
    assert.equal(appSrc.includes('clearPostLoginRedirectPath'), true);

    console.log('✅ PASS: React Router v7, ProtectedRoute RBAC, Dynamic URL Params & Smart Routing Tests');
  }

  // 33. SaaS Billing, Plans, Auto-Trial, Stripe/JazzCash Gateway, Feature Gating, Grace/Expiry Lock & Revenue Tests
  {
    const plans = mergeWithDefaultPlans(DEFAULT_SUBSCRIPTION_PLANS);
    assert.equal(plans.length >= 4, true);
    const basicPlan = plans.find((p) => p.tier === 'basic')!;
    const proPlan = plans.find((p) => p.tier === 'pro')!;
    const enterprisePlan = plans.find((p) => p.tier === 'enterprise')!;
    assert.equal(getPlanPriceForCycle(basicPlan, 'monthly'), 3500);
    assert.equal(getPlanPriceForCycle(basicPlan, 'yearly'), 35000);
    assert.equal(getPlanPriceForCycle(proPlan, 'monthly'), 7500);

    // 1. Auto 14-day Free Trial assignment
    const t0 = new Date('2026-11-01T00:00:00.000Z');
    const trialSub = createTrialSubscriptionForSchool('sch_new_billing', undefined, t0);
    assert.equal(trialSub.tier, 'free_trial');
    assert.equal(trialSub.status, 'trial');
    assert.equal(trialSub.gracePeriodDays, 7);
    assert.equal(trialSub.expiresAt.startsWith('2026-11-15'), true);
    assert.equal(trialSub.graceEndsAt.startsWith('2026-11-22'), true);

    // 2. Extend trial days
    const extendedSub = extendSubscriptionDays(trialSub, 10, 'super_uid', 'Super Admin', new Date('2026-11-10T00:00:00.000Z'));
    assert.equal(extendedSub.trialExtendedDays, 10);
    assert.equal(extendedSub.expiresAt.startsWith('2026-11-25'), true);

    // 3. Evaluate active / grace period / expired beyond grace
    const evalActive = evaluateSubscriptionStatus(trialSub, new Date('2026-11-05T00:00:00.000Z'));
    assert.equal(evalActive.effectiveStatus, 'trial');
    assert.equal(evalActive.isReadOnlyLocked, false);

    const evalGrace = evaluateSubscriptionStatus(trialSub, new Date('2026-11-17T00:00:00.000Z'));
    assert.equal(evalGrace.effectiveStatus, 'grace_period');
    assert.equal(evalGrace.isInGracePeriod, true);
    assert.equal(evalGrace.isReadOnlyLocked, false);
    assert.equal(evalGrace.bannerMessage?.includes('Your subscription has expired. Please renew to continue.'), true);

    const evalExpired = evaluateSubscriptionStatus(trialSub, new Date('2026-11-25T00:00:00.000Z'));
    assert.equal(evalExpired.effectiveStatus, 'expired');
    assert.equal(evalExpired.isExpiredBeyondGrace, true);
    assert.equal(evalExpired.isReadOnlyLocked, true);

    // 4. Plan Feature Gating (Students, Teachers, AI Lesson Planner, AI Question Paper, Grace/Expiry)
    const trialCapReached = evaluatePlanFeatureAccess({
      subscription: trialSub,
      plans,
      currentStudents: 50,
      currentTeachers: 10,
      nowDate: new Date('2026-11-05T00:00:00.000Z'),
    });
    assert.equal(trialCapReached.checkFeature('add_student').allowed, false);
    assert.equal(trialCapReached.checkFeature('add_teacher').allowed, false);
    assert.equal(trialCapReached.checkFeature('ai_lesson_planner').allowed, false);
    assert.equal(trialCapReached.checkFeature('ai_question_paper').allowed, false);

    const basicSub = buildUpdatedSubscription({
      schoolId: 'sch_new_billing',
      plan: basicPlan,
      billingCycle: 'monthly',
      paymentId: 'pay_b1',
      nowDate: t0,
    });
    const basicAccess = evaluatePlanFeatureAccess({
      subscription: basicSub,
      plans,
      currentStudents: 120,
      currentTeachers: 12,
      nowDate: new Date('2026-11-10T00:00:00.000Z'),
    });
    assert.equal(basicAccess.checkFeature('add_student').allowed, true);
    assert.equal(basicAccess.canUseAiLessonPlanner, true);
    assert.equal(basicAccess.canUseAiQuestionPaper, false);

    // During grace period, AI tools pause while read/core remains unlocked
    const graceProSub = buildUpdatedSubscription({
      schoolId: 'sch_new_billing',
      plan: proPlan,
      billingCycle: 'monthly',
      paymentId: 'pay_p1',
      nowDate: t0,
    });
    const graceProAccess = evaluatePlanFeatureAccess({
      subscription: graceProSub,
      plans,
      currentStudents: 600,
      currentTeachers: 45,
      nowDate: new Date('2026-12-03T00:00:00.000Z'),
    });
    assert.equal(graceProAccess.statusEvaluation.isInGracePeriod, true);
    assert.equal(graceProAccess.isReadOnlyLocked, false);
    assert.equal(graceProAccess.canUseAiLessonPlanner, false);
    assert.equal(graceProAccess.canUseAiQuestionPaper, false);

    // Beyond 7-day grace period, workspace enters read-only lock
    const lockedAccess = evaluatePlanFeatureAccess({
      subscription: graceProSub,
      plans,
      currentStudents: 10,
      currentTeachers: 2,
      nowDate: new Date('2026-12-15T00:00:00.000Z'),
    });
    assert.equal(lockedAccess.isReadOnlyLocked, true);
    assert.equal(lockedAccess.checkFeature('write_school_data').allowed, false);

    // 5. Revenue Metrics computation
    const metrics = computeBillingRevenueMetrics({
      schools: [
        {
          id: 'sch_1',
          name: 'School 1',
          semisCode: '419010101',
          board: 'Sindh STBB',
          district: 'Karachi',
          taluka: 'East',
          activeAcademicYear: '2026-2027',
          adminUids: ['a1'],
          status: 'active',
          primaryAdminType: 'principal',
          primaryAdminName: 'Principal 1',
          primaryAdminEmail: 'admin1@seld.gos.pk',
        },
        {
          id: 'sch_2',
          name: 'School 2',
          semisCode: '419010102',
          board: 'Sindh STBB',
          district: 'Hyderabad',
          taluka: 'Latifabad',
          activeAcademicYear: '2026-2027',
          adminUids: ['a2'],
          status: 'active',
          primaryAdminType: 'principal',
          primaryAdminName: 'Principal 2',
          primaryAdminEmail: 'admin2@seld.gos.pk',
        },
      ],
      subscriptionsBySchool: {
        sch_1: buildUpdatedSubscription({ schoolId: 'sch_1', plan: enterprisePlan, billingCycle: 'yearly', nowDate: new Date('2026-11-20T00:00:00.000Z') }),
        sch_2: trialSub, // already in grace/expired relative to Nov 27
      },
      payments: [
        {
          id: 'pay_ok',
          schoolId: 'sch_1',
          planId: 'enterprise',
          planName: 'Enterprise',
          tier: 'enterprise',
          billingCycle: 'yearly',
          amountPkr: 150000,
          currency: 'PKR',
          gateway: 'safepay',
          status: 'succeeded',
          transactionRef: 'track_123',
          paidAt: '2026-11-20T00:00:00.000Z',
          createdAt: '2026-11-20T00:00:00.000Z',
        },
        {
          id: 'pay_fail',
          schoolId: 'sch_2',
          planId: 'pro',
          planName: 'Pro',
          tier: 'pro',
          billingCycle: 'monthly',
          amountPkr: 7500,
          currency: 'PKR',
          gateway: 'jazzcash',
          status: 'failed',
          transactionRef: 'jc_fail_1',
          failureReason: 'Insufficient balance',
          createdAt: '2026-11-26T00:00:00.000Z',
        },
      ],
      nowDate: new Date('2026-11-27T00:00:00.000Z'),
    });
    assert.equal(metrics.totalRevenuePkr, 150000);
    assert.equal(metrics.monthlyRevenuePkr, 150000);
    assert.equal(metrics.activeSubscriptionsCount, 1);
    assert.equal(metrics.expiredCount, 1);
    assert.equal(metrics.failedPaymentsList.length, 1);
    assert.equal(metrics.expiringSoonList.length, 1);

    // 6. Safepay Payment Session, Checkout Redirect URL, Webhook HMAC & JazzCash verification
    const safepaySandboxSession = await createSafepayPaymentSession({
      schoolId: 'sch_1',
      schoolName: 'School 1',
      planId: 'pro',
      planName: 'Pro',
      planTier: 'pro',
      billingCycle: 'monthly',
      amountPkr: 7500,
      origin: 'https://pakedu.vercel.app',
      paymentId: 'pay_sf_sandbox',
    });
    assert.equal(safepaySandboxSession.gateway, 'safepay');
    assert.equal(Boolean(safepaySandboxSession.tracker), true);
    assert.equal(Boolean(safepaySandboxSession.checkoutUrl), true);

    const liveUrl = buildSafepayCheckoutUrl({
      environment: 'sandbox',
      tracker: 'track_abc123',
      orderId: 'sch_1__pro__monthly__pay_1',
      redirectUrl: 'https://pakedu.vercel.app/sms?billing_status=success',
      cancelUrl: 'https://pakedu.vercel.app/sms?billing_status=cancelled',
    });
    assert.equal(liveUrl.startsWith('https://sandbox.api.getsafepay.com/components?'), true);
    assert.equal(liveUrl.includes('beacon=track_abc123'), true);
    assert.equal(liveUrl.includes('webhooks=true'), true);

    // Test Safepay API call with mocked fetch & SAFEPAY_API_KEY
    const prevFetch = globalThis.fetch;
    const prevSafepayKey = process.env.SAFEPAY_API_KEY;
    const prevSafepaySecret = process.env.SAFEPAY_SECRET_KEY;
    const prevSafepayEnv = process.env.SAFEPAY_ENV;
    let calledSafepayUrl = '';
    try {
      process.env.SAFEPAY_API_KEY = 'sec_sandbox_test_key';
      process.env.SAFEPAY_SECRET_KEY = 'sfpy_webhook_secret_test';
      process.env.SAFEPAY_ENV = 'sandbox';
      globalThis.fetch = (async (input: any) => {
        calledSafepayUrl = String(input);
        return {
          ok: true,
          status: 200,
          json: async () => ({
            status: { errors: [], message: 'success' },
            data: { token: 'track_live_mock_999' },
          }),
        } as any;
      }) as typeof fetch;

      const safepayLiveSession = await createSafepayPaymentSession({
        schoolId: 'sch_1',
        schoolName: 'School 1',
        planId: 'pro',
        planName: 'Pro',
        planTier: 'pro',
        billingCycle: 'monthly',
        amountPkr: 7500,
        origin: 'https://pakedu.vercel.app',
        paymentId: 'pay_sf_live',
      });
      assert.equal(calledSafepayUrl, 'https://sandbox.api.getsafepay.com/order/v1/init');
      assert.equal(safepayLiveSession.mode, 'safepay_live');
      assert.equal(safepayLiveSession.tracker, 'track_live_mock_999');
      assert.equal(
        safepayLiveSession.checkoutUrl?.includes('https://sandbox.api.getsafepay.com/components'),
        true
      );

      // Verify Safepay Webhook HMAC-SHA256 verification (valid vs tampered)
      const webhookRawBody = JSON.stringify({
        type: 'payment.completed',
        data: {
          tracker: 'track_live_mock_999',
          order_id: safepayLiveSession.orderId,
          amount: 7500,
          state: 'PAID',
        },
      });
      const ts = '2026-11-27T17:35:00Z';
      const expectedHex = crypto
        .createHmac('sha256', 'sfpy_webhook_secret_test')
        .update(`${ts}.${webhookRawBody}`)
        .digest('hex');

      const sigValid = verifySafepayWebhookSignature({
        rawBody: webhookRawBody,
        signatureHeader: `sha256=${expectedHex}`,
        timestampHeader: ts,
      });
      assert.equal(sigValid.valid, true);

      const sigTampered = verifySafepayWebhookSignature({
        rawBody: webhookRawBody.replace('7500', '1'),
        signatureHeader: `sha256=${expectedHex}`,
        timestampHeader: ts,
      });
      assert.equal(sigTampered.valid, false);

      const retSig = crypto
        .createHmac('sha256', 'sfpy_webhook_secret_test')
        .update('track_live_mock_999')
        .digest('hex');
      assert.equal(
        verifySafepayReturnSignature({ tracker: 'track_live_mock_999', sig: retSig }),
        true
      );
    } finally {
      globalThis.fetch = prevFetch;
      if (prevSafepayKey === undefined) delete process.env.SAFEPAY_API_KEY;
      else process.env.SAFEPAY_API_KEY = prevSafepayKey;
      if (prevSafepaySecret === undefined) delete process.env.SAFEPAY_SECRET_KEY;
      else process.env.SAFEPAY_SECRET_KEY = prevSafepaySecret;
      if (prevSafepayEnv === undefined) delete process.env.SAFEPAY_ENV;
      else process.env.SAFEPAY_ENV = prevSafepayEnv;
    }

    const jcHash = buildJazzCashSecureHash({ pp_Amount: '750000', pp_MerchantID: 'MC123' }, 'salt_xyz');
    assert.equal(jcHash.length, 64);
    const checkout = await createBillingCheckoutSession({
      schoolId: 'sch_1',
      schoolName: 'School 1',
      planId: 'pro',
      planName: 'Pro',
      planTier: 'pro',
      billingCycle: 'monthly',
      amountPkr: 7500,
      gateway: 'jazzcash',
      origin: 'http://localhost:3000',
      paymentId: 'pay_jc_test',
    });
    assert.equal(Boolean(checkout.sessionId), true);
    const okVerify = await verifyBillingPaymentSession({
      schoolId: 'sch_1',
      planId: 'pro',
      gateway: 'jazzcash',
      sessionId: checkout.sessionId,
      simulateOutcome: 'succeeded',
    });
    assert.equal(okVerify.verified, true);
    assert.equal(okVerify.status, 'succeeded');
    const failVerify = await verifyBillingPaymentSession({
      schoolId: 'sch_1',
      planId: 'pro',
      gateway: 'jazzcash',
      sessionId: checkout.sessionId,
      simulateOutcome: 'failed',
      failureReason: 'Card declined',
    });
    assert.equal(failVerify.verified, false);
    assert.equal(failVerify.status, 'failed');

    // 7. Safepay Serverless API (merged into api/billing.ts), Pay Now UI & Firestore Rules audit
    const root = process.cwd();
    const rulesSrc = fs.readFileSync(path.resolve(root, 'firestore.rules'), 'utf-8');
    const billingApiSrc = fs.readFileSync(path.resolve(root, 'api/billing.ts'), 'utf-8');
    const billingModalSrc = fs.readFileSync(
      path.resolve(root, 'src/features/sms/components/BillingCheckoutModal.tsx'),
      'utf-8'
    );
    const smsDashSrc = fs.readFileSync(
      path.resolve(root, 'src/features/sms/components/SmsDashboard.tsx'),
      'utf-8'
    );
    assert.equal(rulesSrc.includes("'safepay'"), true);
    assert.equal(rulesSrc.includes('match /platform/plans/items/{planId}'), true);
    assert.equal(rulesSrc.includes('match /subscription/{subId}'), true);
    assert.equal(rulesSrc.includes('match /payments/{paymentId}'), true);
    assert.equal(billingApiSrc.includes('createSafepayPaymentSession'), true);
    assert.equal(billingApiSrc.includes('verifySafepayWebhookSignature'), true);
    assert.equal(billingApiSrc.includes('fulfillSafepayWebhookInFirestore'), true);
    assert.equal(billingModalSrc.includes('/api/billing?action='), true);
    assert.equal(billingModalSrc.includes('Pay Now'), true);
    assert.equal(smsDashSrc.includes('Pay Now'), true);

    console.log('✅ PASS: SaaS Billing, Plans, Auto-Trial, Safepay/JazzCash Gateway, Feature Gating & Revenue Tests');
  }

  // 34. Phase A Feature 2: SMS/WhatsApp Templates, Auto-Triggers, Twilio/Zong/TEST_MODE Provider, Queue & Parent Preferences Tests
  {
    const root = process.cwd();
    const templates = mergeWithDefaultNotificationTemplates('sch_test_1', null);
    assert.equal(templates.length, 4);
    assert.deepEqual(
      templates.map((t) => t.type),
      ['absent_alert', 'fee_reminder', 'result_published', 'custom']
    );

    const absentTpl = templates.find((t) => t.type === 'absent_alert')!;
    const renderedAbsent = renderNotificationTemplate(absentTpl.bodyTemplate, {
      studentName: 'Ayesha Khan',
      className: 'Class 9 - A',
      date: '2026-11-29',
      schoolName: 'GBHS Latifabad',
    });
    assert.equal(renderedAbsent.includes('Ayesha Khan'), true);
    assert.equal(renderedAbsent.includes('2026-11-29'), true);
    assert.equal(renderedAbsent.includes('GBHS Latifabad'), true);

    assert.equal(normalizePakistaniPhone('0300-1234567'), '+923001234567');
    assert.equal(normalizePakistaniPhone('923211234567'), '+923211234567');
    assert.equal(normalizePakistaniPhone('+923331234567'), '+923331234567');
    assert.equal(normalizePakistaniPhone('N/A'), null);

    const mockStudent: Pick<Student, 'id' | 'fatherName' | 'guardianPhone' | 'parentEmail'> = {
      id: 'std_101',
      fatherName: 'Tariq Mahmood',
      guardianPhone: '0300-5556677',
      parentEmail: 'parent@example.com',
    };
    const defaultPrefs = buildDefaultParentNotificationPreferences({
      schoolId: 'sch_test_1',
      student: mockStudent,
    });
    const resolvedDefault = resolveChannelsAndContactsForParent({
      templateType: 'absent_alert',
      defaultChannel: 'sms',
      student: mockStudent,
      preference: {
        ...defaultPrefs,
        channels: { sms: true, whatsapp: true, email: true },
      },
    });
    assert.equal(resolvedDefault.length, 3);
    assert.equal(resolvedDefault[0].phone, '+923005556677');

    // Parent opts out of absent alerts -> zero channels returned
    const optedOut = resolveChannelsAndContactsForParent({
      templateType: 'absent_alert',
      defaultChannel: 'sms',
      student: mockStudent,
      preference: {
        ...defaultPrefs,
        alerts: { ...defaultPrefs.alerts, absentAlert: false },
      },
    });
    assert.equal(optedOut.length, 0);

    // Mock TEST_MODE dispatch (logs to console without external network call)
    const mockSent = await dispatchSingleNotification({
      schoolId: 'sch_test_1',
      notificationId: 'notif_test_1',
      channel: 'whatsapp',
      recipientName: 'Tariq Mahmood',
      recipientPhone: '0300-5556677',
      messageBody: renderedAbsent,
      providerMode: 'mock',
      testMode: true,
    });
    assert.equal(mockSent.ok, true);
    assert.equal(mockSent.status, 'Sent');
    assert.equal(mockSent.providerUsed, 'mock');
    assert.equal(mockSent.testMode, true);

    const mockFail = await dispatchSingleNotification({
      schoolId: 'sch_test_1',
      notificationId: 'notif_test_fail',
      channel: 'sms',
      recipientPhone: '0300-5556677',
      messageBody: renderedAbsent,
      simulateFailure: true,
    });
    assert.equal(mockFail.ok, false);
    assert.equal(mockFail.status, 'Failed');

    // Twilio Live API format check with mocked fetch
    const prevFetch = globalThis.fetch;
    const prevSid = process.env.TWILIO_ACCOUNT_SID;
    const prevTok = process.env.TWILIO_AUTH_TOKEN;
    const prevWaFrom = process.env.TWILIO_WHATSAPP_FROM;
    const prevTestEnv = process.env.NOTIFICATION_TEST_MODE;
    let calledTwilioUrl = '';
    try {
      process.env.NOTIFICATION_TEST_MODE = 'false';
      process.env.TWILIO_ACCOUNT_SID = 'AC_TEST_123';
      process.env.TWILIO_AUTH_TOKEN = 'auth_tok_xyz';
      process.env.TWILIO_WHATSAPP_FROM = 'whatsapp:+14155238886';
      globalThis.fetch = (async (input: any) => {
        calledTwilioUrl = String(input);
        return {
          ok: true,
          status: 201,
          json: async () => ({ sid: 'SM_TWILIO_OK_1' }),
        } as any;
      }) as typeof fetch;

      const twilioWa = await dispatchSingleNotification({
        schoolId: 'sch_test_1',
        notificationId: 'notif_tw_1',
        channel: 'whatsapp',
        recipientName: 'Tariq Mahmood',
        recipientPhone: '0300-5556677',
        messageBody: renderedAbsent,
        providerMode: 'twilio',
        testMode: false,
      });
      assert.equal(
        calledTwilioUrl,
        'https://api.twilio.com/2010-04-01/Accounts/AC_TEST_123/Messages.json'
      );
      assert.equal(twilioWa.ok, true);
      assert.equal(twilioWa.status, 'Sent');
      assert.equal(twilioWa.providerMessageId, 'SM_TWILIO_OK_1');
    } finally {
      globalThis.fetch = prevFetch;
      if (prevSid === undefined) delete process.env.TWILIO_ACCOUNT_SID;
      else process.env.TWILIO_ACCOUNT_SID = prevSid;
      if (prevTok === undefined) delete process.env.TWILIO_AUTH_TOKEN;
      else process.env.TWILIO_AUTH_TOKEN = prevTok;
      if (prevWaFrom === undefined) delete process.env.TWILIO_WHATSAPP_FROM;
      else process.env.TWILIO_WHATSAPP_FROM = prevWaFrom;
      if (prevTestEnv === undefined) delete process.env.NOTIFICATION_TEST_MODE;
      else process.env.NOTIFICATION_TEST_MODE = prevTestEnv;
    }

    // Firestore rules & UI coverage audit
    const rulesSrc = fs.readFileSync(path.resolve(root, 'firestore.rules'), 'utf-8');
    const sendApiSrc = fs.readFileSync(path.resolve(root, 'api/send-notification.ts'), 'utf-8');
    const centerSrc = fs.readFileSync(
      path.resolve(root, 'src/features/sms/components/SmsNotificationCenter.tsx'),
      'utf-8'
    );
    const parentPrefSrc = fs.readFileSync(
      path.resolve(root, 'src/features/sms/components/ParentNotificationPreferencesCard.tsx'),
      'utf-8'
    );
    assert.equal(rulesSrc.includes('match /notificationTemplates/{templateId}'), true);
    assert.equal(rulesSrc.includes('match /notificationQueue/{notificationId}'), true);
    assert.equal(rulesSrc.includes('match /notificationSettings/{settingId}'), true);
    assert.equal(rulesSrc.includes('match /parentNotificationPrefs/{studentId}'), true);
    assert.equal(sendApiSrc.includes('dispatchSingleNotification'), true);
    assert.equal(centerSrc.includes('TEST_MODE'), true);
    assert.equal(parentPrefSrc.includes('WhatsApp Alerts'), true);

    console.log('✅ PASS: Phase A Feature 2 SMS/WhatsApp Templates, Auto-Triggers, Provider & Parent Prefs Tests');
  }

  // 35. Super Admin Claim Bootstrap, Rules Audit & Sync Error Diagnostics Tests
  {
    const root = process.cwd();
    const rulesSrc = fs.readFileSync(path.resolve(root, 'firestore.rules'), 'utf-8');
    const authCtxSrc = fs.readFileSync(path.resolve(root, 'src/context/AuthContext.tsx'), 'utf-8');
    const smsCtxSrc = fs.readFileSync(path.resolve(root, 'src/features/sms/context/SmsContext.tsx'), 'utf-8');
    const superAdminSrc = fs.readFileSync(
      path.resolve(root, 'src/features/sms/components/SuperAdminDashboard.tsx'),
      'utf-8'
    );
    const firebaseAdminSrc = fs.readFileSync(path.resolve(root, 'api/_firebaseAdmin.ts'), 'utf-8');
    const systemApiSrc = fs.readFileSync(path.resolve(root, 'api/system.ts'), 'utf-8');
    const cliScriptSrc = fs.readFileSync(
      path.resolve(root, 'scripts/set-super-admin-claim.mjs'),
      'utf-8'
    );
    const pkgJsonSrc = fs.readFileSync(path.resolve(root, 'package.json'), 'utf-8');

    const { classifyFirestoreError, FirestoreSyncError } = await import(
      '../features/sms/utils/firestoreErrors'
    );

    // 1. firestore.rules supports custom claims + users/{uid} fallback & platform/school/user ops
    assert.equal(rulesSrc.includes("request.auth.token.get('superAdmin', false) == true"), true);
    assert.equal(rulesSrc.includes("request.auth.token.get('role', '') == 'super-admin'"), true);
    assert.equal(rulesSrc.includes("userDoc().get('isSuperAdmin', false) == true"), true);
    assert.equal(
      rulesSrc.includes("(userDoc().get('role', '') == 'super-admin' && userDoc().get('status', 'active') == 'active')"),
      true
    );
    assert.equal(rulesSrc.includes('allow delete: if isSuperAdmin();'), true);

    // 2. Serverless Admin SDK bootstrap, health, CLI script & AuthContext claim/profile repair (merged in api/system.ts)
    assert.equal(firebaseAdminSrc.includes('bootstrapSuperAdminInFirebase'), true);
    assert.equal(firebaseAdminSrc.includes('setCustomUserClaims'), true);
    assert.equal(firebaseAdminSrc.includes('verifyFirebaseAdminHealth'), true);
    assert.equal(firebaseAdminSrc.includes('getAdminSdkDiagnostics'), true);
    assert.equal(systemApiSrc.includes('authenticateRequest'), true);
    assert.equal(systemApiSrc.includes('bootstrapSuperAdminInFirebase'), true);
    assert.equal(systemApiSrc.includes('diagnostics'), true);
    assert.equal(systemApiSrc.includes('verifyFirebaseAdminHealth'), true);
    assert.equal(cliScriptSrc.includes('setCustomUserClaims'), true);
    assert.equal(cliScriptSrc.includes('owner@pakedu.com'), true);
    assert.equal(pkgJsonSrc.includes('"set-super-admin"'), true);
    assert.equal(authCtxSrc.includes('/api/system?action=bootstrap-super-admin'), true);
    assert.equal(authCtxSrc.includes('superAdminSyncStatus'), true);
    assert.equal(authCtxSrc.includes('retrySuperAdminSync'), true);
    assert.equal(authCtxSrc.includes('hasActualFirestoreSuperAdminDoc'), true);
    assert.equal(authCtxSrc.includes('Repair Super Admin profile'), true);

    // 3. SmsContext allows Super Admin billing ops in PLATFORM_SYNC_OPERATIONS and surfaces operation/path diagnostics
    assert.equal(smsCtxSrc.includes("'saveSubscriptionPlan'"), true);
    assert.equal(smsCtxSrc.includes("'updateSchoolSubscriptionBySuperAdmin'"), true);
    assert.equal(smsCtxSrc.includes("'extendSchoolTrialDays'"), true);
    assert.equal(smsCtxSrc.includes('approveSchoolRegistration:activateAdminUser'), true);
    assert.equal(smsCtxSrc.includes('[op: ${failedOperation} | path: ${failedPath}]'), true);
    assert.equal(superAdminSrc.includes('Sync Super Admin Privileges'), true);
    assert.equal(superAdminSrc.includes('Cloud Sync Diagnostic'), true);
    assert.equal(superAdminSrc.includes('npm run set-super-admin'), true);

    // 4. classifyFirestoreError preserves operation and backfills path on FirestoreSyncError
    const baseErr = new FirestoreSyncError('Permission denied', 'permission-denied', 'publishGlobalNotice');
    const enriched = classifyFirestoreError(baseErr, 'outerOp', 'globalNotices/notice_1');
    assert.equal(enriched.operation, 'publishGlobalNotice');
    assert.equal(enriched.path, 'globalNotices/notice_1');
    assert.equal(enriched.isPermissionDenied, true);

    // 5. normalizeFirebasePrivateKey & getAdminSdkDiagnostics handle JSON, quoted escaped \n, and space-collapsed keys
    const cryptoMod = await import('node:crypto');
    const { normalizeFirebasePrivateKey, getAdminSdkDiagnostics } = await import(
      '../../api/_firebaseAdmin'
    );
    const { privateKey: samplePem } = cryptoMod.generateKeyPairSync('rsa', {
      modulusLength: 1024,
      privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
      publicKeyEncoding: { type: 'spki', format: 'pem' },
    });
    const spaceCollapsed = samplePem.trim().replace(/\n+/g, ' ');
    const normalizedFromSpaces = normalizeFirebasePrivateKey(`"${spaceCollapsed}"`);
    assert.equal(normalizedFromSpaces.startsWith('-----BEGIN PRIVATE KEY-----\n'), true);
    assert.equal(normalizedFromSpaces.endsWith('\n-----END PRIVATE KEY-----\n'), true);
    assert.doesNotThrow(() => cryptoMod.createPrivateKey(normalizedFromSpaces));

    const escapedLiteral = samplePem.trim().replace(/\n/g, '\\n');
    const normalizedFromEscaped = normalizeFirebasePrivateKey(`"${escapedLiteral}"`);
    assert.doesNotThrow(() => cryptoMod.createPrivateKey(normalizedFromEscaped));

    const prevSa = process.env.FIREBASE_SERVICE_ACCOUNT_KEY;
    const prevEmail = process.env.FIREBASE_CLIENT_EMAIL;
    const prevKey = process.env.FIREBASE_PRIVATE_KEY;
    const prevProj = process.env.FIREBASE_PROJECT_ID;
    try {
      delete process.env.FIREBASE_SERVICE_ACCOUNT_KEY;
      process.env.FIREBASE_PROJECT_ID = '"pakedu-portal"';
      process.env.FIREBASE_CLIENT_EMAIL = '"firebase-adminsdk-fbsvc@pakedu-portal.iam.gserviceaccount.com"';
      process.env.FIREBASE_PRIVATE_KEY = `"${escapedLiteral}"`;
      const envDiag = getAdminSdkDiagnostics();
      assert.equal(envDiag.credentialSource, 'env_vars');
      assert.equal(envDiag.projectId, 'pakedu-portal');
      assert.equal(envDiag.keyShape.hasBeginMarker, true);
      assert.equal(envDiag.keyShape.hasEndMarker, true);

      process.env.FIREBASE_SERVICE_ACCOUNT_KEY = JSON.stringify({
        project_id: 'pakedu-portal',
        client_email: 'firebase-adminsdk-fbsvc@pakedu-portal.iam.gserviceaccount.com',
        private_key: escapedLiteral,
      });
      const jsonDiag = getAdminSdkDiagnostics();
      assert.equal(jsonDiag.credentialSource, 'service_account_json');
      assert.equal(jsonDiag.keyShape.hasBeginMarker, true);
    } finally {
      if (prevSa === undefined) delete process.env.FIREBASE_SERVICE_ACCOUNT_KEY;
      else process.env.FIREBASE_SERVICE_ACCOUNT_KEY = prevSa;
      if (prevEmail === undefined) delete process.env.FIREBASE_CLIENT_EMAIL;
      else process.env.FIREBASE_CLIENT_EMAIL = prevEmail;
      if (prevKey === undefined) delete process.env.FIREBASE_PRIVATE_KEY;
      else process.env.FIREBASE_PRIVATE_KEY = prevKey;
      if (prevProj === undefined) delete process.env.FIREBASE_PROJECT_ID;
      else process.env.FIREBASE_PROJECT_ID = prevProj;
    }

    console.log('✅ PASS: Super Admin Claim Bootstrap, Rules Audit & Sync Error Diagnostics Tests');
  }

  // 36. Phase A Feature 3: Bulk Import (Smart Column Mapping, CSV/XLSX Parsing, Validation, Batching & RBAC) Tests
  {
    const root = process.cwd();
    const XLSXMod = await import('xlsx');
    const {
      detectSmartColumnMappings,
      parseCsvText,
      parseWorkbookArrayBuffer,
      parseFlexibleDate,
      normalizeGender,
      resolveClassMatch,
      validateStudentImportRows,
      validateTeacherImportRows,
      chunkArray,
      buildImportErrorReportCsv,
    } = await import('../features/sms/utils/bulkImportHelpers');

    // 1. Smart Column Mapping across English, Urdu/SELD aliases, Fuse fuzzy matches & saved school overrides
    const weirdHeaders = [
      'Talib-e-ilm',
      'Walid ka Naam',
      'GR #',
      'Jamaat',
      'DOB',
      'MobNo',
      'Sex',
      'Custom Unrecognized Column',
    ];
    const autoMapped = detectSmartColumnMappings(weirdHeaders, 'students', null);
    const byHeader = Object.fromEntries(autoMapped.map((m) => [m.sourceHeader, m.targetField]));
    assert.equal(byHeader['Talib-e-ilm'], 'fullName');
    assert.equal(byHeader['Walid ka Naam'], 'fatherName');
    assert.equal(byHeader['GR #'], 'grNumber');
    assert.equal(byHeader['Jamaat'], 'className');
    assert.equal(byHeader['DOB'], 'dob');
    assert.equal(byHeader['MobNo'], 'guardianPhone');
    assert.equal(byHeader['Sex'], 'gender');
    assert.equal(byHeader['Custom Unrecognized Column'], 'ignore');

    // Saved school mapping overrides any header name automatically on subsequent imports
    const savedOverride = detectSmartColumnMappings(['Custom Unrecognized Column', 'StuName'], 'students', {
      id: 'students',
      schoolId: 'sch_1',
      entityType: 'students',
      columnMap: { 'Custom Unrecognized Column': 'address' },
    });
    assert.equal(savedOverride[0].targetField, 'address');
    assert.equal(savedOverride[0].matchSource, 'saved');
    assert.equal(savedOverride[1].targetField, 'fullName'); // Fuzzy matched StuName -> Student Name

    // 2. Date & Gender & Class normalizers
    assert.equal(parseFlexibleDate('15/08/2012').isoDate, '2012-08-15');
    assert.equal(parseFlexibleDate('08-25-2013').isoDate, '2013-08-25');
    assert.equal(parseFlexibleDate('2014-02-19').isoDate, '2014-02-19');
    assert.equal(parseFlexibleDate(41136).valid, true);
    assert.equal(parseFlexibleDate('not-a-date').valid, false);
    assert.equal(normalizeGender('M').gender, 'Male');
    assert.equal(normalizeGender('larki').gender, 'Female');
    assert.equal(normalizeGender('unknown_xyz').valid, false);

    const mockClasses = [
      {
        id: 'cls_9_a',
        grade: 'Class 9',
        section: 'A',
        medium: 'English' as const,
        academicYear: '2025-2026',
        classTeacherId: 't_1',
        classTeacherName: 'Teacher 1',
        totalStudents: 12,
        createdAt: '2025-01-01',
      },
    ];
    assert.equal(resolveClassMatch('9-A', '', mockClasses)?.id, 'cls_9_a');
    assert.equal(resolveClassMatch('IX A', '', mockClasses)?.id, 'cls_9_a');
    assert.equal(resolveClassMatch('Class 12 - Z', '', mockClasses), null);

    // 3. CSV & Excel Workbook round-trip parsing + validation (existing GR, duplicate GR, missing class, valid rows)
    const sampleCsv = [
      'Student Name,Father Name,GR No,Class,Gender,DOB,Phone',
      '  Ayesha   Khan , Tariq Khan , GR-1001 , 9-A , F , 15/08/2012 , 0300-1112233 ',
      'Existing Student,Father X,GR-9999,Class 9 - A,Male,2011-05-05,0300-9998887',
      'Duplicate In Batch,Father Y,GR-1001,Class 9 - A,M,01/01/2012,0300-2223344',
      'Bad Class Student,Father Z,GR-1002,Class 12 - B,Male,01/01/2012,0300-3334455',
    ].join('\n');
    const csvParsed = parseCsvText(sampleCsv);
    assert.equal(csvParsed.rows.length, 4);

    // Also test SheetJS .xlsx arrayBuffer parsing
    const ws = XLSXMod.utils.json_to_sheet(csvParsed.rows);
    const wb = XLSXMod.utils.book_new();
    XLSXMod.utils.book_append_sheet(wb, ws, 'Students');
    const xlsxBuf = XLSXMod.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;
    const xlsxParsed = parseWorkbookArrayBuffer(xlsxBuf);
    assert.equal(xlsxParsed.data.rows.length, 4);

    const existingStudents: any[] = [
      {
        id: 'std_existing',
        grNumber: 'GR-9999',
        fullName: 'Existing',
        fatherName: 'F',
        gender: 'Male',
        classId: 'cls_9_a',
        grade: 'Class 9',
        section: 'A',
        dob: '2011-01-01',
        admissionDate: '2025-01-01',
        guardianPhone: '0300-0000000',
        status: 'active',
      },
    ];
    const studentMapList = detectSmartColumnMappings(xlsxParsed.data.headers, 'students');
    const studentMap = Object.fromEntries(studentMapList.map((m) => [m.sourceHeader, m.targetField]));
    const validatedStudents = validateStudentImportRows({
      rows: xlsxParsed.data.rows,
      columnMap: studentMap,
      existingStudents,
      schoolClasses: mockClasses,
    });
    assert.equal(validatedStudents.validCount, 1);
    assert.equal(validatedStudents.invalidCount, 3);
    assert.equal(validatedStudents.results[0].record?.fullName, 'Ayesha Khan');
    assert.equal(validatedStudents.results[0].record?.dob, '2012-08-15');
    assert.equal(validatedStudents.results[0].record?.gender, 'Female');

    // 4. Teacher validation & duplicate email detection
    const teacherValidation = validateTeacherImportRows({
      rows: [
        { 'Teacher Name': 'Bilal Soomro', Designation: 'HST', Email: 'bilal@seld.gos.pk', 'Assigned Classes': 'Class 9 - A' },
        { 'Teacher Name': 'Dup Teacher', Designation: 'PST', Email: 'bilal@seld.gos.pk', 'Assigned Classes': 'Class 9 - A' },
      ],
      columnMap: {
        'Teacher Name': 'fullName',
        Designation: 'designation',
        Email: 'email',
        'Assigned Classes': 'assignedClasses',
      },
      existingTeachers: [],
      schoolClasses: mockClasses,
    });
    assert.equal(teacherValidation.validCount, 1);
    assert.equal(teacherValidation.invalidCount, 1);
    assert.deepEqual(teacherValidation.results[0].record?.assignedClasses, ['cls_9_a']);

    // 5. Batch chunking (max 500 per Firestore batch) & CSV Error Report generation
    const chunks = chunkArray(Array.from({ length: 1250 }, (_, i) => i), 500);
    assert.deepEqual(
      chunks.map((c) => c.length),
      [500, 500, 250]
    );
    const errorCsv = buildImportErrorReportCsv(
      validatedStudents.results
        .filter((r) => !r.isValid)
        .map((r) => ({ rowNumber: r.rowNumber, rawRow: r.rawRow, reasons: r.errors }))
    );
    assert.equal(errorCsv.includes('Sheet Row #'), true);
    assert.equal(errorCsv.includes('Error Reasons'), true);

    // 6. RBAC, Firestore Rules & Component Integration Audit
    const rulesSrc = fs.readFileSync(path.resolve(root, 'firestore.rules'), 'utf-8');
    const serviceSrc = fs.readFileSync(
      path.resolve(root, 'src/features/sms/services/smsFirestoreService.ts'),
      'utf-8'
    );
    const smsCtxSrc = fs.readFileSync(
      path.resolve(root, 'src/features/sms/context/SmsContext.tsx'),
      'utf-8'
    );
    const studentDirSrc = fs.readFileSync(
      path.resolve(root, 'src/features/sms/components/StudentDirectory.tsx'),
      'utf-8'
    );
    const sidebarSrc = fs.readFileSync(path.resolve(root, 'src/components/Sidebar.tsx'), 'utf-8');
    const teacherMgmtSrc = fs.readFileSync(
      path.resolve(root, 'src/features/sms/components/TeacherManagement.tsx'),
      'utf-8'
    );
    const modalSrc = fs.readFileSync(
      path.resolve(root, 'src/features/sms/components/BulkImportModal.tsx'),
      'utf-8'
    );

    assert.equal(rulesSrc.includes('match /importMappings/{mappingId}'), true);
    assert.equal(rulesSrc.includes("mappingId == 'students'"), true);
    assert.equal(serviceSrc.includes('writeBatch(db)'), true);
    assert.equal(serviceSrc.includes('batchWriteStudentsToFirestore'), true);
    assert.equal(serviceSrc.includes('batchWriteTeachersToFirestore'), true);
    assert.equal(smsCtxSrc.includes('bulkImportStudents'), true);
    assert.equal(smsCtxSrc.includes('bulkImportTeachers'), true);
    assert.equal(studentDirSrc.includes('Bulk Import Students'), true);
    assert.equal(teacherMgmtSrc.includes('Bulk Import Teachers'), true);
    assert.equal(teacherMgmtSrc.includes('canBulkImportTeachers'), true);
    assert.equal(modalSrc.includes('.csv,.xlsx,.xls'), true);
    assert.equal(modalSrc.includes('Download Error Report (CSV)'), true);

    console.log('✅ PASS: Phase A Feature 3 Bulk Import Smart Mapping, Validation, Batching & RBAC Tests');
  }

  // 37. Data Backup & Export (Student List, All 6 Modules, ZIP, Batching, 24h Expiry, RBAC & Migration) Tests
  {
    const root = process.cwd();
    const {
      buildStudentExportRows,
      buildTeacherExportRows,
      buildFeeExportRows,
      buildAttendanceExportRows,
      buildExamExportRows,
      generateExportArtifact,
      parseExportedBackupForMigration,
      canUserExportOrDownload,
      computeExportExpiryIso,
      isExportLinkExpired,
      computeNextScheduledBackupIso,
    } = await import('../features/sms/utils/dataExportHelpers');

    const mockSchool: any = {
      id: 'sch_export_test',
      name: 'Govt. Model School Export Test',
      semisCode: '403099999',
      board: 'Sindh STBB',
      district: 'Hyderabad',
      taluka: 'Latifabad',
      activeAcademicYear: '2025-2026',
      status: 'active',
      adminUids: ['adm_1'],
      primaryAdminType: 'principal',
      primaryAdminName: 'Principal Export',
      primaryAdminEmail: 'principal@test.edu.pk',
    };

    const mockClasses: any[] = [
      {
        id: 'cls_9_a',
        grade: 'Class 9',
        section: 'A',
        medium: 'English',
        academicYear: '2025-2026',
        classTeacherId: 't_1',
        classTeacherName: 'Teacher One',
        totalStudents: 1,
        createdAt: '2025-01-01',
      },
    ];

    const largeStudents: any[] = Array.from({ length: 550 }, (_, idx) => ({
      id: `std_${idx + 1}`,
      grNumber: `GR-${2000 + idx}`,
      fullName: `Student ${idx + 1}`,
      fatherName: `Father ${idx + 1}`,
      gender: idx % 2 === 0 ? 'Male' : 'Female',
      dob: '2011-05-10',
      admissionDate: '2025-04-01',
      classId: 'cls_9_a',
      grade: 'Class 9',
      section: 'A',
      guardianPhone: '0300-1234567',
      status: 'active',
      parentInviteCode: `PAR-200${idx}-AB12`,
      studentInviteCode: `STU-200${idx}-CD34`,
    }));

    const mockTeachers: any[] = [
      {
        id: 't_1',
        name: 'Ustad Bilal',
        designation: 'HST',
        email: 'bilal@seld.gos.pk',
        phone: '0300-7654321',
        status: 'active',
        assignedClasses: ['cls_9_a'],
      },
    ];

    const mockFees: any[] = [
      {
        id: 'fee_1',
        schoolId: 'sch_export_test',
        studentId: 'std_1',
        studentName: 'Student 1',
        grNumber: 'GR-2000',
        classId: 'cls_9_a',
        grade: 'Class 9',
        section: 'A',
        month: '2026-11',
        monthLabel: 'November 2026',
        academicYear: '2025-2026',
        baseAmount: 2000,
        customChargesAmount: 0,
        discount: 200,
        netAmount: 1800,
        paidAmount: 1800,
        status: 'paid',
        paymentMethod: 'Cash',
        receiptNumber: 'RCPT-001',
      },
    ];

    const mockAttendance: any = {
      '2026-11-01_cls_9_a': {
        id: '2026-11-01_cls_9_a',
        date: '2026-11-01',
        classId: 'cls_9_a',
        grade: 'Class 9',
        section: 'A',
        markedByUid: 't_1',
        markedByName: 'Ustad Bilal',
        markedAt: '2026-11-01T08:00:00Z',
        records: {
          std_1: { status: 'present' },
          std_2: { status: 'absent' },
        },
        summary: { total: 2, present: 1, absent: 1, leave: 0, late: 0, percentage: 50 },
      },
    };

    const mockExams: any[] = [
      {
        id: 'exm_1',
        schoolId: 'sch_export_test',
        title: 'First Term 2026',
        termType: 'First Term',
        academicYear: '2025-2026',
        classIds: ['cls_9_a'],
        subjects: [{ id: 'sub_math', name: 'Mathematics', totalMarks: 100, passingMarks: 33 }],
        status: 'published',
      },
    ];

    const mockMarks: any[] = [
      {
        id: 'exm_1_std_1',
        schoolId: 'sch_export_test',
        examId: 'exm_1',
        classId: 'cls_9_a',
        studentId: 'std_1',
        studentName: 'Student 1',
        grNumber: 'GR-2000',
        grade: 'Class 9',
        section: 'A',
        subjectMarks: { sub_math: 88 },
        totalObtained: 88,
        totalMax: 100,
        percentage: 88,
        overallGrade: 'A+',
        resultStatus: 'Pass',
      },
    ];

    // 1. All 5 tabular exporters
    assert.equal(buildStudentExportRows(largeStudents.slice(0, 2), mockClasses).length, 2);
    assert.equal(buildTeacherExportRows(mockTeachers, mockClasses)[0]['Assigned Classes'], 'Class 9 - A');
    assert.equal(buildFeeExportRows(mockFees, mockClasses, '2026-11')[0]['Net Payable (PKR)'], 1800);
    const attRows = buildAttendanceExportRows(mockAttendance, largeStudents.slice(0, 2), mockClasses, '2026-11');
    assert.equal(attRows[0].Present, 1);
    assert.equal(attRows[1].Absent, 1);
    assert.equal(buildExamExportRows(mockMarks, mockExams, mockClasses)[0]['Overall Grade'], 'A+');

    // 2. Large (>500) batch progress + Excel/CSV/ZIP generation + round-trip Migration Import
    const progressEvents: number[] = [];
    const studentXlsx = await generateExportArtifact({
      dataset: {
        school: mockSchool,
        classes: mockClasses,
        students: largeStudents,
        teachers: mockTeachers,
        feePayments: mockFees,
        attendanceRegisters: mockAttendance,
        exams: mockExams,
        examMarks: mockMarks,
      },
      exportType: 'students',
      format: 'xlsx',
      onProgress: (p) => progressEvents.push(p.percent),
    });
    assert.equal(studentXlsx.recordCount, 550);
    assert.equal(progressEvents.length >= 2, true);

    const zipArchive = await generateExportArtifact({
      dataset: {
        school: mockSchool,
        classes: mockClasses,
        students: largeStudents.slice(0, 3),
        teachers: mockTeachers,
        feePayments: mockFees,
        attendanceRegisters: mockAttendance,
        exams: mockExams,
        examMarks: mockMarks,
      },
      exportType: 'complete_backup',
      format: 'zip',
    });
    assert.equal(zipArchive.fileName.endsWith('.zip'), true);
    const zipBuffer = await zipArchive.blob.arrayBuffer();
    const migration = await parseExportedBackupForMigration('backup.zip', zipBuffer, mockClasses);
    assert.equal(migration.students.length, 3);
    assert.equal(migration.teachers.length, 1);
    assert.equal(migration.classes.length, 1);

    // 3. Security: 24-hour link expiration & RBAC isolation
    const createdAt = '2026-12-01T00:00:00.000Z';
    const expiresAt = computeExportExpiryIso(createdAt, 24);
    assert.equal(isExportLinkExpired({ expiresAt }, Date.parse('2026-12-01T23:59:59.000Z')), false);
    assert.equal(isExportLinkExpired({ expiresAt }, Date.parse('2026-12-02T00:00:01.000Z')), true);

    assert.equal(
      canUserExportOrDownload({
        isSuperAdmin: false,
        isImpersonating: false,
        effectiveRole: 'admin',
        activeSchoolId: 'sch_a',
        recordSchoolId: 'sch_a',
      }),
      true
    );
    assert.equal(
      canUserExportOrDownload({
        isSuperAdmin: false,
        isImpersonating: false,
        effectiveRole: 'teacher',
        activeSchoolId: 'sch_a',
        recordSchoolId: 'sch_a',
      }),
      false
    );
    assert.equal(
      canUserExportOrDownload({
        isSuperAdmin: false,
        isImpersonating: false,
        effectiveRole: 'admin',
        activeSchoolId: 'sch_a',
        recordSchoolId: 'sch_b',
      }),
      false
    );
    assert.equal(
      canUserExportOrDownload({
        isSuperAdmin: true,
        isImpersonating: false,
        effectiveRole: 'super-admin',
        activeSchoolId: '',
        recordSchoolId: 'sch_b',
      }),
      true
    );

    // 4. Scheduled backup date calculation
    const nextWeekly = computeNextScheduledBackupIso(
      { frequency: 'weekly', dayOfWeek: 1, dayOfMonth: 1 },
      new Date('2026-12-01T09:00:00.000Z')
    );
    assert.equal(new Date(nextWeekly).getUTCDay(), 1);

    // 5. Rules, API endpoint & UI integration checks
    const rulesSrc = fs.readFileSync(path.resolve(root, 'firestore.rules'), 'utf-8');
    const apiExportSrc = fs.readFileSync(path.resolve(root, 'api/export-school-data.ts'), 'utf-8');
    const panelSrc = fs.readFileSync(
      path.resolve(root, 'src/features/sms/components/DataExportPanel.tsx'),
      'utf-8'
    );
    const smsDashSrc = fs.readFileSync(
      path.resolve(root, 'src/features/sms/components/SmsDashboard.tsx'),
      'utf-8'
    );
    const superDashSrc = fs.readFileSync(
      path.resolve(root, 'src/features/sms/components/SuperAdminDashboard.tsx'),
      'utf-8'
    );
    const profileSrc = fs.readFileSync(
      path.resolve(root, 'src/features/sms/components/TeacherProfile.tsx'),
      'utf-8'
    );

    assert.equal(rulesSrc.includes('match /exportHistory/{exportId}'), true);
    assert.equal(rulesSrc.includes('match /exportSettings/{settingId}'), true);
    assert.equal(apiExportSrc.includes('authenticateRequest'), true);
    assert.equal(apiExportSrc.includes('isSuperAdmin'), true);
    assert.equal(panelSrc.includes('Student List'), true);
    assert.equal(panelSrc.includes('Complete Backup (.ZIP)'), true);
    assert.equal(panelSrc.includes('Scheduled Automatic Backups'), true);
    assert.equal(panelSrc.includes('School Migration Import'), true);
    assert.equal(smsDashSrc.includes('Data Export &amp; Backup'), true);
    assert.equal(profileSrc.includes('<DataExportPanel />'), true);
    assert.equal(superDashSrc.includes('Super Admin Support Export'), true);

    console.log('✅ PASS: Data Backup & Export (6 Modules, ZIP, 24h Links, Scheduled Backups, Migration & RBAC) Tests');
  }

  // Test 38: Phase B Advanced Analytics Dashboard, Recharts Visuals, Zero-PII Snapshots, Teacher RBAC & Custom Report Builder
  {
    const fs = await import('node:fs');
    const path = await import('node:path');
    const root = process.cwd();

    const {
      resolveAnalyticsDateRange,
      computeSchoolAnalyticsMetrics,
      buildSchoolAnalyticsSnapshot,
      assertSnapshotContainsNoPii,
      aggregateSuperAdminAnalytics,
      buildTeacherClassAnalytics,
      buildCustomReportDataset,
      buildCustomReportCsvBlob,
      buildCustomReportPdfBlob,
      createDefaultCustomReportFilter,
    } = await import('../features/sms/utils/analyticsHelpers');

    const refDate = new Date('2026-12-02T09:00:00Z');
    const range3m = resolveAnalyticsDateRange('last_3_months', undefined, undefined, refDate);
    assert.equal(range3m.monthKeys.length, 3);
    assert.equal(range3m.monthKeys[2], '2026-12');

    const range1m = resolveAnalyticsDateRange('this_month', undefined, undefined, refDate);
    assert.equal(range1m.monthKeys.length, 1);
    assert.equal(range1m.trendMonthKeys.length, 6);

    const rangeCustom = resolveAnalyticsDateRange('custom', '2026-11-01', '2026-07-01', refDate);
    assert.equal(rangeCustom.startDate, '2026-07-01');
    assert.equal(rangeCustom.endDate, '2026-11-01');

    const sampleSchool: any = {
      id: 'sch_anl_1',
      name: 'Govt High School Jamshoro',
      semisCode: '422010101',
      board: 'Sindh STBB',
      district: 'Jamshoro',
      taluka: 'Kotri',
      adminUids: ['adm_1'],
      activeAcademicYear: '2026-2027',
      status: 'active',
      primaryAdminType: 'principal',
      primaryAdminName: 'Principal Jamshoro',
      primaryAdminEmail: 'principal@jamshoro.edu.pk',
    };

    const sampleClasses: any[] = [
      { id: 'c_9a', grade: 'Class 9', section: 'A', medium: 'English', academicYear: '2026-2027', classTeacherId: 't_1', classTeacherName: 'Sir Tariq', totalStudents: 2, createdAt: '2026-04-01' },
      { id: 'c_10a', grade: 'Class 10', section: 'A', medium: 'English', academicYear: '2026-2027', classTeacherId: 't_2', classTeacherName: 'Ms. Sana', totalStudents: 1, createdAt: '2026-04-01' },
    ];

    const sampleTeachers: any[] = [
      { id: 't_1', name: 'Sir Tariq', designation: 'HST', email: 'tariq@school.pk', assignedClasses: ['c_9a'] },
      { id: 't_2', name: 'Ms. Sana', designation: 'EST', email: 'sana@school.pk', assignedClasses: ['c_10a'] },
    ];

    const sampleStudents: any[] = [
      { id: 's_1', grNumber: 'GR-101', fullName: 'Ahsan Ali', fatherName: 'Ali', dob: '2011-01-01', gender: 'Male', classId: 'c_9a', grade: 'Class 9', section: 'A', admissionDate: '2026-08-10', status: 'active', guardianPhone: '03001112233' },
      { id: 's_2', grNumber: 'GR-102', fullName: 'Hina Fatima', fatherName: 'Iqbal', dob: '2011-02-01', gender: 'Female', classId: 'c_9a', grade: 'Class 9', section: 'A', admissionDate: '2026-10-05', status: 'active', guardianPhone: '03004445566' },
      { id: 's_3', grNumber: 'GR-201', fullName: 'Bilal Raza', fatherName: 'Raza', dob: '2010-05-05', gender: 'Male', classId: 'c_10a', grade: 'Class 10', section: 'A', admissionDate: '2026-12-01', status: 'active', guardianPhone: '03007778899' },
    ];

    const sampleStructures: any[] = [
      { id: 'c_9a', schoolId: 'sch_anl_1', classId: 'c_9a', grade: 'Class 9', monthlyTuitionFee: 2000, admissionFee: 0, examFee: 0, customCharges: [], academicYear: '2026-2027' },
      { id: 'c_10a', schoolId: 'sch_anl_1', classId: 'c_10a', grade: 'Class 10', monthlyTuitionFee: 2500, admissionFee: 0, examFee: 0, customCharges: [], academicYear: '2026-2027' },
    ];

    const samplePayments: any[] = [
      { id: 'pay_1', schoolId: 'sch_anl_1', studentId: 's_1', studentName: 'Ahsan Ali', grNumber: 'GR-101', classId: 'c_9a', grade: 'Class 9', section: 'A', month: '2026-12', monthLabel: 'December 2026', academicYear: '2026-2027', baseAmount: 2000, customChargesAmount: 0, discount: 0, netAmount: 2000, paidAmount: 2000, status: 'paid', paymentDate: '2026-12-01' },
    ];

    const sampleRegisters: any = {
      '2026-12-01_c_9a': {
        id: '2026-12-01_c_9a',
        date: '2026-12-01',
        classId: 'c_9a',
        grade: 'Class 9',
        section: 'A',
        markedByUid: 'u_t1',
        markedByName: 'Sir Tariq',
        markedAt: '2026-12-01T08:00:00Z',
        records: {
          s_1: { status: 'present' },
          s_2: { status: 'absent' },
        },
        summary: { total: 2, present: 1, absent: 1, leave: 0, late: 0, percentage: 50 },
      },
      '2026-11-10_c_9a': {
        id: '2026-11-10_c_9a',
        date: '2026-11-10',
        classId: 'c_9a',
        grade: 'Class 9',
        section: 'A',
        markedByUid: 'u_t1',
        markedByName: 'Sir Tariq',
        markedAt: '2026-11-10T08:00:00Z',
        records: {
          s_1: { status: 'present' },
          s_2: { status: 'present' },
        },
        summary: { total: 2, present: 2, absent: 0, leave: 0, late: 0, percentage: 100 },
      },
      '2026-12-01_c_10a': {
        id: '2026-12-01_c_10a',
        date: '2026-12-01',
        classId: 'c_10a',
        grade: 'Class 10',
        section: 'A',
        markedByUid: 'u_t2',
        markedByName: 'Ms. Sana',
        markedAt: '2026-12-01T08:00:00Z',
        records: {
          s_3: { status: 'present' },
        },
        summary: { total: 1, present: 1, absent: 0, leave: 0, late: 0, percentage: 100 },
      },
    };

    const sampleHomework: any[] = [
      { id: 'hw_a', schoolId: 'sch_anl_1', classId: 'c_9a', grade: 'Class 9', subject: 'Math', description: 'Ex 1.1', assignedDate: '2026-11-25', dueDate: '2026-11-28', teacherId: 't_1', teacherName: 'Sir Tariq', status: 'archived' },
      { id: 'hw_b', schoolId: 'sch_anl_1', classId: 'c_10a', grade: 'Class 10', subject: 'Physics', description: 'Lab work', assignedDate: '2026-12-01', dueDate: '2026-12-20', teacherId: 't_2', teacherName: 'Ms. Sana', status: 'active' },
    ];

    const metrics = computeSchoolAnalyticsMetrics({
      school: sampleSchool,
      classes: sampleClasses,
      students: sampleStudents,
      teachers: sampleTeachers,
      feeStructures: sampleStructures,
      feePayments: samplePayments,
      feeConcessions: [],
      attendanceRegisters: sampleRegisters,
      homeworkItems: sampleHomework,
      dateRange: range1m,
      refDate,
    });

    assert.equal(metrics.kpis.activeStudents, 3);
    assert.equal(metrics.kpis.totalFeeCollected, 2000);
    assert.equal(metrics.kpis.totalFeePending, 4500); // 2000 (s_2) + 2500 (s_3)
    assert.equal(metrics.genderBreakdown[0].value, 2); // Male
    assert.equal(metrics.genderBreakdown[1].value, 1); // Female
    assert.equal(metrics.monthlySeries.length, 6);
    assert.equal(metrics.classFeeDefaulters[0].pendingAmount, 2500); // Class 10 - A highest pending

    // Zero-PII Snapshot generation & assertion
    const monthlySnap = buildSchoolAnalyticsSnapshot({
      school: sampleSchool,
      classes: sampleClasses,
      students: sampleStudents,
      teachers: sampleTeachers,
      feeStructures: sampleStructures,
      feePayments: samplePayments,
      feeConcessions: [],
      attendanceRegisters: sampleRegisters,
      homeworkItems: sampleHomework,
      granularity: 'monthly',
      refDate,
    });
    assert.equal(monthlySnap.id, 'monthly_2026-12');
    assert.equal(monthlySnap.feeCollected, 2000);
    assert.equal(monthlySnap.feePending, 4500);
    assertSnapshotContainsNoPii(monthlySnap);
    assert.throws(
      () => assertSnapshotContainsNoPii({ ...monthlySnap, fullName: 'Leaked Name' }),
      /Security violation/
    );

    // Super Admin aggregation across all schools vs single school
    const schB: any = {
      ...sampleSchool,
      id: 'sch_b',
      name: 'Govt Girls High School Dadu',
      district: 'Dadu',
    };
    const snapB = {
      ...monthlySnap,
      schoolId: 'sch_b',
      schoolName: schB.name,
      activeStudents: 5,
      totalStudents: 5,
      feeCollected: 10000,
      feePending: 1500,
      feeDefaultersCount: 1,
      maleCount: 0,
      femaleCount: 5,
    };
    const aggAll = aggregateSuperAdminAnalytics({
      registeredSchools: [sampleSchool, schB],
      snapshotsBySchool: { sch_anl_1: [monthlySnap], sch_b: [snapB] },
      selectedSchoolId: 'ALL',
      dateRange: range1m,
      refDate,
    });
    assert.equal(aggAll.totalStudents, 8);
    assert.equal(aggAll.totalRevenue, 12000);
    assert.equal(aggAll.totalPendingFees, 6000);

    const aggSingle = aggregateSuperAdminAnalytics({
      registeredSchools: [sampleSchool, schB],
      snapshotsBySchool: { sch_anl_1: [monthlySnap], sch_b: [snapB] },
      selectedSchoolId: 'sch_b',
      dateRange: range1m,
      refDate,
    });
    assert.equal(aggSingle.totalStudents, 5);
    assert.equal(aggSingle.totalRevenue, 10000);

    // Teacher RBAC scoping: Teacher t_1 assigned ONLY to c_9a must NOT see c_10a students or homework
    const teacherOutOfRange = buildTeacherClassAnalytics({
      assignedClasses: [sampleClasses[0]],
      students: sampleStudents,
      attendanceRegisters: sampleRegisters,
      homeworkItems: sampleHomework,
      dateRange: rangeCustom,
    });
    assert.equal(teacherOutOfRange.totalHomeworkAssigned, 0);

    const teacherOnly = buildTeacherClassAnalytics({
      assignedClasses: [sampleClasses[0]],
      students: sampleStudents,
      attendanceRegisters: sampleRegisters,
      homeworkItems: sampleHomework,
      dateRange: range3m,
    });
    assert.equal(teacherOnly.classSummaries.length, 1);
    assert.equal(teacherOnly.classSummaries[0].classId, 'c_9a');
    assert.equal(teacherOnly.totalHomeworkAssigned, 1);
    assert.equal(teacherOnly.homeworkCompletionPct, 100);

    // Custom Report Builder filtering + CSV + PDF export
    const customFilter = {
      ...createDefaultCustomReportFilter(),
      grade: 'Class 9',
      feeStatus: 'pending' as const,
      attendanceBelowPct: 75,
    };
    const customReport = buildCustomReportDataset({
      dataType: 'students',
      selectedColumnKeys: ['fullName', 'classLabel', 'feeStatus', 'attendancePct'],
      filters: customFilter,
      classes: sampleClasses,
      students: sampleStudents,
      feeStructures: sampleStructures,
      feePayments: samplePayments,
      feeConcessions: [],
      attendanceRegisters: sampleRegisters,
      exams: [],
      examMarks: [],
      targetMonthKey: '2026-12',
    });
    assert.equal(customReport.columns.length, 4);
    assert.equal(customReport.rows.length, 1);
    assert.equal(customReport.rows[0]['Student Name'], 'Hina Fatima');
    assert.equal(customReport.rows[0]['Fee Status'], 'Pending');

    const csvBlob = buildCustomReportCsvBlob(customReport.columns, customReport.rows);
    const csvText = await csvBlob.text();
    assert.equal(csvText.includes('Hina Fatima'), true);
    assert.equal(csvText.includes('Student Name'), true);

    const pdfBlob = buildCustomReportPdfBlob({
      schoolName: sampleSchool.name,
      reportTitle: 'Custom Students Report',
      filterSummary: 'Grade: Class 9 | Fee: pending | Attendance < 75%',
      columns: customReport.columns,
      rows: customReport.rows,
    });
    assert.equal(pdfBlob.size > 500, true);

    // Firestore rules & UI integration checks
    const rulesSrc = fs.readFileSync(path.resolve(root, 'firestore.rules'), 'utf-8');
    const analyticsPanelSrc = fs.readFileSync(
      path.resolve(root, 'src/features/sms/components/AnalyticsDashboardPanel.tsx'),
      'utf-8'
    );
    const reportPanelSrc = fs.readFileSync(
      path.resolve(root, 'src/features/sms/components/CustomReportBuilderPanel.tsx'),
      'utf-8'
    );
    const smsDashSrc = fs.readFileSync(
      path.resolve(root, 'src/features/sms/components/SmsDashboard.tsx'),
      'utf-8'
    );
    const superDashSrc = fs.readFileSync(
      path.resolve(root, 'src/features/sms/components/SuperAdminDashboard.tsx'),
      'utf-8'
    );

    assert.equal(rulesSrc.includes('match /analytics/{snapshotId}'), true);
    assert.equal(rulesSrc.includes('isValidSchoolAnalyticsSnapshot'), true);
    assert.equal(analyticsPanelSrc.includes('LineChart'), true);
    assert.equal(analyticsPanelSrc.includes('BarChart'), true);
    assert.equal(analyticsPanelSrc.includes('AreaChart'), true);
    assert.equal(analyticsPanelSrc.includes('PieChart'), true);
    assert.equal(reportPanelSrc.includes('Custom Report Builder'), true);
    assert.equal(reportPanelSrc.includes('Export CSV'), true);
    assert.equal(reportPanelSrc.includes('Export PDF'), true);
    assert.equal(smsDashSrc.includes('<AnalyticsDashboardPanel />'), true);
    assert.equal(superDashSrc.includes('<AnalyticsDashboardPanel mode="super_admin" />'), true);

    console.log('✅ PASS: Phase B Advanced Analytics Dashboard, Recharts Visuals, Zero-PII Snapshots, Teacher RBAC & Custom Report Builder Tests');
  }

  // Test 39: Phase B Immutable Audit Logs, Auto-Triggers, Filtering, CSV Export, Retention & RBAC
  {
    const fs = await import('node:fs');
    const path = await import('node:path');
    const root = process.cwd();

    const {
      DEFAULT_AUDIT_RETENTION_DAYS,
      buildAuditLogEntry,
      createDefaultAuditFilterState,
      filterAuditLogs,
      findExpiredAuditLogs,
      buildAuditLogsCsvBlob,
      canUserViewAuditLogs,
      canUserClearOldAuditLogs,
    } = await import('../features/sms/utils/auditLogHelpers');

    assert.equal(DEFAULT_AUDIT_RETENTION_DAYS, 365);

    const logRecent = buildAuditLogEntry({
      schoolId: 'sch_1',
      schoolName: 'GBHS Latifabad',
      action: 'student_added',
      description: 'Student Ahmed Ali (GR-1001) admitted to Class 9 - A',
      performedByUid: 'uid_admin_1',
      performedByName: 'Principal Tariq',
      performedByRole: 'admin',
      targetId: 'std_1001',
      targetType: 'student',
      metadata: { grade: 'Class 9', unused: undefined },
      timestamp: '2026-12-01T10:00:00Z',
    });
    const logFormula = buildAuditLogEntry({
      schoolId: 'sch_2',
      schoolName: 'GGHS Dadu',
      action: 'fee_collected',
      description: '=SUM(1+1) Fee payment PKR 2500 collected',
      performedByUid: 'uid_admin_2',
      performedByName: 'Admin Sara',
      performedByRole: 'principal',
      targetId: 'fee_99',
      targetType: 'fee',
      timestamp: '2025-10-01T08:00:00Z', // Older than 365 days from 2026-12-02
    });

    assert.equal(logRecent.metadata?.grade, 'Class 9');
    assert.equal('unused' in (logRecent.metadata || {}), false);

    // Filter by action, user, school, date range, search query
    const logs = [logRecent, logFormula];
    assert.equal(
      filterAuditLogs(logs, { ...createDefaultAuditFilterState(), action: 'fee_collected' }).length,
      1
    );
    assert.equal(
      filterAuditLogs(logs, { ...createDefaultAuditFilterState(), performedByUid: 'uid_admin_1' }).length,
      1
    );
    assert.equal(
      filterAuditLogs(logs, {
        ...createDefaultAuditFilterState(),
        dateFrom: '2026-11-01',
        dateTo: '2026-12-31',
      }).length,
      1
    );
    assert.equal(
      filterAuditLogs(logs, { ...createDefaultAuditFilterState(), searchQuery: 'GR-1001' }).length,
      1
    );

    // Retention cutoff & expired detection (1 year = 365 days)
    const refNow = new Date('2026-12-02T10:00:00Z');
    const expired = findExpiredAuditLogs(logs, 365, refNow);
    assert.equal(expired.length, 1);
    assert.equal(expired[0].id, logFormula.id);

    // CSV export + formula injection neutralization
    const csvBlob = buildAuditLogsCsvBlob(logs);
    const csvText = await csvBlob.text();
    assert.equal(csvText.includes("'=SUM(1+1)"), true);
    assert.equal(csvText.includes('Student Ahmed Ali (GR-1001)'), true);

    // RBAC checks: Teachers DENIED view; School Admin limited to own school; Super Admin view all & clear old logs
    assert.equal(
      canUserViewAuditLogs({
        isSuperAdmin: false,
        isImpersonating: false,
        effectiveRole: 'teacher',
        activeSchoolId: 'sch_1',
      }),
      false
    );
    assert.equal(
      canUserViewAuditLogs({
        isSuperAdmin: false,
        isImpersonating: false,
        effectiveRole: 'admin',
        activeSchoolId: 'sch_1',
        targetSchoolId: 'sch_2',
      }),
      false
    );
    assert.equal(
      canUserViewAuditLogs({
        isSuperAdmin: false,
        isImpersonating: false,
        effectiveRole: 'admin',
        activeSchoolId: 'sch_1',
        targetSchoolId: 'sch_1',
      }),
      true
    );
    assert.equal(
      canUserViewAuditLogs({
        isSuperAdmin: true,
        isImpersonating: false,
        effectiveRole: 'super-admin',
        targetSchoolId: 'sch_2',
      }),
      true
    );
    assert.equal(canUserClearOldAuditLogs({ isSuperAdmin: false, isImpersonating: false }), false);
    assert.equal(canUserClearOldAuditLogs({ isSuperAdmin: true, isImpersonating: false }), true);

    // Static verification of immutable Firestore rules, automatic triggers & UI integration
    const rulesSrc = fs.readFileSync(path.resolve(root, 'firestore.rules'), 'utf-8');
    const smsCtxSrc = fs.readFileSync(
      path.resolve(root, 'src/features/sms/context/SmsContext.tsx'),
      'utf-8'
    );
    const authCtxSrc = fs.readFileSync(path.resolve(root, 'src/context/AuthContext.tsx'), 'utf-8');
    const viewerSrc = fs.readFileSync(
      path.resolve(root, 'src/features/sms/components/AuditLogViewerPanel.tsx'),
      'utf-8'
    );
    const smsDashSrc = fs.readFileSync(
      path.resolve(root, 'src/features/sms/components/SmsDashboard.tsx'),
      'utf-8'
    );
    const superDashSrc = fs.readFileSync(
      path.resolve(root, 'src/features/sms/components/SuperAdminDashboard.tsx'),
      'utf-8'
    );

    assert.equal(rulesSrc.includes('match /auditLogs/{logId}'), true);
    assert.equal(rulesSrc.includes('isValidAuditLog(incoming(), schoolId)'), true);
    assert.equal(rulesSrc.includes('allow update: if false;'), true);
    assert.equal(rulesSrc.includes('data.timestamp == request.time'), true);
    assert.equal(rulesSrc.includes('data.performedByUid == request.auth.uid'), true);

    for (const actionKey of [
      'student_added',
      'student_edited',
      'student_deleted',
      'fee_structure_changed',
      'fee_collected',
      'teacher_approved',
      'teacher_rejected',
      'salary_paid',
      'exam_created',
      'exam_published',
      'marks_entered',
      'subscription_changed',
      'login',
    ]) {
      assert.equal(
        smsCtxSrc.includes(`action: '${actionKey}'`) || smsCtxSrc.includes(`'${actionKey}'`),
        true,
        `Missing automatic audit log trigger for ${actionKey}`
      );
    }
    assert.equal(authCtxSrc.includes("action: 'logout'"), true);
    assert.equal(viewerSrc.includes('Export CSV'), true);
    assert.equal(viewerSrc.includes('Clear Old Logs'), true);
    assert.equal(smsDashSrc.includes('<AuditLogViewerPanel />'), true);
    assert.equal(superDashSrc.includes('<AuditLogViewerPanel mode="super_admin" />'), true);

    console.log('✅ PASS: Phase B Immutable Audit Logs, Auto-Triggers, Filtering, CSV Export, Retention & RBAC Tests');
  }

  // Test 40: Dedicated Phase B Sidebar Links, React Router Routes & Strict Admin/Super Admin RBAC
  {
    const fs = await import('node:fs');
    const path = await import('node:path');
    const root = process.cwd();
    const { getRoutePathForTool } = await import('./smartRouting');
    const { evaluateRouteAccess } = await import('../components/ProtectedRoute');

    assert.equal(getRoutePathForTool('sms-analytics'), '/sms/analytics');
    assert.equal(getRoutePathForTool('sms-audit-logs'), '/sms/audit-logs');
    assert.equal(getRoutePathForTool('sms-export'), '/sms/export');

    const reqAdminOnly = {
      allowedRoles: ['admin', 'principal', 'super-admin'] as Array<
        'admin' | 'principal' | 'super-admin'
      >,
      requireAffiliated: true,
    };

    assert.equal(
      evaluateRouteAccess(
        { isAuthenticated: true, effectiveRole: 'admin', isAffiliated: true },
        reqAdminOnly
      ).allowed,
      true
    );
    assert.equal(
      evaluateRouteAccess(
        { isAuthenticated: true, effectiveRole: 'principal', isAffiliated: true },
        reqAdminOnly
      ).allowed,
      true
    );
    assert.equal(
      evaluateRouteAccess(
        { isAuthenticated: true, effectiveRole: 'super-admin', isAffiliated: false },
        { ...reqAdminOnly, requireAffiliated: false }
      ).allowed,
      true
    );
    for (const deniedRole of ['teacher', 'parent', 'student'] as const) {
      assert.equal(
        evaluateRouteAccess(
          { isAuthenticated: true, effectiveRole: deniedRole, isAffiliated: true },
          reqAdminOnly
        ).allowed,
        false,
        `Role ${deniedRole} should not access admin Phase B routes`
      );
    }

    const appSrc = fs.readFileSync(path.resolve(root, 'src/App.tsx'), 'utf-8');
    const { getRouteMetaForPathname } = await import('../App');
    const { isRoutePathMatch } = await import('../utils/smartRouting');
    assert.equal(getRouteMetaForPathname('/sms/analytics').toolId, 'sms-analytics');
    assert.equal(getRouteMetaForPathname('/sms/audit-logs').toolId, 'sms-audit-logs');
    assert.equal(getRouteMetaForPathname('/sms/export').toolId, 'sms-export');
    assert.equal(isRoutePathMatch('/sms/analytics', '/sms/analytics'), true);
    assert.equal(isRoutePathMatch('/sms/audit-logs', '/sms/audit-logs'), true);
    assert.equal(isRoutePathMatch('/sms/export', '/sms/export'), true);

    assert.equal(appSrc.includes('to="/sms/analytics"'), true);
    assert.equal(appSrc.includes('to="/sms/audit-logs"'), true);
    assert.equal(appSrc.includes('to="/sms/export"'), true);
    assert.equal(appSrc.includes('path="/sms/analytics"'), true);
    assert.equal(appSrc.includes('path="/sms/audit-logs"'), true);
    assert.equal(appSrc.includes('path="/sms/export"'), true);
    assert.equal(appSrc.includes('canViewAdminOperations'), true);
    assert.equal(appSrc.includes('<AnalyticsDashboardPanel />'), true);
    assert.equal(appSrc.includes('<AuditLogViewerPanel />'), true);
    assert.equal(appSrc.includes('<DataExportPanel />'), true);

    console.log('✅ PASS: Phase B Sidebar Links, Dedicated Routes (/sms/analytics, /sms/audit-logs, /sms/export) & RBAC Tests');
  }

  // Test 41: Phase C Internal Direct Chat, Real-Time Listeners, Attachments, Support Tickets & RBAC
  {
    const fs = await import('node:fs');
    const path = await import('node:path');
    const root = process.cwd();

    const {
      buildDirectChatId,
      canInitiateDirectChat,
      resolveAvailableChatContacts,
      validateAttachmentFile,
      MAX_CHAT_ATTACHMENT_BYTES,
      canUserAccessSupportTickets,
      canUserUpdateSupportTicketStatus,
      computeUnreadChatCount,
      computeUnreadSupportTicketCount,
      filterSupportTickets,
      buildChatMessageNotificationItem,
      buildSupportTicketNotificationItem,
    } = await import('../features/sms/utils/chatTicketHelpers');
    const { evaluateRouteAccess } = await import('../components/ProtectedRoute');

    // 1. Deterministic Chat ID & Pair RBAC
    assert.equal(
      buildDirectChatId('sch_1', 'uid_z', 'uid_a'),
      buildDirectChatId('sch_1', 'uid_a', 'uid_z')
    );
    assert.equal(canInitiateDirectChat('admin', 'teacher'), true);
    assert.equal(canInitiateDirectChat('teacher', 'parent'), true);
    assert.equal(canInitiateDirectChat('admin', 'parent'), true);
    assert.equal(canInitiateDirectChat('parent', 'parent'), false);
    assert.equal(canInitiateDirectChat('teacher', 'student'), false);
    assert.equal(canInitiateDirectChat('super-admin', 'teacher'), false);

    // 2. Contact scoping RBAC across Teacher, Parent, Student & Super Admin
    const school: any = {
      id: 'sch_c1',
      name: 'GBHS Sakrand',
      adminUids: ['adm_uid_1'],
      primaryAdminName: 'Principal Karim',
      primaryAdminEmail: 'karim@sakrand.edu.pk',
    };
    const classes: any[] = [
      { id: 'c_1', grade: 'Class 9', section: 'A', classTeacherId: 'tch_1', classTeacherName: 'Sir Tariq' },
      { id: 'c_2', grade: 'Class 10', section: 'A', classTeacherId: 'tch_2', classTeacherName: 'Ms. Sana' },
    ];
    const teachers: any[] = [
      { id: 'tch_1', name: 'Sir Tariq', email: 'tariq@sakrand.edu.pk', assignedClasses: ['c_1'] },
      { id: 'tch_2', name: 'Ms. Sana', email: 'sana@sakrand.edu.pk', assignedClasses: ['c_2'] },
    ];
    const students: any[] = [
      { id: 'stu_1', grNumber: 'GR-1', fullName: 'Bilal', fatherName: 'Raza', classId: 'c_1', grade: 'Class 9', section: 'A', status: 'active', parentUid: 'par_uid_1', guardianPhone: '03001234567' },
      { id: 'stu_2', grNumber: 'GR-2', fullName: 'Hina', fatherName: 'Iqbal', classId: 'c_2', grade: 'Class 10', section: 'A', status: 'active', parentUid: 'par_uid_2', guardianPhone: '03009876543' },
    ];

    const teacherContacts = resolveAvailableChatContacts({
      role: 'teacher',
      isSuperAdmin: false,
      isImpersonating: false,
      currentUid: 'tch_1',
      school,
      classes,
      teachers,
      approvedSchoolStaffUsers: [],
      students,
      assignedStudents: [students[0]], // Strictly assigned Class 9 only
      timetableEntries: [],
    });
    assert.equal(teacherContacts.some((c) => c.uid === 'adm_uid_1'), true);
    assert.equal(teacherContacts.some((c) => c.uid === 'par_uid_1'), true);
    assert.equal(teacherContacts.some((c) => c.uid === 'par_uid_2'), false); // Unassigned class parent hidden!

    const parentContacts = resolveAvailableChatContacts({
      role: 'parent',
      isSuperAdmin: false,
      isImpersonating: false,
      currentUid: 'par_uid_1',
      school,
      classes,
      teachers,
      approvedSchoolStaffUsers: [],
      students: [students[0]],
      assignedStudents: [students[0]],
      timetableEntries: [],
    });
    assert.equal(parentContacts.some((c) => c.uid === 'tch_1'), true);
    assert.equal(parentContacts.some((c) => c.uid === 'tch_2'), false); // Other class teacher hidden!

    assert.equal(
      resolveAvailableChatContacts({
        role: 'student',
        isSuperAdmin: false,
        isImpersonating: false,
        currentUid: 'stu_uid_1',
        school,
        classes,
        teachers,
        approvedSchoolStaffUsers: [],
        students: [students[0]],
        assignedStudents: [students[0]],
        timetableEntries: [],
      }).length,
      0
    );

    // 3. Attachment validation (500 KB max, images & PDFs only)
    assert.equal(
      validateAttachmentFile({ name: 'report.pdf', type: 'application/pdf', size: 1024 }).valid,
      true
    );
    assert.equal(
      validateAttachmentFile({ name: 'shot.png', type: 'image/png', size: MAX_CHAT_ATTACHMENT_BYTES + 1 }).valid,
      false
    );
    assert.equal(
      validateAttachmentFile({ name: 'script.exe', type: 'application/x-msdownload', size: 100 }).valid,
      false
    );

    // 4. Support Tickets RBAC, Filtering & Notification Payloads
    assert.equal(
      canUserAccessSupportTickets({
        isSuperAdmin: false,
        isImpersonating: false,
        effectiveRole: 'teacher',
        activeSchoolId: 'sch_c1',
      }),
      false
    );
    assert.equal(
      canUserAccessSupportTickets({
        isSuperAdmin: false,
        isImpersonating: false,
        effectiveRole: 'admin',
        activeSchoolId: 'sch_c1',
        ticketSchoolId: 'sch_other',
      }),
      false
    );
    assert.equal(
      canUserAccessSupportTickets({
        isSuperAdmin: false,
        isImpersonating: false,
        effectiveRole: 'admin',
        activeSchoolId: 'sch_c1',
        ticketSchoolId: 'sch_c1',
      }),
      true
    );
    assert.equal(
      canUserUpdateSupportTicketStatus({ isSuperAdmin: false, isImpersonating: false }),
      false
    );
    assert.equal(
      canUserUpdateSupportTicketStatus({ isSuperAdmin: true, isImpersonating: false }),
      true
    );

    const mockThreads: any[] = [
      { id: 'c1', unreadCountByUid: { adm_uid_1: 2, tch_1: 1 } },
      { id: 'c2', unreadCountByUid: { adm_uid_1: 3 } },
    ];
    assert.equal(computeUnreadChatCount(mockThreads, 'adm_uid_1'), 5);

    const mockTickets: any[] = [
      {
        id: 't1',
        ticketNumber: 'TKT-2026-1001',
        schoolId: 'sch_c1',
        schoolName: 'GBHS Sakrand',
        subject: 'Safepay Billing Receipt',
        description: 'Need receipt confirmation',
        category: 'billing',
        priority: 'high',
        status: 'open',
        createdByName: 'Principal Karim',
        unreadBySuperAdmin: true,
        unreadBySchoolAdmin: false,
        createdAt: '2026-12-01T10:00:00Z',
      },
      {
        id: 't2',
        ticketNumber: 'TKT-2026-1002',
        schoolId: 'sch_c2',
        schoolName: 'GGHS Dadu',
        subject: 'CSV Export question',
        description: 'Resolved query',
        category: 'general',
        priority: 'low',
        status: 'resolved',
        createdByName: 'Principal Sara',
        unreadBySuperAdmin: false,
        unreadBySchoolAdmin: true,
        createdAt: '2026-12-01T09:00:00Z',
      },
    ];
    assert.equal(
      computeUnreadSupportTicketCount({
        tickets: mockTickets,
        isSuperAdmin: true,
        isImpersonating: false,
        effectiveRole: 'super-admin',
      }),
      1
    );
    assert.equal(
      filterSupportTickets(mockTickets, {
        status: 'open',
        priority: 'high',
        schoolId: 'ALL',
        searchQuery: 'Safepay',
      }).length,
      1
    );

    const chatNotif = buildChatMessageNotificationItem({
      schoolId: 'sch_c1',
      schoolName: 'GBHS Sakrand',
      recipient: teacherContacts.find((c) => c.uid === 'par_uid_1')!,
      senderUid: 'tch_1',
      senderName: 'Sir Tariq',
      messagePreview: 'Please check homework update.',
      chatId: 'sch_c1__par_uid_1__tch_1',
    });
    assert.equal(chatNotif.triggerSource, 'chat_message');

    const tktNotif = buildSupportTicketNotificationItem({
      ticket: mockTickets[0],
      eventTitle: 'Status Updated',
      actorUid: 'super_uid',
      actorName: 'Super Admin',
      recipientName: 'Principal Karim',
      recipientEmail: 'karim@sakrand.edu.pk',
    });
    assert.equal(tktNotif.triggerSource, 'support_ticket');

    // Route RBAC checks
    assert.equal(
      evaluateRouteAccess(
        { isAuthenticated: true, effectiveRole: 'parent', isAffiliated: false },
        { allowedRoles: ['admin', 'principal', 'teacher', 'parent'], requireAffiliated: false }
      ).allowed,
      true
    );
    assert.equal(
      evaluateRouteAccess(
        { isAuthenticated: true, effectiveRole: 'teacher', isAffiliated: true },
        { allowedRoles: ['admin', 'principal', 'super-admin'], requireAffiliated: true }
      ).allowed,
      false
    );

    // Rules, Firestore onSnapshot & UI wiring checks
    const rulesSrc = fs.readFileSync(path.resolve(root, 'firestore.rules'), 'utf-8');
    const serviceSrc = fs.readFileSync(
      path.resolve(root, 'src/features/sms/services/smsFirestoreService.ts'),
      'utf-8'
    );
    const chatPanelSrc = fs.readFileSync(
      path.resolve(root, 'src/features/sms/components/InternalChatPanel.tsx'),
      'utf-8'
    );
    const ticketPanelSrc = fs.readFileSync(
      path.resolve(root, 'src/features/sms/components/SupportTicketsPanel.tsx'),
      'utf-8'
    );
    const smsDashSrc = fs.readFileSync(
      path.resolve(root, 'src/features/sms/components/SmsDashboard.tsx'),
      'utf-8'
    );
    const superDashSrc = fs.readFileSync(
      path.resolve(root, 'src/features/sms/components/SuperAdminDashboard.tsx'),
      'utf-8'
    );
    const parentDashSrc = fs.readFileSync(
      path.resolve(root, 'src/features/sms/components/ParentDashboard.tsx'),
      'utf-8'
    );
    const appSrc = fs.readFileSync(path.resolve(root, 'src/App.tsx'), 'utf-8');

    assert.equal(rulesSrc.includes('match /chats/{chatId}'), true);
    assert.equal(rulesSrc.includes('match /messages/{messageId}'), true);
    assert.equal(rulesSrc.includes('match /supportTickets/{ticketId}'), true);
    assert.equal(rulesSrc.includes('canParticipateInSchoolChat'), true);
    assert.equal(serviceSrc.includes('onSnapshot'), true);
    assert.equal(serviceSrc.includes('subscribeToUserChatsInFirestore'), true);
    assert.equal(serviceSrc.includes('subscribeToSupportTicketsInFirestore'), true);
    assert.equal(chatPanelSrc.includes('School Messages &amp; Direct Chat'), true);
    assert.equal(ticketPanelSrc.includes('Create Support Ticket for Super Admin'), true);
    assert.equal(smsDashSrc.includes('<InternalChatPanel />'), true);
    assert.equal(smsDashSrc.includes('<SupportTicketsPanel />'), true);
    assert.equal(superDashSrc.includes('<SupportTicketsPanel />'), true);
    assert.equal(parentDashSrc.includes('<InternalChatPanel />'), true);
    assert.equal(appSrc.includes('path="/sms/messages"'), true);
    assert.equal(appSrc.includes('path="/sms/support"'), true);

    console.log('✅ PASS: Phase C Internal Direct Chat, Real-Time Listeners, Attachments, Support Tickets & RBAC Tests');
  }

  // Test 42: SEO & Marketing Features (Public Landing Page, Blog CMS, Dynamic Meta, Sitemap & Robots.txt)
  console.log('\n[Test 42] Testing SEO, Marketing Landing Page, Blog CMS, Sitemap & Robots.txt...');
  {
    const {
      slugifyBlogTitle,
      parseBlogContentBlocks,
      validateBlogPostInput,
      sanitizeBlogFeaturedImageUrl,
      generateRobotsTxtContent,
      generateSitemapXml,
      mergeBlogPostsWithSeed,
      buildCanonicalUrl,
    } = await import('../features/sms/utils/blogSeoHelpers');

    // 1. Slugification & Validation
    assert.equal(
      slugifyBlogTitle('How to Manage School Fees Digitally in Pakistan!'),
      'how-to-manage-school-fees-digitally-in-pakistan'
    );
    const invalidBlog = validateBlogPostInput({
      title: 'Hi',
      content: 'Too short',
    });
    assert.equal(invalidBlog.valid, false);

    const validBlog = validateBlogPostInput({
      title: 'Digital Exam Results & Parent Notifications',
      content:
        '## Automated Marksheets\n\nSchools in **Sindh** and *Punjab* publish exams smoothly.\n\n- Attendance alerts\n- Fee vouchers',
      tags: 'Exams, Parent Portal, Sindh',
    });
    assert.equal(validBlog.valid, true);
    assert.equal(validBlog.normalized.slug, 'digital-exam-results-parent-notifications');
    assert.deepEqual(validBlog.normalized.tags, ['Exams', 'Parent Portal', 'Sindh']);

    // 2. XSS-safe image URL & structured block parsing
    assert.equal(sanitizeBlogFeaturedImageUrl('javascript:alert(1)'), '');
    assert.equal(
      sanitizeBlogFeaturedImageUrl('https://cdn.example.com/banner.jpg'),
      'https://cdn.example.com/banner.jpg'
    );
    const blocks = parseBlogContentBlocks(
      '## Safe Heading\n\n<script>alert("xss")</script>Clean **bold** copy and [bad](javascript:alert(1)) vs [safe](https://pakedu.vercel.app/blog).'
    );
    assert.equal(blocks[0].type, 'h2');
    const serialized = JSON.stringify(blocks);
    assert.equal(serialized.includes('<script>'), false);

    // 3. Sitemap XML & robots.txt generation
    const mergedPosts = mergeBlogPostsWithSeed([
      {
        id: 'custom_post_1',
        title: 'Campus Digital Launch',
        slug: 'campus-digital-launch',
        excerpt: 'Summary',
        content: '## Launch\n\nDigital school operations guide for administrators.',
        author: 'Super Admin',
        date: '2026-12-01',
        tags: ['Campus'],
        published: true,
      },
      {
        id: 'draft_post_2',
        title: 'Internal Draft Guide',
        slug: 'internal-draft-guide',
        excerpt: 'Draft summary',
        content: 'Draft content should stay out of public sitemap.',
        author: 'Super Admin',
        date: '2026-12-01',
        tags: ['Draft'],
        published: false,
      },
    ]);
    assert.equal(mergedPosts.some((p) => p.slug === 'campus-digital-launch'), true);
    assert.equal(mergedPosts.some((p) => p.slug === 'internal-draft-guide'), false);

    const sitemapXml = generateSitemapXml(mergedPosts);
    assert.equal(sitemapXml.includes('<loc>https://pakedu.vercel.app/</loc>'), true);
    assert.equal(sitemapXml.includes('<loc>https://pakedu.vercel.app/blog</loc>'), true);
    assert.equal(sitemapXml.includes('<loc>https://pakedu.vercel.app/blog/campus-digital-launch</loc>'), true);
    assert.equal(sitemapXml.includes('internal-draft-guide'), false);

    const robotsTxt = generateRobotsTxtContent();
    assert.equal(robotsTxt.includes('Allow: /blog'), true);
    assert.equal(robotsTxt.includes('Disallow: /sms/'), true);
    assert.equal(robotsTxt.includes('Disallow: /super-admin'), true);
    assert.equal(robotsTxt.includes('Sitemap: https://pakedu.vercel.app/sitemap.xml'), true);
    assert.equal(buildCanonicalUrl('/blog/test-article'), 'https://pakedu.vercel.app/blog/test-article');

    // 4. Static SEO Artifacts & Wiring Verification
    const root = process.cwd();
    const landingSrc = fs.readFileSync(path.resolve(root, 'src/components/LandingPage.tsx'), 'utf-8');
    const blogListSrc = fs.readFileSync(path.resolve(root, 'src/components/BlogListPage.tsx'), 'utf-8');
    const blogPostSrc = fs.readFileSync(path.resolve(root, 'src/components/BlogPostPage.tsx'), 'utf-8');
    const seoHeadSrc = fs.readFileSync(path.resolve(root, 'src/components/SeoHead.tsx'), 'utf-8');
    const mainSrc = fs.readFileSync(path.resolve(root, 'src/main.tsx'), 'utf-8');
    const cmsSrc = fs.readFileSync(path.resolve(root, 'src/features/sms/components/SuperAdminBlogCmsPanel.tsx'), 'utf-8');
    const superDashSrc = fs.readFileSync(path.resolve(root, 'src/features/sms/components/SuperAdminDashboard.tsx'), 'utf-8');
    const rulesSrc = fs.readFileSync(path.resolve(root, 'firestore.rules'), 'utf-8');
    const vercelSrc = fs.readFileSync(path.resolve(root, 'vercel.json'), 'utf-8');
    const publicRobots = fs.readFileSync(path.resolve(root, 'public/robots.txt'), 'utf-8');
    const publicSitemap = fs.readFileSync(path.resolve(root, 'public/sitemap.xml'), 'utf-8');
    const apiSystemSrc = fs.readFileSync(path.resolve(root, 'api/system.ts'), 'utf-8');
    const apiAiSrc = fs.readFileSync(path.resolve(root, 'api/ai.ts'), 'utf-8');
    const apiBillingSrc = fs.readFileSync(path.resolve(root, 'api/billing.ts'), 'utf-8');
    const appSrc = fs.readFileSync(path.resolve(root, 'src/App.tsx'), 'utf-8');

    const apiDirFiles = fs
      .readdirSync(path.resolve(root, 'api'))
      .filter((f) => (f.endsWith('.ts') || f.endsWith('.js')) && !f.startsWith('_'));
    assert.equal(apiDirFiles.length <= 12, true, `Vercel Hobby limit requires <= 12 functions, got ${apiDirFiles.length}`);
    assert.equal(apiDirFiles.length, 6);
    assert.equal(apiAiSrc.includes('generateLessonPlanWithGemini'), true);
    assert.equal(apiAiSrc.includes('generateQuestionPaperWithGemini'), true);
    assert.equal(apiAiSrc.includes('handleCvBuild'), true);
    assert.equal(apiBillingSrc.includes('createBillingCheckoutSession'), true);

    assert.equal(landingSrc.includes('The Intelligent Portal That Plans Your Year With AI'), true);
    assert.equal(landingSrc.includes("Teacher&apos;s AI Studio"), true);
    assert.equal(landingSrc.includes('Sindh Salary Calculator (BPS-01 to BPS-22)'), true);
    assert.equal(landingSrc.includes('SELD FRAMES Leave Proforma (38 Leave Types)'), true);
    assert.equal(landingSrc.includes('AtlierCV Studio (ATS-Ready)'), true);
    assert.equal(landingSrc.includes('Get Started'), true);
    assert.equal(landingSrc.includes('Try Demo'), true);
    assert.equal(landingSrc.includes('loading="lazy"'), true);
    assert.equal(blogListSrc.includes('loading="lazy"'), true);
    assert.equal(blogPostSrc.includes('parseBlogContentBlocks'), true);
    assert.equal(blogPostSrc.includes('dangerouslySetInnerHTML'), false);
    assert.equal(seoHeadSrc.includes('react-helmet-async'), true);
    assert.equal(mainSrc.includes('HelmetProvider'), true);
    assert.equal(cmsSrc.includes('SuperAdminBlogCmsPanel'), true);
    assert.equal(superDashSrc.includes('SuperAdminBlogCmsPanel'), true);
    assert.equal(rulesSrc.includes('match /blogPosts/{postId}'), true);
    assert.equal(vercelSrc.includes('"/sitemap.xml"'), true);
    assert.equal(publicRobots.includes('Sitemap: https://pakedu.vercel.app/sitemap.xml'), true);
    assert.equal(publicSitemap.includes('https://pakedu.vercel.app/blog'), true);
    assert.equal(apiSystemSrc.includes("collection('blogPosts')"), true);
    assert.equal(appSrc.includes("React.lazy(() => import('./components/LandingPage'))"), true);
    assert.equal(appSrc.includes('path="/blog/:slug"'), true);
    assert.equal(appSrc.includes('path="/home"'), true);

    console.log('✅ PASS: SEO, Marketing Landing Page, Blog CMS, Dynamic Meta, Sitemap & Robots.txt Tests');
  }

  // Test 43: Critical Fixes (JazzCash/Easypaisa Proof Verification, Enterprise Rs. 15,000/mo, Blog CMS Visibility & Footer Links)
  console.log('\n[Test 43] Testing JazzCash/Easypaisa Proof Verification, Enterprise Plan Pricing, Blog CMS & Footer Links...');
  {
    const {
      DEFAULT_SUBSCRIPTION_PLANS,
      getPlanPriceForCycle,
      mergeWithDefaultPlans,
      computeBillingRevenueMetrics,
    } = await import('../features/sms/utils/billingHelpers');

    // 1. Enterprise plan must be Rs. 15,000/mo on monthly cycle & Rs. 150,000/yr on yearly cycle
    const enterpriseDefault = DEFAULT_SUBSCRIPTION_PLANS.find((p) => p.id === 'enterprise')!;
    assert.equal(enterpriseDefault.pricePkr, 15000);
    assert.equal(enterpriseDefault.duration, 'monthly');
    assert.equal(getPlanPriceForCycle(enterpriseDefault, 'monthly'), 15000);
    assert.equal(getPlanPriceForCycle(enterpriseDefault, 'yearly'), 150000);

    // Legacy cached Firestore enterprise doc with duration:'yearly' must normalize back to monthly Rs. 15,000/mo
    const normalizedFromLegacy = mergeWithDefaultPlans([
      {
        ...enterpriseDefault,
        duration: 'yearly',
        durationDays: 365,
        pricePkr: 15000,
        yearlyPricePkr: 150000,
      },
    ]);
    const mergedEnt = normalizedFromLegacy.find((p) => p.id === 'enterprise')!;
    assert.equal(mergedEnt.duration, 'monthly');
    assert.equal(getPlanPriceForCycle(mergedEnt, 'monthly'), 15000);
    assert.equal(getPlanPriceForCycle(mergedEnt, 'yearly'), 150000);

    // 2. Pending JazzCash / Easypaisa payments appear in pendingVerificationPayments without counting as revenue
    const metricsWithPending = computeBillingRevenueMetrics({
      schools: [],
      subscriptionsBySchool: {},
      payments: [
        {
          id: 'pay_jc_pending',
          schoolId: 'sch_1',
          schoolName: 'Model School',
          planId: 'enterprise',
          planName: 'Enterprise',
          tier: 'enterprise',
          billingCycle: 'monthly',
          amountPkr: 15000,
          currency: 'PKR',
          gateway: 'jazzcash',
          status: 'pending_verification',
          transactionRef: 'TID-99887766',
          transactionId: 'TID-99887766',
          submittedAt: '2026-12-03T10:00:00.000Z',
          createdAt: '2026-12-03T10:00:00.000Z',
        },
      ],
    });
    assert.equal(metricsWithPending.pendingVerificationPayments.length, 1);
    assert.equal(metricsWithPending.totalRevenuePkr, 0);

    const root = process.cwd();
    const checkoutSrc = fs.readFileSync(
      path.resolve(root, 'src/features/sms/components/BillingCheckoutModal.tsx'),
      'utf-8'
    );
    const superPanelsSrc = fs.readFileSync(
      path.resolve(root, 'src/features/sms/components/SuperAdminBillingPanels.tsx'),
      'utf-8'
    );
    const superDashSrc = fs.readFileSync(
      path.resolve(root, 'src/features/sms/components/SuperAdminDashboard.tsx'),
      'utf-8'
    );
    const smsCtxSrc = fs.readFileSync(
      path.resolve(root, 'src/features/sms/context/SmsContext.tsx'),
      'utf-8'
    );
    const rulesSrc = fs.readFileSync(path.resolve(root, 'firestore.rules'), 'utf-8');
    const chromeSrc = fs.readFileSync(path.resolve(root, 'src/components/MarketingChrome.tsx'), 'utf-8');
    const landingSrc = fs.readFileSync(path.resolve(root, 'src/components/LandingPage.tsx'), 'utf-8');

    assert.equal(checkoutSrc.includes("status: 'pending_verification'"), true);
    assert.equal(checkoutSrc.includes('Transaction ID (TID'), true);
    assert.equal(checkoutSrc.includes('Upload Payment Receipt Screenshot'), true);
    assert.equal(superPanelsSrc.includes('Approve &amp; Upgrade'), true);
    assert.equal(superPanelsSrc.includes('View Screenshot'), true);
    assert.equal(superPanelsSrc.includes('rejectSchoolPayment'), true);
    assert.equal(smsCtxSrc.includes('approveSchoolPayment'), true);
    assert.equal(smsCtxSrc.includes('rejectSchoolPayment'), true);
    assert.equal(smsCtxSrc.includes("  'approveSchoolPayment'") || smsCtxSrc.includes("'approveSchoolPayment'"), true);
    assert.equal(smsCtxSrc.includes("!demoMode && isSuperAdmin && !PLATFORM_SYNC_OPERATIONS.has(operation)"), true);
    assert.equal(rulesSrc.includes("'pending_verification'"), true);
    assert.equal(rulesSrc.includes("!(incoming().gateway in ['jazzcash', 'easypaisa'])"), true);
    assert.equal(rulesSrc.includes('match /subscription/{subId}'), true);
    assert.equal(rulesSrc.includes('match /payments/{paymentId}'), true);

    // 3. Super Admin Blog CMS visibility & navigation
    assert.equal(superDashSrc.includes('flex-wrap items-center gap-2'), true);
    assert.equal(superDashSrc.includes("setActiveTab('blog_cms')"), true);
    assert.equal(superDashSrc.includes('<span>Blog CMS</span>'), true);

    // 4. Footer links & smooth hash scrolling
    for (const expectedLink of [
      '/about',
      '/contact',
      '/privacy-policy',
      '/terms-of-service',
      '/blog',
      '/#sms-features',
      '/#ai-studio',
      '/#teacher-tools',
      '/#pricing',
    ]) {
      assert.equal(chromeSrc.includes(expectedLink), true, `Missing footer link ${expectedLink}`);
    }
    assert.equal(chromeSrc.includes('scrollToMarketingAnchor'), true);
    assert.equal(landingSrc.includes('scrollToMarketingAnchor'), true);

    console.log('✅ PASS: JazzCash/Easypaisa Proof Verification, Enterprise Plan Rs. 15,000/mo, Blog CMS & Footer Links Tests');
  }

  // 44. UI Polish (Zero Dev Tags) & Real-Time Online/Save/Sync Indicators Tests
  {
    const root = process.cwd();
    const uiFilesToAudit = [
      'src/App.tsx',
      'src/features/sms/components/SmsDashboard.tsx',
      'src/features/sms/components/DailyAttendanceRegister.tsx',
      'src/features/sms/components/HomeworkManager.tsx',
      'src/features/sms/components/StudentsPreview.tsx',
      'src/features/sms/components/AttendancePreview.tsx',
    ];
    for (const rel of uiFilesToAudit) {
      const content = fs.readFileSync(path.resolve(root, rel), 'utf-8');
      assert.equal(
        /(Phase\s+[0-9A-Za-z]|Coming Soon|In Development)/.test(content),
        false,
        `${rel} must not contain leftover dev/phase/placeholder tags`
      );
    }

    const appSrc = fs.readFileSync(path.resolve(root, 'src/App.tsx'), 'utf-8');
    const smsCtxSrc = fs.readFileSync(
      path.resolve(root, 'src/features/sms/context/SmsContext.tsx'),
      'utf-8'
    );

    // Top header Online / Offline pill & Sync Queue pending badge
    assert.equal(appSrc.includes('data-testid="connection-status-pill"'), true);
    assert.equal(appSrc.includes("isOnline ? 'Online' : 'Offline'"), true);
    assert.equal(appSrc.includes('data-testid="sync-pending-badge"'), true);
    assert.equal(appSrc.includes('{pendingSyncCount} pending'), true);

    // Real-time connectivity listeners + Save status toast phases + Sync complete toast
    assert.equal(smsCtxSrc.includes('navigator.onLine'), true);
    assert.equal(smsCtxSrc.includes("window.addEventListener('online'"), true);
    assert.equal(smsCtxSrc.includes("window.addEventListener('offline'"), true);
    assert.equal(smsCtxSrc.includes('data-testid="save-status-toast"'), true);
    assert.equal(smsCtxSrc.includes("'Saving...'"), true);
    assert.equal(smsCtxSrc.includes("'Saved successfully'"), true);
    assert.equal(smsCtxSrc.includes("'Saved offline. Will sync when online.'"), true);
    assert.equal(smsCtxSrc.includes('`Save failed: ${baseReason}`'), true);
    assert.equal(smsCtxSrc.includes("'All changes synced'"), true);

    console.log('✅ PASS: UI Polish (Zero Dev Tags) & Real-Time Online/Save/Sync Indicators Tests');
  }

  // 45. Android APK Safe Areas, 100dvh Fit, Dark-Mode Contrast & Bottom Nav Clickability Tests
  {
    const root = process.cwd();
    const indexHtmlSrc = fs.readFileSync(path.resolve(root, 'index.html'), 'utf-8');
    const capConfigSrc = fs.readFileSync(path.resolve(root, 'capacitor.config.ts'), 'utf-8');
    const indexCssSrc = fs.readFileSync(path.resolve(root, 'src/index.css'), 'utf-8');
    const appSrc = fs.readFileSync(path.resolve(root, 'src/App.tsx'), 'utf-8');
    const landingSrc = fs.readFileSync(path.resolve(root, 'src/components/LandingPage.tsx'), 'utf-8');
    const superDashSrc = fs.readFileSync(
      path.resolve(root, 'src/features/sms/components/SuperAdminDashboard.tsx'),
      'utf-8'
    );
    const smsDashSrc = fs.readFileSync(
      path.resolve(root, 'src/features/sms/components/SmsDashboard.tsx'),
      'utf-8'
    );

    // 1. Android APK viewport-fit & SystemBars CSS inset configuration
    assert.equal(indexHtmlSrc.includes('viewport-fit=cover'), true);
    assert.equal(indexHtmlSrc.includes('name="theme-color"'), true);
    assert.equal(capConfigSrc.includes("insetsHandling: 'css'"), true);
    assert.equal(capConfigSrc.includes("initialViewportFitValueHint: 'cover'"), true);

    // 2. Tailwind v4 class-based dark mode + safe-area top/bottom + 100dvh + overflow-x: clip
    assert.equal(
      indexCssSrc.includes('@custom-variant dark (&:where(.dark, .dark *, .dark-mode, .dark-mode *));'),
      true
    );
    assert.equal(indexCssSrc.includes('--app-safe-top: max(env(safe-area-inset-top, 0px), var(--safe-area-inset-top, 0px));'), true);
    assert.equal(indexCssSrc.includes('--app-safe-bottom: max(env(safe-area-inset-bottom, 0px), var(--safe-area-inset-bottom, 0px));'), true);
    assert.equal(indexCssSrc.includes('overflow-x: clip;'), true);
    assert.equal(indexCssSrc.includes('min-height: 100dvh;'), true);

    // 3. Bottom Nav stacking & hit-testing guarantees (z-[55], pointer-events-auto, overflow-x-clip shell)
    assert.equal(appSrc.includes('app-bottom-nav no-print lg:hidden fixed bottom-0 inset-x-0 z-[55] pointer-events-auto'), true);
    assert.equal(appSrc.includes('app-shell-viewport min-h-[100dvh] flex flex-col lg:flex-row transition-colors w-full max-w-full overflow-x-clip'), true);
    assert.equal(appSrc.includes('min-w-0 overflow-x-clip'), true);
    assert.equal(appSrc.includes('pb-24 lg:py-6'), true);

    // 4. High-contrast text on dark burgundy/navy containers & zero dark:bg without dark:text collisions
    assert.equal(superDashSrc.includes('text-[#78716C] leading-relaxed'), false);
    assert.equal(smsDashSrc.includes('text-[10px] text-[#78716C] hover:text-white'), false);
    assert.equal(landingSrc.includes('min-h-[100dvh]'), true);
    assert.equal(landingSrc.includes('text-slate-400'), false);

    console.log('✅ PASS: Android APK Safe Areas, 100dvh Fit, Dark-Mode Contrast & Bottom Nav Clickability Tests');
  }

  // 46. Production-Safe Logger Utility & Zero Raw console.log/console.warn Audit Tests
  {
    const originalLog = console.log;
    const originalWarn = console.warn;
    const originalInfo = console.info;
    const originalDebug = console.debug;
    const recorded: Array<{ level: string; args: unknown[] }> = [];

    console.log = (...args: unknown[]) => recorded.push({ level: 'log', args });
    console.warn = (...args: unknown[]) => recorded.push({ level: 'warn', args });
    console.info = (...args: unknown[]) => recorded.push({ level: 'info', args });
    console.debug = (...args: unknown[]) => recorded.push({ level: 'debug', args });

    try {
      assert.equal(isProductionEnvironment({ prod: false }), false);
      assert.equal(isProductionEnvironment({ prod: true }), true);
      assert.equal(isProductionEnvironment({ nodeEnv: 'development' }), false);
      assert.equal(isProductionEnvironment({ nodeEnv: 'production' }), true);

      const devLogger = createLogger(() => isProductionEnvironment({ prod: false }));
      devLogger.log('dev-hello', 1);
      devLogger.warn('dev-caution', 2);
      devLogger.info('dev-info', 3);
      devLogger.debug('dev-debug', 4);
      assert.equal(recorded.length, 4);
      assert.deepEqual(recorded[0], { level: 'log', args: ['dev-hello', 1] });
      assert.deepEqual(recorded[1], { level: 'warn', args: ['dev-caution', 2] });

      recorded.length = 0;
      const prodLogger = createLogger(() => isProductionEnvironment({ prod: true }));
      prodLogger.log('prod-hidden-log');
      prodLogger.warn('prod-hidden-warn');
      prodLogger.info('prod-hidden-info');
      prodLogger.debug('prod-hidden-debug');
      assert.equal(recorded.length, 0);

      // Exported default logger should work cleanly in Node test env
      assert.equal(typeof logger.log, 'function');
      assert.equal(typeof logger.warn, 'function');
    } finally {
      console.log = originalLog;
      console.warn = originalWarn;
      console.info = originalInfo;
      console.debug = originalDebug;
    }

    const loggerSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/utils/logger.ts'), 'utf-8');
    assert.equal(loggerSrc.includes('import.meta') && loggerSrc.includes('PROD'), true);

    const auditedFiles = [
      'src/firebase.ts',
      'src/context/AuthContext.tsx',
      'src/services/offlineSyncService.ts',
      'src/utils/geminiCore.ts',
      'src/utils/cvBuilderApi.ts',
      'src/utils/printDocument.ts',
      'src/components/LessonPlanTool.tsx',
      'src/features/cv-builder/lib/mobileFileSaver.ts',
      'src/features/sms/components/SalaryPayroll.tsx',
      'src/features/sms/utils/exportArchiveCache.ts',
      'src/features/sms/services/smsFirestoreService.ts',
      'src/features/sms/context/SmsContext.tsx',
      'api/_security.ts',
      'api/billing.ts',
      'api/system.ts',
      'server.ts',
    ];
    for (const relPath of auditedFiles) {
      const content = fs.readFileSync(path.resolve(process.cwd(), relPath), 'utf-8');
      assert.equal(/console\.(log|warn)\(/.test(content), false, `Found raw console.log/warn in ${relPath}`);
      assert.equal(content.includes('logger'), true, `Missing logger usage in ${relPath}`);
    }

    console.log('✅ PASS: Production-Safe Logger Utility & Zero Raw console.log/warn Audit Tests');
  }

  // 47. Comprehensive Fee Calculations, Attendance Metrics & Exam Grading Unit Tests
  {
    // --- A. Fee Calculations ---
    assert.equal(formatMonthLabel('2026-11'), 'November 2026');
    assert.equal(formatMonthLabel('invalid'), 'invalid');
    assert.equal(getExpectedClassMonthlyFee('non_existent_class', []).grossMonthlyFee, 1500);

    const feeStructs: ClassFeeStructure[] = [
      {
        id: 'cls_9',
        schoolId: 'sch_unit',
        classId: 'cls_9',
        grade: 'Class 9',
        monthlyTuitionFee: 2000,
        admissionFee: 3000,
        examFee: 500,
        customCharges: [
          { id: 'c1', title: 'Science Lab', amount: 300 },
          { id: 'c2', title: 'Sports', amount: 200 },
        ],
        academicYear: '2026-2027',
      },
    ];
    const classFeeSummary = getExpectedClassMonthlyFee('cls_9', feeStructs);
    assert.equal(classFeeSummary.baseMonthlyTuition, 2000);
    assert.equal(classFeeSummary.customChargesAmount, 500);
    assert.equal(classFeeSummary.grossMonthlyFee, 2500);

    const rules: FeeConcessionRule[] = [
      { id: 'r_inactive', schoolId: 'sch_unit', title: 'Suspended Waiver', discountType: 'percentage', value: 50, isActive: false },
      { id: 'r_over_fixed', schoolId: 'sch_unit', title: 'Full Scholarship', discountType: 'fixed', value: 5000, isActive: true },
      { id: 'r_over_pct', schoolId: 'sch_unit', title: 'Over 100%', discountType: 'percentage', value: 150, isActive: true },
    ];
    const baseUnitStudent: Student = {
      id: 'stu_u1',
      grNumber: 'GR-901',
      fullName: 'Hamza Ali',
      fatherName: 'Tariq Ali',
      dob: '2011-05-10',
      gender: 'Male',
      classId: 'cls_9',
      grade: 'Class 9',
      section: 'A',
      admissionDate: '2026-04-01',
      status: 'active',
      guardianPhone: '0300-0000901',
    };

    assert.equal(calculateStudentDiscount(null, 2500, rules).discountAmount, 0);
    assert.equal(calculateStudentDiscount({ ...baseUnitStudent, concessionId: 'r_inactive' }, 2500, rules).discountAmount, 0);

    const fixedCapped = calculateStudentDiscount({ ...baseUnitStudent, concessionId: 'r_over_fixed' }, 2500, rules);
    assert.equal(fixedCapped.discountAmount, 2500);
    assert.equal(fixedCapped.percentEffective, 100);

    const pctCapped = calculateStudentDiscount({ ...baseUnitStudent, concessionId: 'r_over_pct' }, 2500, rules);
    assert.equal(pctCapped.discountAmount, 2500);
    assert.equal(pctCapped.percentEffective, 100);

    // Active student with no record in currentMonthKey gets auto-projected unpaid row, plus unallocated advanceBalance fallback
    const projectedLedger = calculateStudentFeeLedger(
      { ...baseUnitStudent, advanceBalance: 750 },
      feeStructs,
      [],
      rules,
      '2026-11'
    );
    assert.equal(projectedLedger.totalDue, 2500);
    assert.equal(projectedLedger.pendingBalance, 2500);
    assert.equal(projectedLedger.advanceBalance, 750);
    assert.equal(projectedLedger.rows.length, 1);
    assert.equal(projectedLedger.rows[0].status, 'unpaid');

    // Duplicate payment rows for same month keep higher paidAmount record
    const dupLow: FeePayment = {
      id: 'fp_low',
      schoolId: 'sch_unit',
      studentId: 'stu_u1',
      studentName: 'Hamza Ali',
      grNumber: 'GR-901',
      classId: 'cls_9',
      grade: 'Class 9',
      section: 'A',
      month: '2026-11',
      monthLabel: 'November 2026',
      academicYear: '2026-2027',
      baseAmount: 2000,
      customChargesAmount: 500,
      discount: 0,
      netAmount: 2500,
      paidAmount: 0,
      pendingBalance: 2500,
      status: 'unpaid',
    };
    const dupHigh: FeePayment = { ...dupLow, id: 'fp_high', paidAmount: 2500, pendingBalance: 0, status: 'paid' };
    const dedupLedger = calculateStudentFeeLedger(baseUnitStudent, feeStructs, [dupLow, dupHigh], rules, '2026-11');
    assert.equal(dedupLedger.totalPaid, 2500);
    assert.equal(dedupLedger.pendingBalance, 0);

    // Class fee status & defaulters calculation excludes inactive students and ranks by pending balance
    const activeUnpaidStudent: Student = { ...baseUnitStudent, id: 'stu_u2', grNumber: 'GR-902', fullName: 'Sara' };
    const inactiveStudent: Student = { ...baseUnitStudent, id: 'stu_u3', grNumber: 'GR-903', fullName: 'Left Student', status: 'struck_off' };
    const unitClasses: ClassSection[] = [
      {
        id: 'cls_9',
        grade: 'Class 9',
        section: 'A',
        medium: 'English',
        academicYear: '2026-2027',
        classTeacherId: 't1',
        classTeacherName: 'Teacher 1',
        totalStudents: 3,
        createdAt: '2026-04-01T00:00:00Z',
      },
    ];
    const defaulters = computeClassFeeDefaulters({
      classes: unitClasses,
      students: [baseUnitStudent, activeUnpaidStudent, inactiveStudent],
      feeStructures: feeStructs,
      feePayments: [dupHigh],
      feeConcessions: rules,
      targetMonthKey: '2026-11',
    });
    assert.equal(defaulters.length, 1);
    assert.equal(defaulters[0].studentCount, 2);
    assert.equal(defaulters[0].defaultersCount, 1);
    assert.equal(defaulters[0].collectedAmount, 2500);
    assert.equal(defaulters[0].pendingAmount, 2500);
    assert.equal(
      computeStudentMonthFeeStatus({
        student: activeUnpaidStudent,
        monthKey: '2026-11',
        feeStructures: feeStructs,
        feePayments: [dupHigh],
        feeConcessions: rules,
      }).status,
      'pending'
    );

    // --- B. Attendance Calculations ---
    const attendanceRegisters: Record<string, DailyClassAttendance> = {
      '2026-10-15_cls_9': {
        id: '2026-10-15_cls_9',
        date: '2026-10-15',
        classId: 'cls_9',
        grade: 'Class 9',
        section: 'A',
        markedByUid: 't1',
        markedByName: 'Teacher 1',
        markedAt: '2026-10-15T08:00:00Z',
        records: { stu_u1: { status: 'present' } },
        summary: { total: 1, present: 1, absent: 0, leave: 0, late: 0, percentage: 100 },
      },
      '2026-11-01_cls_9': {
        id: '2026-11-01_cls_9',
        date: '2026-11-01',
        classId: 'cls_9',
        grade: 'Class 9',
        section: 'A',
        markedByUid: 't1',
        markedByName: 'Teacher 1',
        markedAt: '2026-11-01T08:00:00Z',
        records: { stu_u1: { status: 'present' } },
        summary: { total: 1, present: 1, absent: 0, leave: 0, late: 0, percentage: 100 },
      },
      '2026-11-02_cls_9': {
        id: '2026-11-02_cls_9',
        date: '2026-11-02',
        classId: 'cls_9',
        grade: 'Class 9',
        section: 'A',
        markedByUid: 't1',
        markedByName: 'Teacher 1',
        markedAt: '2026-11-02T08:00:00Z',
        records: { stu_u1: { status: 'late', note: 'Bus delay' } },
        summary: { total: 1, present: 0, absent: 0, leave: 0, late: 1, percentage: 100 },
      },
      '2026-11-03_cls_9': {
        id: '2026-11-03_cls_9',
        date: '2026-11-03',
        classId: 'cls_9',
        grade: 'Class 9',
        section: 'A',
        markedByUid: 't1',
        markedByName: 'Teacher 1',
        markedAt: '2026-11-03T08:00:00Z',
        records: { stu_u1: { status: 'absent' } },
        summary: { total: 1, present: 0, absent: 1, leave: 0, late: 0, percentage: 0 },
      },
      '2026-11-04_cls_9': {
        id: '2026-11-04_cls_9',
        date: '2026-11-04',
        classId: 'cls_9',
        grade: 'Class 9',
        section: 'A',
        markedByUid: 't1',
        markedByName: 'Teacher 1',
        markedAt: '2026-11-04T08:00:00Z',
        records: { stu_u1: { status: 'leave', note: 'Medical' } },
        summary: { total: 1, present: 0, absent: 0, leave: 1, late: 0, percentage: 0 },
      },
      '2026-11-05_other_cls': {
        id: '2026-11-05_other_cls',
        date: '2026-11-05',
        classId: 'other_cls',
        grade: 'Class 10',
        section: 'B',
        markedByUid: 't2',
        markedByName: 'Teacher 2',
        markedAt: '2026-11-05T08:00:00Z',
        records: { stu_u1: { status: 'absent' } },
        summary: { total: 1, present: 0, absent: 1, leave: 0, late: 0, percentage: 0 },
      },
    };

    assert.equal(computePortalStudentAttendanceStats(undefined, 'cls_9', attendanceRegisters, '2026-11').monthTotal, 0);

    const novStats = computePortalStudentAttendanceStats('stu_u1', 'cls_9', attendanceRegisters, '2026-11');
    assert.equal(novStats.monthTotal, 4);
    assert.equal(novStats.monthPresent, 1);
    assert.equal(novStats.monthLate, 1);
    assert.equal(novStats.monthAbsent, 1);
    assert.equal(novStats.monthLeave, 1);
    // present (1) + late (1) = 2 of 4 => 50%; other_cls must be ignored
    assert.equal(novStats.monthPercentage, 50);
    // Overall in cls_9: 5 total (2 present + 1 late = 3) => 60%
    assert.equal(novStats.overallTotal, 5);
    assert.equal(novStats.overallPercentage, 60);
    assert.equal(novStats.recentRows[0].date, '2026-11-04');

    // Month without records falls back to allRows.slice(0, 20)
    const decFallbackStats = computePortalStudentAttendanceStats('stu_u1', 'cls_9', attendanceRegisters, '2026-12');
    assert.equal(decFallbackStats.monthTotal, 0);
    assert.equal(decFallbackStats.monthPercentage, 0);
    assert.equal(decFallbackStats.recentRows.length, 5);

    const analyticsNov = computeAnalyticsStudentAttendanceStats('stu_u1', attendanceRegisters, '2026-11-01', '2026-11-30');
    assert.equal(analyticsNov.presentDays, 1);
    assert.equal(analyticsNov.lateDays, 1);
    assert.equal(analyticsNov.absentDays, 2); // analytics helper spans registers matching date filter across classes
    assert.equal(analyticsNov.leaveDays, 1);
    assert.equal(analyticsNov.totalMarked, 5);
    assert.equal(analyticsNov.attendancePct, 40);

    const analyticsEmptyRange = computeAnalyticsStudentAttendanceStats('stu_u1', attendanceRegisters, '2027-01-01', '2027-01-31');
    assert.equal(analyticsEmptyRange.totalMarked, 0);
    assert.equal(analyticsEmptyRange.attendancePct, 100);

    // --- C. Exam Grading Boundary, Clamping, Partial Entry & Ranking Tests ---
    assert.equal(computeAcademicGrade(80).grade, 'A+');
    assert.equal(computeAcademicGrade(79.99).grade, 'A');
    assert.equal(computeAcademicGrade(70).grade, 'A');
    assert.equal(computeAcademicGrade(69.99).grade, 'B');
    assert.equal(computeAcademicGrade(60).grade, 'B');
    assert.equal(computeAcademicGrade(59.99).grade, 'C');
    assert.equal(computeAcademicGrade(50).grade, 'C');
    assert.equal(computeAcademicGrade(49.99).grade, 'D');
    assert.equal(computeAcademicGrade(40).grade, 'D');
    assert.equal(computeAcademicGrade(39.99).grade, 'E');
    assert.equal(computeAcademicGrade(33).grade, 'E');
    assert.equal(computeAcademicGrade(32.99).grade, 'F');
    assert.equal(computeAcademicGrade(Number.NaN).grade, 'F');

    assert.equal(formatOrdinalPosition(0), '—');
    assert.equal(formatOrdinalPosition(12), '12th');
    assert.equal(formatOrdinalPosition(13), '13th');
    assert.equal(formatOrdinalPosition(22), '22nd');
    assert.equal(formatOrdinalPosition(23), '23rd');
    assert.equal(formatOrdinalPosition(112), '112th');

    const gradingExam: Exam = {
      id: 'exam_unit_grad',
      schoolId: 'sch_unit',
      title: 'Annual Exam',
      termType: 'Annual',
      academicYear: '2026-2027',
      classIds: ['cls_9'],
      subjects: [
        { id: 'eng', name: 'English', totalMarks: 100, passingMarks: 33 },
        { id: 'math', name: 'Mathematics', totalMarks: 100, passingMarks: 33 },
        { id: 'isl', name: 'Islamiyat', totalMarks: 50, passingMarks: 17 },
      ],
      status: 'published',
    };

    const unenteredRes = computeStudentExamResult(gradingExam, {});
    assert.equal(unenteredRes.hasEnteredAnyMarks, false);
    assert.equal(unenteredRes.overallGrade, '—');
    assert.equal(unenteredRes.gradeLabel, 'Awaiting Marks');
    assert.equal(unenteredRes.resultStatus, 'Pending');

    const partialRes = computeStudentExamResult(gradingExam, { eng: 90, math: 80 }); // 170/250 = 68% >= 33%, Islamiyat still unentered
    assert.equal(partialRes.hasEnteredAnyMarks, true);
    assert.equal(partialRes.resultStatus, 'Pending');

    const clampedRes = computeStudentExamResult(gradingExam, { eng: 150, math: -10, isl: 40 });
    assert.equal(clampedRes.subjectRows[0].obtainedMarks, 100);
    assert.equal(clampedRes.subjectRows[1].obtainedMarks, 0);
    assert.equal(clampedRes.totalObtained, 140);
    assert.equal(clampedRes.resultStatus, 'Fail');

    // Low per-subject passing thresholds still fail if aggregate percentage < 33%
    const lowAggregateExam: Exam = {
      ...gradingExam,
      id: 'exam_low_agg',
      subjects: [
        { id: 'eng', name: 'English', totalMarks: 100, passingMarks: 20 },
        { id: 'math', name: 'Mathematics', totalMarks: 100, passingMarks: 20 },
        { id: 'isl', name: 'Islamiyat', totalMarks: 50, passingMarks: 10 },
      ],
    };
    const lowAggRes = computeStudentExamResult(lowAggregateExam, { eng: 32, math: 32, isl: 15 }); // 79/250 = 31.6%
    assert.equal(lowAggRes.percentage, 31.6);
    assert.equal(lowAggRes.resultStatus, 'Fail');

    // Pass always ranks before Fail even if failing student has higher raw marks
    const stuPassA: Student = { ...baseUnitStudent, id: 'sa', grNumber: '1', fullName: 'Pass A' };
    const stuFailHighB: Student = { ...baseUnitStudent, id: 'sb', grNumber: '2', fullName: 'Fail High B' };
    const stuPassTieC: Student = { ...baseUnitStudent, id: 'sc', grNumber: '3', fullName: 'Pass C' };
    const stuUnenteredD: Student = { ...baseUnitStudent, id: 'sd', grNumber: '4', fullName: 'No Marks D' };

    const rankMarks: StudentExamMarks[] = [
      {
        id: 'rm_a',
        schoolId: 'sch_unit',
        examId: gradingExam.id,
        classId: 'cls_9',
        studentId: 'sa',
        studentName: 'Pass A',
        grNumber: '1',
        grade: 'Class 9',
        subjectMarks: { eng: 60, math: 60, isl: 40 }, // 160 Pass
        totalObtained: 160,
        totalMax: 250,
        percentage: 64,
        overallGrade: 'B',
        resultStatus: 'Pass',
      },
      {
        id: 'rm_b',
        schoolId: 'sch_unit',
        examId: gradingExam.id,
        classId: 'cls_9',
        studentId: 'sb',
        studentName: 'Fail High B',
        grNumber: '2',
        grade: 'Class 9',
        subjectMarks: { eng: 95, math: 95, isl: 10 }, // 200 Fail (isl 10 < 17)
        totalObtained: 200,
        totalMax: 250,
        percentage: 80,
        overallGrade: 'A+',
        resultStatus: 'Fail',
      },
      {
        id: 'rm_c',
        schoolId: 'sch_unit',
        examId: gradingExam.id,
        classId: 'cls_9',
        studentId: 'sc',
        studentName: 'Pass C',
        grNumber: '3',
        grade: 'Class 9',
        subjectMarks: { eng: 60, math: 60, isl: 40 }, // 160 Pass (tie)
        totalObtained: 160,
        totalMax: 250,
        percentage: 64,
        overallGrade: 'B',
        resultStatus: 'Pass',
      },
    ];
    const unitStandings = computeClassPositions(gradingExam, [stuPassA, stuFailHighB, stuPassTieC, stuUnenteredD], rankMarks);
    assert.equal(unitStandings.get('sa')?.position, 1);
    assert.equal(unitStandings.get('sa')?.positionLabel, '1st / 3');
    assert.equal(unitStandings.get('sc')?.position, 1);
    assert.equal(unitStandings.get('sb')?.position, 3);
    assert.equal(unitStandings.get('sb')?.positionLabel, '3rd / 3');
    assert.equal(unitStandings.get('sd')?.position, undefined);
    assert.equal(unitStandings.get('sd')?.positionLabel, '—');

    console.log('✅ PASS: Comprehensive Fee Calculations, Attendance Metrics & Exam Grading Unit Tests');
  }

  // 48. Contact Inquiry Form, Gmail SMTP (/api/contact) & Firestore Backup Tests
  {
    assert.equal(CONTACT_RECEIVER_EMAIL, 'support.pakedu@gmail.com');
    assert.equal(
      CONTACT_SUCCESS_MESSAGE,
      "Thank you! Your inquiry has been sent. We'll get back to you within 24 hours."
    );

    // Header injection defense
    assert.equal(
      sanitizeHeaderLine("GBHS Sukkur\r\nBcc: attacker@evil.com", 200),
      'GBHS Sukkur Bcc: attacker@evil.com'
    );
    assert.equal(
      sanitizeHeaderLine("GBHS\nSukkur", 200).includes('\n'),
      false
    );

    // Payload validation cases
    assert.equal(validateContactInquiryPayload({ schoolName: 'A', email: 'a@b.com', message: 'Hello world' }).ok, false);
    assert.equal(validateContactInquiryPayload({ schoolName: 'GBHS Latifabad', email: 'not-an-email', message: 'Hello world' }).ok, false);
    assert.equal(validateContactInquiryPayload({ schoolName: 'GBHS Latifabad', email: 'principal@gbhs.edu.pk', message: 'X' }).ok, false);
    assert.equal(validateContactInquiryPayload({ schoolName: 'gbhs d', email: 'zulqarnainshah25@gmail.com', message: 'hi' }).ok, true);

    const validRes = validateContactInquiryPayload({
      schoolName: '  GBHS Latifabad, Hyderabad\r\n',
      email: ' Principal@GBHS.edu.pk ',
      message: 'We have 450 students and need SMS + Parent Portal onboarding.',
    });
    assert.equal(validRes.ok, true);
    if (validRes.ok) {
      assert.equal(validRes.data.schoolName, 'GBHS Latifabad, Hyderabad');
      assert.equal(validRes.data.email, 'principal@gbhs.edu.pk');

      const emailPayload = buildOnboardingInquiryEmail(
        {
          schoolName: validRes.data.schoolName,
          email: validRes.data.email,
          message: 'Need <script>alert(1)</script> demo & pricing.',
        },
        'inq_test_1',
        '2026-12-04T18:00:00.000Z'
      );
      assert.equal(emailPayload.to, 'support.pakedu@gmail.com');
      assert.equal(emailPayload.replyTo, 'principal@gbhs.edu.pk');
      assert.equal(emailPayload.subject, 'New Onboarding Inquiry - GBHS Latifabad, Hyderabad');
      assert.equal(emailPayload.html.includes('<script>'), false);
      assert.equal(emailPayload.html.includes('&lt;script&gt;'), true);
      assert.equal(emailPayload.text.includes('GBHS Latifabad, Hyderabad'), true);
      assert.equal(emailPayload.text.includes('principal@gbhs.edu.pk'), true);

      const backupDoc = buildContactInquiryRecord({
        inquiryId: 'inq_test_1',
        data: validRes.data,
        status: 'emailed',
        emailStatus: 'sent',
        timestampIso: '2026-12-04T18:00:00.000Z',
        smtpMessageId: '<msg-123@gmail.com>',
      });
      assert.equal(backupDoc.id, 'inq_test_1');
      assert.equal(backupDoc.recipientEmail, 'support.pakedu@gmail.com');
      assert.equal(backupDoc.status, 'emailed');
      assert.equal(backupDoc.emailStatus, 'sent');
      assert.equal(backupDoc.source, 'web-contact-form');
    }

    // Verify /api/contact handler rejects invalid method, invalid payload, and missing SMTP credentials gracefully
    const { default: contactHandler } = await import('../../api/contact');
    const makeMockRes = () => {
      const headers: Record<string, string> = {};
      const state: { statusCode: number; body: any; ended: boolean } = {
        statusCode: 200,
        body: null,
        ended: false,
      };
      const resObj = {
        setHeader: (k: string, v: string) => {
          headers[k] = v;
        },
        status: (code: number) => {
          state.statusCode = code;
          return resObj;
        },
        json: (data: any) => {
          state.body = data;
          state.ended = true;
          return resObj;
        },
        end: () => {
          state.ended = true;
          return resObj;
        },
      };
      return { resObj, state, headers };
    };

    const getCheck = makeMockRes();
    await contactHandler({ method: 'GET', headers: {} }, getCheck.resObj);
    assert.equal(getCheck.state.statusCode, 405);

    const badBodyCheck = makeMockRes();
    await contactHandler(
      {
        method: 'POST',
        headers: {},
        socket: { remoteAddress: '10.0.0.42' },
        body: { schoolName: 'X', email: 'bad', message: 'no' },
      },
      badBodyCheck.resObj
    );
    assert.equal(badBodyCheck.state.statusCode, 400);
    assert.equal(badBodyCheck.state.body.ok, false);

    // Missing GMAIL credentials must return 500 error without throwing
    const prevGmailUser = process.env.GMAIL_USER;
    const prevGmailPass = process.env.GMAIL_APP_PASSWORD;
    const origConsoleError = console.error;
    console.error = () => {};
    try {
      delete process.env.GMAIL_USER;
      delete process.env.GMAIL_APP_PASSWORD;
      const missingCredsCheck = makeMockRes();
      await contactHandler(
        {
          method: 'POST',
          headers: {},
          socket: { remoteAddress: '10.0.0.43' },
          body: {
            schoolName: 'GBHS Qasimabad',
            email: 'principal@qasimabad.edu.pk',
            message: 'Requesting onboarding demo for 500 students.',
          },
        },
        missingCredsCheck.resObj
      );
      assert.equal(missingCredsCheck.state.statusCode, 500);
      assert.equal(missingCredsCheck.state.body.ok, false);
      assert.equal(typeof missingCredsCheck.state.body.error, 'string');
    } finally {
      console.error = origConsoleError;
      if (prevGmailUser === undefined) delete process.env.GMAIL_USER;
      else process.env.GMAIL_USER = prevGmailUser;
      if (prevGmailPass === undefined) delete process.env.GMAIL_APP_PASSWORD;
      else process.env.GMAIL_APP_PASSWORD = prevGmailPass;
    }

    // End-to-end SMTP TCP socket roundtrip test proving Nodemailer in /api/contact transmits full inquiry email & returns HTTP 200
    {
      const net = await import('node:net');
      let capturedRawMime = '';
      let capturedRcptTo = '';
      const smtpServer = net.createServer((socket) => {
        socket.write('220 localhost ESMTP PakEduMock\r\n');
        let stage: 'cmd' | 'auth_user' | 'auth_pass' | 'data' = 'cmd';
        let buffer = '';
        socket.on('data', (chunk) => {
          buffer += chunk.toString('utf8');
          while (true) {
            if (stage === 'data') {
              const endIdx = buffer.indexOf('\r\n.\r\n');
              if (endIdx === -1) break;
              capturedRawMime += buffer.slice(0, endIdx);
              buffer = buffer.slice(endIdx + 5);
              stage = 'cmd';
              socket.write('250 2.0.0 OK queued\r\n');
              continue;
            }
            const nl = buffer.indexOf('\r\n');
            if (nl === -1) break;
            const line = buffer.slice(0, nl);
            buffer = buffer.slice(nl + 2);
            const upper = line.toUpperCase();

            if (stage === 'auth_user') {
              stage = 'auth_pass';
              socket.write('334 UGFzc3dvcmQ6\r\n');
            } else if (stage === 'auth_pass') {
              stage = 'cmd';
              socket.write('235 2.7.0 Authentication successful\r\n');
            } else if (upper.startsWith('EHLO') || upper.startsWith('HELO')) {
              socket.write('250-localhost\r\n250 AUTH PLAIN LOGIN\r\n');
            } else if (upper.startsWith('AUTH PLAIN ')) {
              socket.write('235 2.7.0 Authentication successful\r\n');
            } else if (upper.startsWith('AUTH LOGIN')) {
              stage = 'auth_user';
              socket.write('334 VXNlcm5hbWU6\r\n');
            } else if (upper.startsWith('MAIL FROM:')) {
              socket.write('250 2.1.0 OK\r\n');
            } else if (upper.startsWith('RCPT TO:')) {
              capturedRcptTo = line;
              socket.write('250 2.1.5 OK\r\n');
            } else if (upper === 'DATA') {
              stage = 'data';
              socket.write('354 Start mail input; end with <CRLF>.<CRLF>\r\n');
            } else if (upper === 'QUIT') {
              socket.write('221 2.0.0 Bye\r\n');
              socket.end();
            } else {
              socket.write('250 OK\r\n');
            }
          }
        });
      });

      await new Promise<void>((resolve) => smtpServer.listen(0, '127.0.0.1', resolve));
      const addr = smtpServer.address() as { port: number };
      const prevHost = process.env.SMTP_HOST;
      const prevPort = process.env.SMTP_PORT;
      const prevSecure = process.env.SMTP_SECURE;
      try {
        process.env.GMAIL_USER = 'support.pakedu@gmail.com';
        process.env.GMAIL_APP_PASSWORD = 'abcd efgh ijkl mnop';
        process.env.SMTP_HOST = '127.0.0.1';
        process.env.SMTP_PORT = String(addr.port);
        process.env.SMTP_SECURE = 'false';

        const smtpOkRes = makeMockRes();
        await contactHandler(
          {
            method: 'POST',
            headers: {},
            socket: { remoteAddress: '10.0.0.44' },
            body: {
              schoolName: 'GBHS Latifabad, Hyderabad',
              email: 'principal@gbhs.edu.pk',
              message: 'Interested in PakEdu Portal onboarding for 600 students.',
            },
          },
          smtpOkRes.resObj
        );

        assert.equal(smtpOkRes.state.statusCode, 200);
        assert.equal(smtpOkRes.state.body.ok, true);
        assert.equal(smtpOkRes.state.body.message, CONTACT_SUCCESS_MESSAGE);
        assert.equal(capturedRcptTo.includes('support.pakedu@gmail.com'), true);
        assert.equal(
          capturedRawMime.includes('Subject: New Onboarding Inquiry - GBHS Latifabad, Hyderabad'),
          true
        );
        assert.equal(capturedRawMime.includes('Reply-To: principal@gbhs.edu.pk'), true);
        assert.equal(capturedRawMime.includes('Interested in PakEdu Portal onboarding'), true);
      } finally {
        await new Promise<void>((resolve) => smtpServer.close(() => resolve()));
        if (prevGmailUser === undefined) delete process.env.GMAIL_USER;
        else process.env.GMAIL_USER = prevGmailUser;
        if (prevGmailPass === undefined) delete process.env.GMAIL_APP_PASSWORD;
        else process.env.GMAIL_APP_PASSWORD = prevGmailPass;
        if (prevHost === undefined) delete process.env.SMTP_HOST;
        else process.env.SMTP_HOST = prevHost;
        if (prevPort === undefined) delete process.env.SMTP_PORT;
        else process.env.SMTP_PORT = prevPort;
        if (prevSecure === undefined) delete process.env.SMTP_SECURE;
        else process.env.SMTP_SECURE = prevSecure;
      }
    }

    // Verify source wiring across UI, API, Firestore rules, Express server, and dependencies
    const root = process.cwd();
    const publicInfoSrc = fs.readFileSync(path.resolve(root, 'src/components/PublicInfoPage.tsx'), 'utf-8');
    const marketingChromeSrc = fs.readFileSync(path.resolve(root, 'src/components/MarketingChrome.tsx'), 'utf-8');
    const apiContactSrc = fs.readFileSync(path.resolve(root, 'api/contact.ts'), 'utf-8');
    const rulesSrc = fs.readFileSync(path.resolve(root, 'firestore.rules'), 'utf-8');
    const serverSrc = fs.readFileSync(path.resolve(root, 'server.ts'), 'utf-8');
    const pkgJson = JSON.parse(fs.readFileSync(path.resolve(root, 'package.json'), 'utf-8'));

    assert.equal(publicInfoSrc.includes('support@pakedu.app'), false);
    assert.equal(marketingChromeSrc.includes('support@pakedu.app'), false);
    assert.equal(marketingChromeSrc.includes('support.pakedu@gmail.com'), true);
    assert.equal(CONTACT_WHATSAPP_NUMBER, '03493730233');
    assert.equal(CONTACT_WHATSAPP_DISPLAY, '0349-3730233');
    assert.equal(CONTACT_WHATSAPP_E164, '923493730233');
    assert.equal(CONTACT_WHATSAPP_BASE_URL, 'https://wa.me/923493730233');
    const defaultWaUrl = buildWhatsAppContactUrl();
    assert.equal(defaultWaUrl.startsWith('https://wa.me/923493730233?text='), true);
    const prefilledWaUrl = buildWhatsAppContactUrl('GBHS Detha Bhaya', 'Need school demo');
    assert.equal(prefilledWaUrl.includes(encodeURIComponent('School: GBHS Detha Bhaya')), true);
    assert.equal(prefilledWaUrl.includes(encodeURIComponent('Message: Need school demo')), true);
    assert.equal(publicInfoSrc.includes('buildWhatsAppContactUrl'), true);
    assert.equal(publicInfoSrc.includes('Chat on WhatsApp'), true);
    assert.equal(publicInfoSrc.includes('Contact on WhatsApp'), true);
    assert.equal(marketingChromeSrc.includes('CONTACT_WHATSAPP_BASE_URL'), true);
    assert.equal(publicInfoSrc.includes("fetch('/api/contact'"), true);
    assert.equal(publicInfoSrc.includes('CONTACT_SUCCESS_MESSAGE'), true);
    assert.equal(publicInfoSrc.includes('contactInquiries'), true);
    assert.equal(apiContactSrc.includes("from 'nodemailer'"), true);
    assert.equal(apiContactSrc.includes('process.env.GMAIL_USER'), true);
    assert.equal(apiContactSrc.includes('process.env.GMAIL_APP_PASSWORD'), true);
    assert.equal(apiContactSrc.includes("collection('contactInquiries')"), true);
    // Ensure api/contact.ts and api/_firebaseAdmin.ts have ZERO static runtime firebase-admin imports (prevent Vercel cold-start FUNCTION_INVOCATION_FAILED)
    const firebaseAdminModuleSrc = fs.readFileSync(path.resolve(root, 'api/_firebaseAdmin.ts'), 'utf-8');
    const staticFirebaseAdminImportRe = /^import\s+(?!type\b).*from\s+['"]firebase-admin\//m;
    assert.equal(staticFirebaseAdminImportRe.test(firebaseAdminModuleSrc), false);
    assert.equal(staticFirebaseAdminImportRe.test(apiContactSrc), false);
    assert.equal(/import\s+.*_firebaseAdmin/.test(apiContactSrc), false);
    assert.equal(rulesSrc.includes('match /contactInquiries/{inquiryId}'), true);
    assert.equal(rulesSrc.includes('isValidContactInquiry(incoming())'), true);
    assert.equal(serverSrc.includes("'/api/contact'"), true);
    assert.equal(Boolean(pkgJson.dependencies?.nodemailer), true);
    assert.equal(Boolean(pkgJson.devDependencies?.['@types/nodemailer']), true);

    // Ensure every relative import across /api and its transitive dependencies uses explicit .js ESM extensions
    const esmVisited = new Set<string>();
    const missingJsExtensions: string[] = [];
    const resolveApiTs = (fromFile: string, spec: string): string | null => {
      const dir = path.dirname(fromFile);
      const candidates = [
        path.resolve(dir, spec.replace(/\.js$/, '.ts')),
        path.resolve(dir, spec.replace(/\.js$/, '.tsx')),
        path.resolve(dir, spec + '.ts'),
        path.resolve(dir, spec, 'index.ts'),
      ];
      return candidates.find((c) => fs.existsSync(c) && fs.statSync(c).isFile()) || null;
    };
    const walkApiDeps = (file: string) => {
      const full = path.resolve(file);
      if (esmVisited.has(full) || !fs.existsSync(full) || !fs.statSync(full).isFile()) return;
      esmVisited.add(full);
      const content = fs.readFileSync(full, 'utf-8');
      for (const m of content.matchAll(/(?:from\s*|import\s*\(?\s*)['"](\.[^'"]+)['"]/g)) {
        const spec = m[1];
        if (!spec.endsWith('.js') && !spec.endsWith('.json') && !spec.endsWith('.css')) {
          missingJsExtensions.push(`${path.relative(root, full)} -> ${spec}`);
        }
        const target = resolveApiTs(full, spec);
        if (target) walkApiDeps(target);
      }
    };
    const apiEntryFiles = fs
      .readdirSync(path.resolve(root, 'api'))
      .filter((f) => (f.endsWith('.ts') || f.endsWith('.js')) && !f.startsWith('_'));
    for (const apiFile of apiEntryFiles) {
      walkApiDeps(path.resolve(root, 'api', apiFile));
    }
    assert.deepEqual(
      missingJsExtensions,
      [],
      `All /api ESM imports must include explicit .js extensions: ${missingJsExtensions.join(', ')}`
    );

    console.log('✅ PASS: Contact Inquiry Form, Gmail SMTP (/api/contact) & Firestore Backup Tests');
  }

  // 49. SELD FRAMES Leave Generator (Exact Blogger Format Replica) Tests
  {
    assert.equal(
      SELD_OFFICIAL_LOGO_URL,
      'https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEhzPcgV4SgADIVC9qDy2i_kveJn_Ur9ZnlZb7j9FLEPc5xCehd0_yKGCYUayAEf43kgNycjJVn95IjY1aCo3BEwt_EBGsSMhNZdvoDfQqBk-cC9k3lf8bUpIOBsgds8MAIcN8bemqvoPVzvjh4Crf0cfUhtl5NaamvFys2rW_l4Amvm2Wnl-bHksIP7Xsg/s1600/126267.jpg'
    );
    assert.equal(SELD_BLOGGER_LEAVE_TITLES.length, 38);
    assert.equal(SELD_BLOGGER_LEAVE_TITLES[0], '1. Casual Leave');
    assert.equal(SELD_BLOGGER_LEAVE_TITLES[37], '38. Other');

    assert.equal(formatBloggerDate(''), '-');
    assert.equal(formatBloggerDate('2026-12-05'), '05-12-2026');

    assert.equal(calculateBloggerService(''), '-');
    assert.equal(calculateBloggerService('2030-01-01', new Date('2026-12-05')), '0Y 0M');
    assert.equal(calculateBloggerService('2024-06-10', new Date('2026-12-05')), '2Y 5M');
    assert.equal(calculateBloggerService('2024-06-01', new Date('2026-12-05')), '2Y 6M');

    assert.equal(calculateBloggerTotalDays('2026-12-05', '2026-12-05'), 1);
    assert.equal(calculateBloggerTotalDays('2026-12-05', '2026-12-07'), 3);
    assert.equal(calculateBloggerTotalDays('2026-12-10', '2026-12-05'), 1);

    const root = process.cwd();
    const seldSrc = fs.readFileSync(path.resolve(root, 'src/components/SeldLeaveGenerator.tsx'), 'utf-8');
    const appSrc = fs.readFileSync(path.resolve(root, 'src/App.tsx'), 'utf-8');

    assert.equal(appSrc.includes("from './components/SeldLeaveGenerator'"), true);
    assert.equal(appSrc.includes('<SeldLeaveGenerator />'), true);
    assert.equal(appSrc.includes('LeaveApplicationTool'), false);
    assert.equal(fs.existsSync(path.resolve(root, 'src/components/LeaveApplicationTool.tsx')), false);

    assert.equal(seldSrc.includes('#seld-leave-tool'), true);
    assert.equal(seldSrc.includes('#proforma-output'), true);
    assert.equal(seldSrc.includes('GOVERNMENT OF SINDH'), true);
    assert.equal(seldSrc.includes('SCHOOL EDUCATION &amp; LITERACY DEPARTMENT'), true);
    assert.equal(seldSrc.includes('Movement Register/Rawangi/Outward No:'), true);
    assert.equal(seldSrc.includes('(For Non-Gazetted teachers and officials)'), true);
    assert.equal(seldSrc.includes('size: A4 portrait;'), true);
    assert.equal(seldSrc.includes('margin: 5mm;'), true);
    assert.equal(seldSrc.includes('[☑]'), true);
    assert.equal(seldSrc.includes('[☐]'), true);
    assert.equal(seldSrc.includes('Generate Application Proforma'), true);
    assert.equal(seldSrc.includes('Print / Save PDF'), true);
    assert.equal(seldSrc.includes('triggerPrintDocument'), true);

    console.log('✅ PASS: SELD FRAMES Leave Generator (Exact Blogger Format Replica) Tests');
  }

  // 50. Mobile APK & Windows EXE Standalone SMS Separation Tests
  {
    const {
      PUBLIC_TOOLS_WEB_URL,
      isCapacitorNativeApp,
      isElectronDesktopApp,
      isStandaloneSmsApp,
      openPublicToolsInBrowser,
    } = await import('./platform');

    assert.equal(PUBLIC_TOOLS_WEB_URL, 'https://pakedu.vercel.app/tools/lesson-planner');

    // Web browser -> Landing Page + AI Tools remain enabled
    const webEnv = {
      capacitorIsNativePlatform: false,
      electronBuildEnv: '',
      hasElectronApi: false,
      userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
    };
    assert.equal(isCapacitorNativeApp(webEnv), false);
    assert.equal(isElectronDesktopApp(webEnv), false);
    assert.equal(isStandaloneSmsApp(webEnv), false);

    // Capacitor Android APK -> standalone SMS mode active
    const apkEnv = { ...webEnv, capacitorIsNativePlatform: true };
    assert.equal(isCapacitorNativeApp(apkEnv), true);
    assert.equal(isStandaloneSmsApp(apkEnv), true);

    // Windows Electron EXE build flag -> standalone SMS mode active
    const exeFlagEnv = { ...webEnv, electronBuildEnv: 'true' };
    assert.equal(isElectronDesktopApp(exeFlagEnv), true);
    assert.equal(isStandaloneSmsApp(exeFlagEnv), true);

    // Electron runtime preload bridge & UA fallback -> standalone SMS mode active
    assert.equal(isElectronDesktopApp({ ...webEnv, hasElectronApi: true }), true);
    assert.equal(
      isElectronDesktopApp({ ...webEnv, userAgent: 'PakEdu/1.0 Electron/45.5.0 Chrome/130' }),
      true
    );

    // Explore Public Tools opens external web URL cleanly
    const prevWin = (globalThis as any).window;
    let openedUrl = '';
    let openedTarget = '';
    try {
      (globalThis as any).window = {
        open: (u: string, target: string) => {
          openedUrl = u;
          openedTarget = target;
          return null;
        },
      };
      openPublicToolsInBrowser();
      assert.equal(openedUrl, 'https://pakedu.vercel.app/tools/lesson-planner');
      assert.equal(openedTarget, '_blank');
    } finally {
      if (prevWin === undefined) delete (globalThis as any).window;
      else (globalThis as any).window = prevWin;
    }

    // Verify source wiring across platform.ts, vite.config.ts, and App.tsx
    const root = process.cwd();
    const platformSrc = fs.readFileSync(path.resolve(root, 'src/utils/platform.ts'), 'utf-8');
    const viteSrc = fs.readFileSync(path.resolve(root, 'vite.config.ts'), 'utf-8');
    const appSrc = fs.readFileSync(path.resolve(root, 'src/App.tsx'), 'utf-8');

    assert.equal(platformSrc.includes('Capacitor.isNativePlatform'), true);
    assert.equal(platformSrc.includes('process.env.ELECTRON_BUILD'), true);
    assert.equal(viteSrc.includes("'process.env.ELECTRON_BUILD'"), true);
    assert.equal(appSrc.includes('isStandaloneSmsApp'), true);
    assert.equal(appSrc.includes('openPublicToolsInBrowser()'), true);
    assert.equal(appSrc.includes('to={isSignedIn ? defaultHomePath : \'/login\'}'), true);
    assert.equal(appSrc.includes('path="/tools/lesson-planner"'), true);
    assert.equal(appSrc.includes('!isStandaloneApp && !isParentUser && !isStudentUser && !isSuperAdminActive && !isAffiliatedUser && !canViewAdminOperations && !location.pathname.startsWith(\'/sms\')'), true);
    assert.equal(appSrc.includes('showPublicTools'), false);

    console.log('✅ PASS: Mobile APK & Windows EXE Standalone SMS Separation Tests');
  }

  // 51. GAS Release Feed, Landing Download Buttons, In-App Update Checks & Consistent Signing Tests
  {
    const {
      APP_UPDATE_FEED_URL,
      compareSemverVersions,
      sanitizeExternalDownloadUrl,
      fetchAppUpdateFeed,
      checkForStandaloneAppUpdate,
    } = await import('./appUpdates');

    assert.equal(
      APP_UPDATE_FEED_URL,
      'https://script.google.com/macros/s/AKfycbwk5vJv4Ch67AzHb3w2aeTUsRRt-ahg7FNvzKhvZ9A48R8Dir8FVSkhCcQkmyZyhmzcgg/exec'
    );

    // Semver comparator
    assert.equal(compareSemverVersions('1.0.6', '1.0.7'), -1);
    assert.equal(compareSemverVersions('1.0.6', '1.0.6'), 0);
    assert.equal(compareSemverVersions('1.0.9', '1.0.10'), -1);
    assert.equal(compareSemverVersions('v1.1.0', '1.0.9'), 1);
    assert.equal(compareSemverVersions('1.0.6', '2.0.0'), -1);

    // URL sanitization
    assert.equal(
      sanitizeExternalDownloadUrl('https://drive.google.com/uc?export=download&id=abc123'),
      'https://drive.google.com/uc?export=download&id=abc123'
    );
    assert.equal(sanitizeExternalDownloadUrl('javascript:alert(1)'), null);
    assert.equal(sanitizeExternalDownloadUrl(''), null);

    // Fetch GAS JSON cleanly and reject unsafe URLs
    const mockFetch = (async () => ({
      ok: true,
      status: 200,
      json: async () => ({
        apk: {
          version: '1.0.7',
          url: 'https://drive.google.com/uc?export=download&id=APK123',
          release_notes: 'Android attendance sync boost',
        },
        exe: {
          version: '1.0.8',
          url: 'https://drive.google.com/uc?export=download&id=EXE456',
          release_notes: 'Windows tray fix',
        },
      }),
    })) as unknown as typeof fetch;

    const parsedFeed = await fetchAppUpdateFeed({
      fetchImpl: mockFetch,
      skipOfflineCheck: true,
    });
    assert.equal(parsedFeed?.apk?.version, '1.0.7');
    assert.equal(parsedFeed?.apk?.url, 'https://drive.google.com/uc?export=download&id=APK123');
    assert.equal(parsedFeed?.exe?.version, '1.0.8');

    // Web platform never triggers in-app update checks
    const webRes = await checkForStandaloneAppUpdate({
      platformOverride: {
        capacitorIsNativePlatform: false,
        electronBuildEnv: '',
        hasElectronApi: false,
        userAgent: 'Mozilla/5.0',
      },
      isOnlineOverride: true,
      fetchImpl: mockFetch,
    });
    assert.equal(webRes.checked, false);
    assert.equal(webRes.hasUpdate, false);

    // Offline standalone builds skip fetch gracefully
    let fetchCalledOffline = false;
    const offlineRes = await checkForStandaloneAppUpdate({
      platformOverride: {
        capacitorIsNativePlatform: true,
        electronBuildEnv: '',
        hasElectronApi: false,
        userAgent: 'Mozilla/5.0',
      },
      isOnlineOverride: false,
      fetchImpl: (async () => {
        fetchCalledOffline = true;
        throw new Error('Should not fetch when offline');
      }) as unknown as typeof fetch,
    });
    assert.equal(offlineRes.checked, false);
    assert.equal(offlineRes.offline, true);
    assert.equal(offlineRes.hasUpdate, false);
    assert.equal(fetchCalledOffline, false);

    // Android APK newer version detected via Capacitor App.getInfo() contract
    const apkUpdateRes = await checkForStandaloneAppUpdate({
      platformOverride: {
        capacitorIsNativePlatform: true,
        electronBuildEnv: '',
        hasElectronApi: false,
        userAgent: 'Android',
      },
      isOnlineOverride: true,
      fetchImpl: mockFetch,
      capacitorGetInfo: async () => ({ version: '1.0.6', build: '6' }),
    });
    assert.equal(apkUpdateRes.checked, true);
    assert.equal(apkUpdateRes.hasUpdate, true);
    assert.equal(apkUpdateRes.platform, 'apk');
    assert.equal(apkUpdateRes.currentVersion, '1.0.6');
    assert.equal(apkUpdateRes.latestVersion, '1.0.7');
    assert.equal(
      apkUpdateRes.downloadUrl,
      'https://drive.google.com/uc?export=download&id=APK123'
    );

    // Android APK already on latest -> no update popup
    const apkCurrentRes = await checkForStandaloneAppUpdate({
      platformOverride: {
        capacitorIsNativePlatform: true,
        electronBuildEnv: '',
        hasElectronApi: false,
        userAgent: 'Android',
      },
      isOnlineOverride: true,
      fetchImpl: mockFetch,
      capacitorGetInfo: async () => ({ version: '1.0.7', build: '7' }),
    });
    assert.equal(apkCurrentRes.checked, true);
    assert.equal(apkCurrentRes.hasUpdate, false);

    // Windows Electron EXE newer version detected via Electron IPC getAppVersion()
    const exeUpdateRes = await checkForStandaloneAppUpdate({
      platformOverride: {
        capacitorIsNativePlatform: false,
        electronBuildEnv: 'true',
        hasElectronApi: true,
        userAgent: 'Electron/45.5.0',
      },
      isOnlineOverride: true,
      fetchImpl: mockFetch,
      electronGetAppVersion: async () => '1.0.6',
    });
    assert.equal(exeUpdateRes.checked, true);
    assert.equal(exeUpdateRes.hasUpdate, true);
    assert.equal(exeUpdateRes.platform, 'exe');
    assert.equal(exeUpdateRes.latestVersion, '1.0.8');
    assert.equal(
      exeUpdateRes.downloadUrl,
      'https://drive.google.com/uc?export=download&id=EXE456'
    );

    // Source wiring & signing config assertions
    const root = process.cwd();
    const pkg = JSON.parse(fs.readFileSync(path.resolve(root, 'package.json'), 'utf-8'));
    const viteSrc = fs.readFileSync(path.resolve(root, 'vite.config.ts'), 'utf-8');
    const landingSrc = fs.readFileSync(path.resolve(root, 'src/components/LandingPage.tsx'), 'utf-8');
    const appSrc = fs.readFileSync(path.resolve(root, 'src/App.tsx'), 'utf-8');
    const appUpdatesSrc = fs.readFileSync(path.resolve(root, 'src/utils/appUpdates.ts'), 'utf-8');
    const mainJsSrc = fs.readFileSync(path.resolve(root, 'electron/main.js'), 'utf-8');
    const preloadSrc = fs.readFileSync(path.resolve(root, 'electron/preload.cjs'), 'utf-8');
    const builderCfg = JSON.parse(fs.readFileSync(path.resolve(root, 'electron-builder.json'), 'utf-8'));
    const buildGradleSrc = fs.readFileSync(path.resolve(root, 'android/app/build.gradle'), 'utf-8');
    const androidWorkflowSrc = fs.readFileSync(
      path.resolve(root, '.github/workflows/android-build.yml'),
      'utf-8'
    );

    assert.equal(pkg.version, '1.0.6');
    assert.equal(Boolean(pkg.dependencies?.['@capacitor/app']), true);
    assert.equal(viteSrc.includes("'process.env.APP_VERSION'"), true);
    assert.equal(appUpdatesSrc.includes("from '@capacitor/app'"), true);
    assert.equal(landingSrc.includes('id="download"'), true);
    assert.equal(landingSrc.includes('Download APK (Android)'), true);
    assert.equal(landingSrc.includes('Download for Windows (EXE)'), true);
    assert.equal(landingSrc.includes('fetchAppUpdateFeed'), true);
    assert.equal(landingSrc.includes('downloadLoading'), true);
    assert.equal(appSrc.includes('checkForStandaloneAppUpdate'), true);
    assert.equal(appSrc.includes('New update available! Please update to continue.'), true);
    assert.equal(appSrc.includes('promptAppUpdate'), true);
    assert.equal(mainJsSrc.includes("ipcMain.handle('get-app-version'"), true);
    assert.equal(mainJsSrc.includes("ipcMain.handle('prompt-app-update'"), true);
    assert.equal(mainJsSrc.includes('dialog.showMessageBox'), true);
    assert.equal(preloadSrc.includes('promptAppUpdate'), true);
    assert.equal(preloadSrc.includes('getAppVersion'), true);
    assert.equal(builderCfg.nsis?.guid, 'a7f3c8e2-91d4-4b6e-8a2c-7e5d1c3f4a90');
    assert.equal(builderCfg.nsis?.deleteAppDataOnUninstall, false);
    assert.equal(buildGradleSrc.includes('signingConfigs'), true);
    assert.equal(buildGradleSrc.includes('ANDROID_KEYSTORE_PATH'), true);
    assert.equal(buildGradleSrc.includes('versionName "1.0.6"'), true);
    assert.equal(androidWorkflowSrc.includes('ANDROID_KEYSTORE_BASE64'), true);
    assert.equal(androidWorkflowSrc.includes('ANDROID_KEYSTORE_PASSWORD'), true);
    assert.equal(androidWorkflowSrc.includes('ANDROID_KEY_ALIAS'), true);
    assert.equal(androidWorkflowSrc.includes('ANDROID_KEY_PASSWORD'), true);
    assert.equal(androidWorkflowSrc.includes('assembleRelease'), true);

    console.log('✅ PASS: GAS Release Feed, Landing Download Buttons, In-App Update Checks & Consistent Signing Tests');
  }

  // 52. AI Homework Generator (SMS Command Center, Duration Prompts, API, RBAC & Read-Only Views) Tests
  {
    const {
      HOMEWORK_DURATIONS,
      HOMEWORK_DIFFICULTIES,
      getHomeworkRequirementsForDuration,
      computeDueDateForHomeworkDuration,
      validateHomeworkAiRequest,
      buildHomeworkGenerationPrompt,
      buildFallbackHomeworkContent,
    } = await import('./homeworkAiHelpers');

    assert.deepEqual([...HOMEWORK_DURATIONS], [
      '1 Day',
      '2 Days',
      '1 Week',
      '1 Month',
      'Summer Vacation',
      'Winter Vacation',
    ]);
    assert.deepEqual([...HOMEWORK_DIFFICULTIES], ['Easy', 'Medium', 'Hard']);

    // Duration-specific AI prompt rules
    const oneDayPrompt = buildHomeworkGenerationPrompt({
      className: 'Class 8 (A)',
      subject: 'Mathematics',
      duration: '1 Day',
      topics: 'Linear Equations',
      difficulty: 'Medium',
    });
    assert.equal(oneDayPrompt.includes('5-10 short'), true);

    const oneWeekPrompt = buildHomeworkGenerationPrompt({
      className: 'Class 8 (A)',
      subject: 'Science',
      duration: '1 Week',
      topics: 'Cells',
      difficulty: 'Easy',
    });
    assert.equal(oneWeekPrompt.includes('10 and 15'), true);
    assert.equal(oneWeekPrompt.includes('1 structured hands-on weekly project'), true);

    const oneMonthPrompt = buildHomeworkGenerationPrompt({
      className: 'Class 9',
      subject: 'Physics',
      duration: '1 Month',
      topics: 'Kinematics',
      difficulty: 'Hard',
    });
    assert.equal(oneMonthPrompt.includes('20'), true);
    assert.equal(oneMonthPrompt.includes('2 substantial monthly projects'), true);

    const summerPrompt = buildHomeworkGenerationPrompt({
      className: 'All Classes',
      subject: 'All Subjects',
      duration: 'Summer Vacation',
      topics: '',
      difficulty: 'Medium',
    });
    assert.equal(summerPrompt.includes('30 progressive revision questions'), true);
    assert.equal(summerPrompt.includes('3 creative hands-on holiday projects'), true);
    assert.equal(summerPrompt.includes('reading list'), true);

    // Fallback generator matches exact duration rules
    const fb1d = buildFallbackHomeworkContent({
      className: 'Class 5',
      subject: 'English',
      duration: '1 Day',
      topics: 'Tenses',
      difficulty: 'Easy',
    });
    assert.equal(fb1d.questions.length >= 5 && fb1d.questions.length <= 10, true);
    assert.equal(fb1d.projects.length, 0);
    assert.equal(fb1d.readingList.length, 0);

    const fb1w = buildFallbackHomeworkContent({
      className: 'Class 6',
      subject: 'Science',
      duration: '1 Week',
      topics: 'Matter',
      difficulty: 'Medium',
    });
    assert.equal(fb1w.questions.length >= 10 && fb1w.questions.length <= 15, true);
    assert.equal(fb1w.projects.length, 1);

    const fb1m = buildFallbackHomeworkContent({
      className: 'Class 7',
      subject: 'Math',
      duration: '1 Month',
      topics: 'Algebra',
      difficulty: 'Hard',
    });
    assert.equal(fb1m.questions.length >= 20, true);
    assert.equal(fb1m.projects.length, 2);

    const fbWinter = buildFallbackHomeworkContent({
      className: 'Class 8',
      subject: 'All Subjects',
      duration: 'Winter Vacation',
      topics: '',
      difficulty: 'Medium',
    });
    assert.equal(fbWinter.questions.length >= 30, true);
    assert.equal(fbWinter.projects.length, 3);
    assert.equal(fbWinter.readingList.length >= 3, true);

    assert.equal(
      computeDueDateForHomeworkDuration('1 Week', new Date('2026-12-01T00:00:00Z')),
      '2026-12-08'
    );
    assert.equal(getHomeworkRequirementsForDuration('Summer Vacation').includeReadingList, true);

    const validReq = validateHomeworkAiRequest({
      className: 'All Classes',
      subject: 'All Subjects',
      duration: '1 Month',
      difficulty: 'Hard',
      topics: 'Unit 1 to 4',
    });
    assert.equal(validReq.valid, true);
    assert.equal(validReq.sanitized?.duration, '1 Month');
    assert.equal(validReq.sanitized?.difficulty, 'Hard');

    // Source wiring & RBAC checks across components, backend AI endpoint, and Firestore rules
    const root = process.cwd();
    const dashboardSrc = fs.readFileSync(
      path.resolve(root, 'src/features/sms/components/SmsDashboard.tsx'),
      'utf-8'
    );
    const aiHwSrc = fs.readFileSync(
      path.resolve(root, 'src/features/sms/components/AiHomeworkGenerator.tsx'),
      'utf-8'
    );
    const hwManagerSrc = fs.readFileSync(
      path.resolve(root, 'src/features/sms/components/HomeworkManager.tsx'),
      'utf-8'
    );
    const studentSecSrc = fs.readFileSync(
      path.resolve(root, 'src/features/sms/components/StudentAcademicSections.tsx'),
      'utf-8'
    );
    const apiAiSrc = fs.readFileSync(path.resolve(root, 'api/ai.ts'), 'utf-8');
    const geminiCoreSrc = fs.readFileSync(path.resolve(root, 'src/utils/geminiCore.ts'), 'utf-8');
    const rulesSrc = fs.readFileSync(path.resolve(root, 'firestore.rules'), 'utf-8');

    assert.equal(dashboardSrc.includes('AiHomeworkGenerator'), true);
    assert.equal(dashboardSrc.includes('SmsLessonPlansSection'), false);
    assert.equal(dashboardSrc.includes("selectDashboardTab('homework')"), true);
    assert.equal(
      fs.existsSync(path.resolve(root, 'src/components/LessonPlanTool.tsx')),
      true,
      'Standalone Teacher AI Studio LessonPlanTool must remain intact'
    );
    assert.equal(aiHwSrc.includes('Generate Homework with AI'), true);
    assert.equal(aiHwSrc.includes('/api/ai?type=homework'), true);
    assert.equal(aiHwSrc.includes('All Classes'), true);
    assert.equal(aiHwSrc.includes('All Subjects'), true);
    assert.equal(aiHwSrc.includes('isAdmin ? classes : filteredClassesForUser'), true);
    assert.equal(aiHwSrc.includes('saveHomework('), true);
    assert.equal(hwManagerSrc.includes('AiHomeworkGenerator'), true);
    assert.equal(studentSecSrc.includes('hw.content || hw.description'), true);
    assert.equal(apiAiSrc.includes("typeParam === 'homework'"), true);
    assert.equal(geminiCoreSrc.includes('generateHomeworkWithGemini'), true);
    assert.equal(rulesSrc.includes('match /homework/{homeworkId}'), true);
    assert.equal(rulesSrc.includes('request.resource.data.classId in userDoc().assignedClassIds'), true);

    console.log('✅ PASS: AI Homework Generator (SMS Command Center, Duration Prompts, API, RBAC & Read-Only Views) Tests');
  }

  // 53. Homework RTL/LTR Language Detection (Sindhi/Urdu vs English) & PDF/Print Tests
  {
    const {
      RTL_SCRIPT_REGEX,
      isRtlText,
      detectHomeworkTextDirection,
      getHomeworkDirectionProps,
    } = await import('./homeworkAiHelpers');

    // Urdu & Sindhi samples must be detected as RTL
    const urduSample = '۱۔ درج ذیل سوالات کے جوابات اپنی کاپی میں خوشخط لکھیں۔';
    const sindhiSample = 'سنڌي سبق پڙهو ۽ هيٺ ڏنل سوالن جا جواب لکو۔';
    const englishSample = '1. Solve all fractions and decimal exercises from Chapter 4 neatly.';

    assert.equal(RTL_SCRIPT_REGEX.test(urduSample), true);
    assert.equal(RTL_SCRIPT_REGEX.test(sindhiSample), true);
    assert.equal(RTL_SCRIPT_REGEX.test(englishSample), false);

    assert.equal(isRtlText(urduSample), true);
    assert.equal(isRtlText(sindhiSample), true);
    assert.equal(isRtlText(englishSample), false);
    assert.equal(isRtlText(''), false);
    assert.equal(isRtlText(null), false);

    assert.equal(detectHomeworkTextDirection(urduSample), 'rtl');
    assert.equal(detectHomeworkTextDirection(sindhiSample), 'rtl');
    assert.equal(detectHomeworkTextDirection(englishSample), 'ltr');

    assert.deepEqual(getHomeworkDirectionProps(sindhiSample), {
      dir: 'rtl',
      directionClass: 'rtl-text',
      isRtl: true,
    });
    assert.deepEqual(getHomeworkDirectionProps(englishSample), {
      dir: 'ltr',
      directionClass: 'ltr-text',
      isRtl: false,
    });

    const root = process.cwd();
    const indexCss = fs.readFileSync(path.resolve(root, 'src/index.css'), 'utf-8');
    const aiHwSrc = fs.readFileSync(
      path.resolve(root, 'src/features/sms/components/AiHomeworkGenerator.tsx'),
      'utf-8'
    );
    const hwManagerSrc = fs.readFileSync(
      path.resolve(root, 'src/features/sms/components/HomeworkManager.tsx'),
      'utf-8'
    );
    const studentSecSrc = fs.readFileSync(
      path.resolve(root, 'src/features/sms/components/StudentAcademicSections.tsx'),
      'utf-8'
    );
    const parentDashSrc = fs.readFileSync(
      path.resolve(root, 'src/features/sms/components/ParentDashboard.tsx'),
      'utf-8'
    );
    const hwPrintModalSrc = fs.readFileSync(
      path.resolve(root, 'src/features/sms/components/HomeworkPrintModal.tsx'),
      'utf-8'
    );

    assert.equal(indexCss.includes('.rtl-text'), true);
    assert.equal(indexCss.includes('direction: rtl !important;'), true);
    assert.equal(indexCss.includes('text-align: right !important;'), true);
    assert.equal(indexCss.includes('.ltr-text'), true);
    assert.equal(indexCss.includes('direction: ltr !important;'), true);
    assert.equal(indexCss.includes('text-align: left !important;'), true);
    assert.equal(indexCss.includes('.homework-printable-content'), true);
    assert.equal(indexCss.includes('.homework-print-modal-overlay'), true);

    assert.equal(aiHwSrc.includes('getHomeworkDirectionProps'), true);
    assert.equal(aiHwSrc.includes('HomeworkPrintModal'), true);
    assert.equal(hwManagerSrc.includes('getHomeworkDirectionProps'), true);
    assert.equal(hwManagerSrc.includes('HomeworkPrintModal'), true);
    assert.equal(studentSecSrc.includes('getHomeworkDirectionProps'), true);
    assert.equal(studentSecSrc.includes('HomeworkPrintModal'), true);
    assert.equal(parentDashSrc.includes('getHomeworkDirectionProps'), true);
    assert.equal(hwPrintModalSrc.includes('printable-a4-sheet'), true);
    assert.equal(hwPrintModalSrc.includes('exportA4ElementAsPdf'), true);
    assert.equal(hwPrintModalSrc.includes('triggerPrintDocument'), true);

    console.log('✅ PASS: Homework RTL/LTR Language Detection (Sindhi/Urdu vs English) & PDF/Print Tests');
  }

  // 54. School Admin Sidebar Separation, Landing Page AI & Teacher Tools Tiles & Public Tool Routes
  {
    const {
      PUBLIC_TEACHER_TOOLS,
      isPublicToolPath,
    } = await import('../data/publicTools');
    const { evaluateRouteAccess } = await import('../components/ProtectedRoute');

    assert.equal(PUBLIC_TEACHER_TOOLS.length, 6);
    assert.deepEqual(
      PUBLIC_TEACHER_TOOLS.map((t) => t.route),
      [
        '/teacher/lesson-planner',
        '/tools/salary-calculator',
        '/tools/leave-generator',
        '/tools/atlier-cv',
        '/tools/service-book',
        '/teacher/question-paper',
      ]
    );
    assert.deepEqual(
      PUBLIC_TEACHER_TOOLS.map((t) => t.title),
      [
        'AI Lesson Planner',
        'Sindh Salary Calculator',
        'SELD FRAMES Leave Generator',
        'AtlierCV Studio',
        'Service Book & Pension Calculator',
        'AI Question Paper Maker',
      ]
    );

    assert.equal(isPublicToolPath('/teacher/lesson-planner'), true);
    assert.equal(isPublicToolPath('/tools/lesson-planner'), true);
    assert.equal(isPublicToolPath('/tools/salary-calculator'), true);
    assert.equal(isPublicToolPath('/tools/leave-generator'), true);
    assert.equal(isPublicToolPath('/tools/atlier-cv'), true);
    assert.equal(isPublicToolPath('/tools/service-book'), true);
    assert.equal(isPublicToolPath('/teacher/question-paper'), true);
    assert.equal(isPublicToolPath('/sms'), false);
    assert.equal(isPublicToolPath('/super-admin'), false);

    // School Admin & Principal smart route to /sms, General User blocked from SMS
    const principalSmart = determineSmartRoute(
      { email: 'principal.gov@seld.pk', uid: 'pr_1' },
      {
        uid: 'pr_1',
        email: 'principal.gov@seld.pk',
        fullName: 'Principal Sahab',
        role: 'principal',
        status: 'active',
        schoolId: 'sch_9',
        assignedClassIds: [],
      },
      []
    );
    assert.equal(principalSmart.targetPath, '/sms');
    assert.equal(principalSmart.role, 'admin');

    const generalToSmsDecision = evaluateRouteAccess(
      {
        isAuthenticated: true,
        effectiveRole: 'general',
        isAffiliated: false,
      },
      {
        allowedRoles: ['admin', 'principal', 'teacher'],
        requireAffiliated: true,
      }
    );
    assert.equal(generalToSmsDecision.allowed, false);

    const root = process.cwd();
    const appSrc = fs.readFileSync(path.resolve(root, 'src/App.tsx'), 'utf-8');
    const landingSrc = fs.readFileSync(path.resolve(root, 'src/components/LandingPage.tsx'), 'utf-8');
    const shellSrc = fs.readFileSync(path.resolve(root, 'src/components/PublicToolPageShell.tsx'), 'utf-8');

    assert.equal(appSrc.includes('showPublicTools'), false);
    assert.equal(appSrc.includes("window.open('/#ai-tools', '_blank', 'noopener,noreferrer')"), true);
    assert.equal(appSrc.includes('isPublicToolPath(location.pathname)'), true);
    assert.equal(appSrc.includes('PublicToolPageShell'), true);
    assert.equal(appSrc.includes('if (isAffiliatedUser || canViewAdminOperations) return \'/sms\';'), true);

    assert.equal(landingSrc.includes('id="ai-tools"'), true);
    assert.equal(landingSrc.includes('PUBLIC_TEACHER_TOOLS.map'), true);
    assert.equal(shellSrc.includes('to="/#ai-tools"'), true);
    assert.equal(shellSrc.includes('Return to School SMS'), true);

    console.log('✅ PASS: School Admin Sidebar Separation, Landing Page AI & Teacher Tools Tiles & Public Tool Routes Tests');
  }

  console.log('\n🎉 ALL UNIT & SECURITY TESTS PASSED SUCCESSFULLY!');
}

runAllUnitTests()
  .then(() => {
    process.exit(0);
  })
  .catch((err) => {
    console.error('❌ Test suite failed:', err);
    process.exit(1);
  });
