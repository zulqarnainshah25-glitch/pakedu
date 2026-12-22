# provisionPortalUserProfile() Function Analysis

## 1. Function Signature

```typescript
const provisionPortalUserProfile = async (params: {
  intent: 'parent' | 'student';
  uid: string;
  userEmail: string;
  fallbackDisplayName: string;
  strictStudentClaim?: boolean;
}) => {
```

**Key parameters:**
- `intent`: `'parent'` or `'student'` — determines the role and status to save
- `uid`: Firebase Auth uid
- `userEmail`: The synthetic email (e.g., `par.pak419080890p1001@parent.pakedu.app`)
- `fallbackDisplayName`: Fallback name if full name not available
- `strictStudentClaim`: Only for students — if true, requires verified student link; if false, allows pending status

---

## 2. Internal Logic — How role/status are set

The function has two main branches:

### A. Student Branch (`intent === 'student'`)

```typescript
if (isStudent) {
  try {
    // 1. Verify student link (requires GR + invite code matching)
    const claimed = await verifyAndClaimStudentLink({...});
    
    // 2. Save with VERIFIED status
    await saveUserProfileToFirestore({
      role: 'student',           // ← Always 'student'
      status: 'active',          // ← 'active' when link verified
      // ... student-specific fields
    });
  } catch (err) {
    if (strictStudentClaim) {
      // If strict mode: throw error — account not created
      throw err;
    } else {
      // If lenient mode: save with PENDING status
      await saveUserProfileToFirestore({
        role: 'student',           // ← Still 'student'
        status: 'pending',         // ← 'pending' when unverified
        // ... partial fields
      });
    }
  }
  return;
}
```

**Role is ALWAYS `'student'` — never defaults to `'teacher'`**

### B. Parent Branch (`intent === 'parent'`)

```typescript
try {
  // 1. Verify parent link (requires GR + invite code OR email/phone matching)
  const claimed = await verifyAndClaimParentLink({...});
  
  // 2. Save with VERIFIED status
  await saveUserProfileToFirestore({
    role: 'parent',            // ← Always 'parent'
    status: 'active',          // ← 'active' when link verified
    // ... parent-specific fields (childStudentId, parentLinkId, etc.)
  });
} catch {
  // If verification fails: save with PENDING status
  await saveUserProfileToFirestore({
    role: 'parent',            // ← Still 'parent'
    status: 'pending',         // ← 'pending' when unverified
    // ... partial fields
  });
}
```

**Role is ALWAYS `'parent'` — never defaults to `'teacher'`**

---

## 3. Firestore User Document Structure (what gets saved)

### For Parents:
```json
{
  "uid": "<firebase-uid>",
  "email": "par.pak419080890p1001@parent.pakedu.app",
  "fullName": "Educator",           // From fallbackDisplayName or input
  "role": "parent",                // ← Set by function based on intent
  "status": "active",              // ← 'active' if verified, 'pending' if not
  "schoolId": "sch_419030330",     // ← Resolved school ID
  "schoolName": "Govt. School ...",  // ← School name
  "semisCode": "419030330",        // ← School SEMIS code
  "phone": "0300-1234567",         // ← Parent's phone
  "childStudentId": "GR-1001",     // ← Linked student's GR number
  "childGrNumber": "GR-1001",      // ← Same as above
  "childName": "Ali Nawab",        // ← Student name
  "parentLinkId": "link_abc123",   // ← ParentLinks document ID
  "linkedInviteCode": "PKE-AB12CD",// ← Invite code
  "assignedClassIds": [],          // ← Empty initially
  "isSuperAdmin": false,
  "isAdmissionIncharge": false,
  "createdAt": "2026-12-20T..."
}
```

### For Students:
```json
{
  "uid": "<firebase-uid>",
  "email": "stu.gr1001.sch_419030330@student.pakedu.app",
  "fullName": "Ali Nawab",
  "role": "student",               // ← Set by function based on intent
  "status": "active",              // ← 'active' if verified, 'pending' if not
  "schoolId": "sch_419030330",    // ← Resolved school ID
  "schoolName": "Govt. School ...",// ← School name
  "semisCode": "419030330",       // ← School SEMIS code
  "studentId": "STD-1001",        // ← Student ID from link
  "studentGrNumber": "GR-1001",   // ← GR number
  "studentLinkId": "link_def456", // ← StudentLinks document ID
  "linkedInviteCode": "STU-1001-XYZ",// ← Invite code
  "assignedClassIds": [],          // ← Empty initially
  "isSuperAdmin": false,
  "isAdmissionIncharge": false,
  "createdAt": "2026-12-20T..."
}
```

---

## 4. Call Sites — How `provisionPortalUserProfile()` is Called

### A. Signup Mode (after `createUserWithEmailAndPassword`)

```typescript
} else if (accountIntent === 'parent' || accountIntent === 'student') {
  await provisionPortalUserProfile({
    intent: accountIntent,       // ← Passes the accountIntent state
    uid: credential.user.uid,
    userEmail: validation.sanitizedEmail,
    fallbackDisplayName: '',
    strictStudentClaim: accountIntent === 'student',  // ← True only for students
  });
  if (accountIntent === 'student' && resolvedStudentSchoolId) {
    localStorage.setItem(LAST_STUDENT_SCHOOL_STORAGE_KEY, resolvedStudentSchoolId);
  }
}
```

### B. Sign-in Mode (after `createUserWithEmailAndPassword` OR `signInWithEmailAndPassword` fallback)

```typescript
// After createUserWithEmailAndPassword:
if (accountIntent === 'parent' || accountIntent === 'student') {
  await provisionPortalUserProfile({
    intent: accountIntent,       // ← Same pattern
    uid: cred.user.uid,
    userEmail: validation.sanitizedEmail,
    fallbackDisplayName: '',
    strictStudentClaim: accountIntent === 'student',
  });
}

// After signInWithEmailAndPassword fallback:
if (accountIntent === 'parent' || accountIntent === 'student') {
  await provisionPortalUserProfile({
    intent: accountIntent,       // ← Same pattern
    uid: signInCred.user.uid,
    userEmail: validation.sanitizedEmail,
    fallbackDisplayName: '',
    strictStudentClaim: accountIntent === 'student',
  });
}
```

### C. Google Auth Mode

```typescript
if (shouldProvisionPortal && cred.user) {
  await provisionPortalUserProfile({
    intent: accountIntent as 'parent' | 'student',  // ← Cast for Google
    uid: cred.user.uid,
    userEmail: (cred.user.email || email || '').trim().toLowerCase(),
    fallbackDisplayName: cred.user.displayName || '',
  });
}
```

---

## 5. Root Cause Analysis — Why `role: 'teacher'` / `status: 'none'` appears

**The issue occurs when:**

1. **`accountIntent` is `'general'`** (the default) instead of `'parent'` or `'student'`
   - This happens when:
     - User signs up/login without going through ID format detection
     - URL params (`?parent_invite=...` or `?student_invite=...`) not present
     - ID input doesn't match `-P-` or `-S-` patterns

2. **When `accountIntent === 'general'`**, the code falls into the `else` branch:
   ```typescript
   } else {
     // General User Signup
     const generalProfile: UserProfile = {
       uid: credential.user.uid,
       email: validation.sanitizedEmail,
       fullName: displayName.trim(),
       role: 'teacher',      // ← Hardcoded 'teacher'!
       status: 'none',       // ← Hardcoded 'none'!
       // ...
     };
     await saveUserProfileToFirestore(generalProfile);
   }
   ```

3. **This is exactly what the user is seeing:**
   ```json
   {
     "email": "par.pak419080890p1001...@parent.pakedu.app",
     "role": "teacher",        ← From general user path, NOT from provisionPortalUserProfile
     "status": "none",         ← From general user path
     "fullName": "Educator"
   }
   ```

---

## 6. Fix Confirmation

**The code already has the fix in place** — `provisionPortalUserProfile({intent: accountIntent})` is called in all three paths (signup, sign-in, Google). The function correctly saves `role: 'parent'` or `role: 'student'` based on `intent`.

**The real issue is ensuring `accountIntent` is set correctly before the call.** This happens when:

1. ✅ ID-based login: `isParentPortalIdInput()` / `isStudentPortalIdInput()` detect `-P-`/`-S-` and set `accountIntent`
2. ✅ URL params: `?parent_invite=` or `?student_invite=` sets `accountIntent` in useEffect
3. ✅ Google auth: `accountIntent` must be `'parent'` or `'student'` (not `'general'`)

**If `accountIntent` remains `'general'`**, the `provisionPortalUserProfile` call is skipped, and the generic `role: 'teacher'` / `status: 'none'` profile gets saved instead.

---

## 7. Verification Steps

To confirm the fix works, add these console logs and check the output:

```typescript
// Before calling provisionPortalUserProfile:
console.log('[PROVISION] About to call with intent:', accountIntent);

// Inside provisionPortalUserProfile (add at the start):
console.log('[PROVISION] provisionPortalUserProfile called with intent:', intent);

// After saveUserProfileToFirestore:
console.log('[PROVISION] userDoc being saved:', JSON.stringify(userDoc));
```

**Expected output when parent login works:**
```
[PROVISION] About to call with intent: parent
[PROVISION] provisionPortalUserProfile called with intent: parent
[PROVISION] userDoc being saved: {"uid":"...","email":"par.pak419080890p1001@parent.pakedu.app","role":"parent","status":"active",...}
```

**Expected output when student login works:**
```
[PROVISION] About to call with intent: student
[PROVISION] provisionPortalUserProfile called with intent: student
[PROVISION] userDoc being saved: {"uid":"...","email":"stu.gr1001.sch_...@student.pakedu.app","role":"student","status":"active",...}
```

---

## Summary

| Symptom | Root Cause | Fix |
|---------|-----------|-----|
| `role: 'teacher'`, `status: 'none'` even after parent login | `accountIntent` is `'general'`, so `provisionPortalUserProfile` is skipped, and generic user path saves `role: 'teacher'`/`status: 'none'` | Ensure `accountIntent` is set to `'parent'` or `'student'` before calling `provisionPortalUserProfile({intent: accountIntent})` |
| `provisionPortalUserProfile` not being called | Missing the `accountIntent === 'parent' || accountIntent === 'student'` guard condition | The guard is already in place — just need `accountIntent` to have the right value |
| Function saves wrong role | Function itself is correct — the `intent` parameter must be `'parent'` or `'student'` | Verify the `intent` argument being passed is correct |

**The `provisionPortalUserProfile()` function itself is correct** — it properly saves `role: 'parent'` or `role: 'student'` based on the `intent` parameter. The issue is ensuring the correct `intent` value is passed, which depends on `accountIntent` being properly set from ID detection, URL params, or Google auth flow.