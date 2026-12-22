path = 'f:/Pakedu/pakedu/pakedu/src/components/AuthModal.tsx'
with open(path, 'r') as f:
    content = f.read()

old = """        } catch (createErr: any) {
          const code = createErr?.code || '';
          console.log('[ID LOGIN] createUserWithEmailAndPassword failed with code:', code, '— trying signInWithEmailAndPassword');
          if (code === 'auth/email-already-in-use' || code === 'auth/invalid-credential') {
            await signInWithEmailAndPassword(auth, validation.sanitizedEmail, password);
            if (resolvedStudentSchoolId) {
              try {
                localStorage.setItem(LAST_STUDENT_SCHOOL_STORAGE_KEY, resolvedStudentSchoolId);
              } catch {}
            }
          } else {
            throw createErr;
          }
        }
      }"""

new = """        } catch (createErr: any) {
          const code = createErr?.code || '';
          console.log('[ID LOGIN] createUserWithEmailAndPassword failed with code:', code, '— trying signInWithEmailAndPassword');
          if (code === 'auth/email-already-in-use' || code === 'auth/invalid-credential') {
            const signInCred = await signInWithEmailAndPassword(auth, validation.sanitizedEmail, password);
            if (resolvedStudentSchoolId) {
              try {
                localStorage.setItem(LAST_STUDENT_SCHOOL_STORAGE_KEY, resolvedStudentSchoolId);
              } catch {}
            }
            // PROVISION PORTAL USER PROFILE AFTER SIGN-IN FALLBACK
            if (accountIntent === 'parent' || accountIntent === 'student') {
              await provisionPortalUserProfile({
                intent: accountIntent,
                uid: signInCred.user.uid,
                userEmail: validation.sanitizedEmail,
                fallbackDisplayName: '',
                strictStudentClaim: accountIntent === 'student',
              });
            }
          } else {
            throw createErr;
          }
        }
      }"""

if old not in content:
    print('old block not found')
else:
    content = content.replace(old, new)
    with open(path, 'w') as f:
        f.write(content)
    print('fallback path updated with provisionPortalUserProfile')
