import {
  authenticateRequest,
  setCorsAndSecurityHeaders,
  validatePayloadSize,
  enforceRateLimits,
} from './_security.js';
import { getAdminFirestoreAsync, getAdminSdkDiagnostics } from './_firebaseAdmin.js';
import type { ExportDataType } from '../src/features/sms/types/index.js';

function serializeDocSnapshot(d: any): Record<string, any> {
  const data = d.data() || {};
  const result: Record<string, any> = { id: data.id || d.id, ...data };
  if (result.updatedAt && typeof result.updatedAt.toDate === 'function') {
    result.updatedAt = result.updatedAt.toDate().toISOString();
  }
  if (result.createdAt && typeof result.createdAt.toDate === 'function') {
    result.createdAt = result.createdAt.toDate().toISOString();
  }
  return result;
}

export default async function handler(req: any, res: any) {
  try {
    if (setCorsAndSecurityHeaders(req, res)) {
      return;
    }

    if (req.method !== 'POST') {
      return res.status(405).json({ error: 'Method not allowed. Use POST.' });
    }

    if (!validatePayloadSize(req, res)) {
      return;
    }

    const user = await authenticateRequest(req, res);
    if (!user) {
      return;
    }

    const withinLimit = await enforceRateLimits(req, res, user.uid);
    if (!withinLimit) {
      return;
    }

    const adminDb = await getAdminFirestoreAsync();
    if (!adminDb) {
      return res.status(503).json({
        error: 'Firebase Admin SDK is not configured on this server for support exports.',
        diagnostics: getAdminSdkDiagnostics(),
      });
    }

    const body = req.body || {};
    const schoolId = typeof body.schoolId === 'string' ? body.schoolId.trim() : '';
    const exportType = (typeof body.exportType === 'string'
      ? body.exportType.trim()
      : 'complete_backup') as ExportDataType;

    if (!schoolId) {
      return res.status(400).json({ error: 'Missing required field: schoolId.' });
    }

    const userSnap = await adminDb.doc(`users/${user.uid}`).get();
    const userDoc = userSnap.exists ? userSnap.data() || {} : {};
    const tokenClaims = user.payload || {};

    const isSuperAdmin =
      tokenClaims.superAdmin === true ||
      tokenClaims.role === 'super-admin' ||
      userDoc.isSuperAdmin === true ||
      (userDoc.role === 'super-admin' && (userDoc.status || 'active') === 'active');

    const isSchoolAdmin =
      !isSuperAdmin &&
      userDoc.status === 'active' &&
      (userDoc.role === 'admin' || userDoc.role === 'principal') &&
      userDoc.schoolId === schoolId;

    if (!isSuperAdmin && !isSchoolAdmin) {
      return res.status(403).json({
        error: 'Forbidden: Only verified School Administrators or Portal Super Admin can export school datasets.',
      });
    }

    const schoolSnap = await adminDb.doc(`schools/${schoolId}`).get();
    if (!schoolSnap.exists) {
      return res.status(404).json({ error: `School "${schoolId}" not found in Firestore.` });
    }

    const school = serializeDocSnapshot(schoolSnap);

    // Fetch required subcollections based on exportType
    const needClasses = true;
    const needStudents =
      exportType === 'students' ||
      exportType === 'attendance' ||
      exportType === 'complete_backup';
    const needTeachers = exportType === 'teachers' || exportType === 'complete_backup';
    const needFees = exportType === 'fees' || exportType === 'complete_backup';
    const needAttendance = exportType === 'attendance' || exportType === 'complete_backup';
    const needExams = exportType === 'exams' || exportType === 'complete_backup';

    const [
      classesSnap,
      studentsSnap,
      teachersSnap,
      feePaymentsSnap,
      feeStructuresSnap,
      feeConcessionsSnap,
      attendanceSnap,
      examsSnap,
      marksSnap,
    ] = await Promise.all([
      needClasses ? adminDb.collection(`schools/${schoolId}/classes`).get() : Promise.resolve(null),
      needStudents ? adminDb.collection(`schools/${schoolId}/students`).get() : Promise.resolve(null),
      needTeachers ? adminDb.collection(`schools/${schoolId}/teachers`).get() : Promise.resolve(null),
      needFees ? adminDb.collection(`schools/${schoolId}/feePayments`).get() : Promise.resolve(null),
      exportType === 'complete_backup'
        ? adminDb.collection(`schools/${schoolId}/feeStructures`).get()
        : Promise.resolve(null),
      exportType === 'complete_backup'
        ? adminDb.collection(`schools/${schoolId}/feeConcessions`).get()
        : Promise.resolve(null),
      needAttendance ? adminDb.collection(`schools/${schoolId}/attendance`).get() : Promise.resolve(null),
      needExams ? adminDb.collection(`schools/${schoolId}/exams`).get() : Promise.resolve(null),
      needExams ? adminDb.collection(`schools/${schoolId}/marks`).get() : Promise.resolve(null),
    ]);

    const attendanceRegisters: Record<string, any> = {};
    if (attendanceSnap) {
      attendanceSnap.forEach((d: any) => {
        if (d.exists) {
          const rec = serializeDocSnapshot(d);
          attendanceRegisters[rec.id] = rec;
        }
      });
    }

    return res.status(200).json({
      ok: true,
      dataset: {
        school,
        classes: classesSnap ? classesSnap.docs.map(serializeDocSnapshot) : [],
        students: studentsSnap ? studentsSnap.docs.map(serializeDocSnapshot) : [],
        teachers: teachersSnap ? teachersSnap.docs.map(serializeDocSnapshot) : [],
        feeStructures: feeStructuresSnap ? feeStructuresSnap.docs.map(serializeDocSnapshot) : [],
        feePayments: feePaymentsSnap ? feePaymentsSnap.docs.map(serializeDocSnapshot) : [],
        feeConcessions: feeConcessionsSnap ? feeConcessionsSnap.docs.map(serializeDocSnapshot) : [],
        attendanceRegisters,
        exams: examsSnap ? examsSnap.docs.map(serializeDocSnapshot) : [],
        examMarks: marksSnap ? marksSnap.docs.map(serializeDocSnapshot) : [],
      },
    });
  } catch (err: any) {
    console.error('[ExportSchoolData] Error exporting school data:', err);
    return res.status(500).json({
      error: err?.message || 'Failed to generate school export dataset.',
    });
  }
}
