#!/usr/bin/env node
/**
 * Manual Super Admin Claim & Firestore Profile Provisioning Script
 *
 * Bypasses Vercel serverless endpoints and sets:
 *   1. Firebase Auth custom claims: { superAdmin: true, role: 'super-admin' }
 *   2. Firestore users/{uid} document with role='super-admin', isSuperAdmin=true, status='active'
 *
 * Usage:
 *   npm run set-super-admin -- owner@pakedu.com
 *   node scripts/set-super-admin-claim.mjs --email owner@pakedu.com --key ./serviceAccountKey.json
 *   node scripts/set-super-admin-claim.mjs --uid <FIREBASE_UID> --key ./serviceAccountKey.json
 */

import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';

function cleanVal(raw) {
  if (!raw || typeof raw !== 'string') return '';
  let val = raw.trim();
  if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
    val = val.slice(1, -1).trim();
  }
  return val;
}

function normalizePrivateKey(raw) {
  if (!raw || typeof raw !== 'string') return '';
  let key = cleanVal(raw)
    .replace(/\\r\\n/g, '\n')
    .replace(/\\n/g, '\n')
    .replace(/\r\n?/g, '\n');

  const match = key.match(/-----BEGIN\s+([A-Z0-9\s]+?)-----([\s\S]*?)-----END\s+\1\s*-----/);
  if (match) {
    const label = match[1].replace(/\s+/g, ' ').trim();
    const compactBody = match[2].replace(/\s+/g, '');
    const wrappedBody = (compactBody.match(/.{1,64}/g) || []).join('\n');
    return `-----BEGIN ${label}-----\n${wrappedBody}\n-----END ${label}-----\n`;
  }
  return key.replace(/ /g, '\n').trim();
}

function parseArgs(argv) {
  const opts = { email: '', uid: '', keyPath: '', databaseId: '' };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--email' && argv[i + 1]) {
      opts.email = argv[++i].trim();
    } else if (arg.startsWith('--email=')) {
      opts.email = arg.slice('--email='.length).trim();
    } else if (arg === '--uid' && argv[i + 1]) {
      opts.uid = argv[++i].trim();
    } else if (arg.startsWith('--uid=')) {
      opts.uid = arg.slice('--uid='.length).trim();
    } else if (arg === '--key' && argv[i + 1]) {
      opts.keyPath = argv[++i].trim();
    } else if (arg.startsWith('--key=')) {
      opts.keyPath = arg.slice('--key='.length).trim();
    } else if (arg === '--db' && argv[i + 1]) {
      opts.databaseId = argv[++i].trim();
    } else if (arg.startsWith('--db=')) {
      opts.databaseId = arg.slice('--db='.length).trim();
    } else if (!arg.startsWith('-')) {
      if (arg.includes('@')) opts.email = arg.trim();
      else if (!opts.uid) opts.uid = arg.trim();
    }
  }
  if (!opts.email && !opts.uid) {
    opts.email = 'owner@pakedu.com';
  }
  return opts;
}

function loadServiceAccount(keyPathArg) {
  const candidatePath = keyPathArg || cleanVal(process.env.GOOGLE_APPLICATION_CREDENTIALS);
  if (candidatePath) {
    const absPath = path.resolve(process.cwd(), candidatePath);
    if (!fs.existsSync(absPath)) {
      throw new Error(`Service account JSON file not found: ${absPath}`);
    }
    const parsed = JSON.parse(fs.readFileSync(absPath, 'utf8'));
    if (parsed.private_key) parsed.private_key = normalizePrivateKey(parsed.private_key);
    return parsed;
  }

  const rawJson = cleanVal(process.env.FIREBASE_SERVICE_ACCOUNT_KEY);
  if (rawJson) {
    const parsed = JSON.parse(rawJson);
    if (parsed.private_key) parsed.private_key = normalizePrivateKey(parsed.private_key);
    if (parsed.privateKey) parsed.privateKey = normalizePrivateKey(parsed.privateKey);
    return parsed;
  }

  const clientEmail = cleanVal(process.env.FIREBASE_CLIENT_EMAIL);
  const privateKey = normalizePrivateKey(process.env.FIREBASE_PRIVATE_KEY);
  const projectId =
    cleanVal(process.env.FIREBASE_PROJECT_ID) ||
    cleanVal(process.env.VITE_FIREBASE_PROJECT_ID) ||
    'pakedu-portal';

  if (clientEmail && privateKey && projectId) {
    return { projectId, clientEmail, privateKey };
  }

  throw new Error(
    [
      'No Firebase Admin credentials found.',
      'Provide one of:',
      '  1. --key ./path/to/serviceAccountKey.json',
      '  2. FIREBASE_SERVICE_ACCOUNT_KEY (JSON string in .env)',
      '  3. FIREBASE_CLIENT_EMAIL + FIREBASE_PRIVATE_KEY + FIREBASE_PROJECT_ID in .env',
    ].join('\n')
  );
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const credential = loadServiceAccount(opts.keyPath);
  const projectId =
    credential.project_id ||
    credential.projectId ||
    cleanVal(process.env.FIREBASE_PROJECT_ID) ||
    cleanVal(process.env.VITE_FIREBASE_PROJECT_ID) ||
    'pakedu-portal';
  const databaseId =
    opts.databaseId ||
    cleanVal(process.env.FIREBASE_FIRESTORE_DATABASE_ID) ||
    cleanVal(process.env.VITE_FIREBASE_FIRESTORE_DATABASE_ID) ||
    '(default)';

  console.log(`Connecting to Firebase project "${projectId}" (database: ${databaseId})...`);

  const app =
    getApps().length > 0
      ? getApps()[0]
      : initializeApp({ credential: cert(credential), projectId });

  const adminAuth = getAuth(app);
  const adminDb =
    databaseId && databaseId !== '(default)' ? getFirestore(app, databaseId) : getFirestore(app);

  const userRecord = opts.uid
    ? await adminAuth.getUser(opts.uid)
    : await adminAuth.getUserByEmail(opts.email);

  const existingClaims = userRecord.customClaims || {};
  await adminAuth.setCustomUserClaims(userRecord.uid, {
    ...existingClaims,
    superAdmin: true,
    role: 'super-admin',
  });

  const nowIso = new Date().toISOString();
  const userRef = adminDb.doc(`users/${userRecord.uid}`);
  const existingDoc = await userRef.get();

  await userRef.set(
    {
      uid: userRecord.uid,
      email: (userRecord.email || opts.email || '').toLowerCase(),
      fullName:
        userRecord.displayName ||
        (existingDoc.exists ? existingDoc.data()?.fullName : undefined) ||
        'Portal Super Administrator',
      role: 'super-admin',
      isSuperAdmin: true,
      isAdmissionIncharge: false,
      status: 'active',
      assignedClassIds: [],
      createdAt: existingDoc.exists ? existingDoc.data()?.createdAt || nowIso : nowIso,
      updatedAt: nowIso,
    },
    { merge: true }
  );

  const verified = await adminAuth.getUser(userRecord.uid);
  console.log('✅ Super Admin privileges successfully provisioned:');
  console.log(`   UID:           ${verified.uid}`);
  console.log(`   Email:         ${verified.email}`);
  console.log(`   Custom Claims: ${JSON.stringify(verified.customClaims)}`);
  console.log(`   Firestore Doc: users/${verified.uid} (role="super-admin", isSuperAdmin=true, status="active")`);
  console.log('\nNext step: Sign out and sign back in on the portal so your browser fetches the refreshed ID token.');
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('❌ Failed to set Super Admin custom claim:', err?.message || err);
    process.exit(1);
  });
