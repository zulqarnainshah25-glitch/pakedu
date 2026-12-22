path = 'f:/Pakedu/pakedu/pakedu/src/components/AuthModal.tsx'
with open(path, 'r') as f:
    content = f.read()

old = """          // Provision portal user profile after account creation/sign-in
          if (accountIntent === 'parent' || accountIntent === 'student') {
            await provisionPortalUserProfile({
              intent: accountIntent,
              uid: credential.user.uid,
              userEmail: validation.sanitizedEmail,
              fallbackDisplayName: '',
              strictStudentClaim: accountIntent === 'student',
            });
          }"""

new = """          // Provision portal user profile after account creation/sign-in
          if (accountIntent === 'parent' || accountIntent === 'student') {
            await provisionPortalUserProfile({
              intent: accountIntent,
              uid: cred.user.uid,
              userEmail: validation.sanitizedEmail,
              fallbackDisplayName: '',
              strictStudentClaim: accountIntent === 'student',
            });
          }"""

if old not in content:
    print('target block not found')
else:
    content = content.replace(old, new)
    with open(path, 'w') as f:
        f.write(content)
    print('fixed credential -> cred')
