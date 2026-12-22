path = 'f:/Pakedu/pakedu/pakedu/src/components/AuthModal.tsx'
with open(path, 'r') as f:
    content = f.read()

old = """    } else if (mode === 'signin' && isGrOrStudentIdInput(email)) {
      const pool = availableSchools.length > 0 ? availableSchools : registeredSchools;"""

new = """    } else if (mode === 'signin' && isGrOrStudentIdInput(email)) {
      const isParentId = isParentPortalIdInput(email);
      const isStudentId = isStudentPortalIdInput(email);
      if (!isParentId && !isStudentId && !/^GR-/i.test(email.trim()) && !/^std_/i.test(email.trim())) {
        setErrorMessage('Invalid portal ID format. Use PAK-...-P-... (Parent) or PAK-...-S-... (Student) ID.');
        return;
      }
      if (isParentId) setAccountIntent('parent'); else if (isStudentId) setAccountIntent('student');
      const pool = availableSchools.length > 0 ? availableSchools : registeredSchools;"""

if old not in content:
    print('old block not found')
else:
    content = content.replace(old, new)
    with open(path, 'w') as f:
        f.write(content)
    print('role detection added')
