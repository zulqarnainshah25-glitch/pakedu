path = 'f:/Pakedu/pakedu/pakedu/src/components/AuthModal.tsx'
with open(path, 'r') as f:
    content = f.read()
old = "  buildSyntheticStudentEmail,\n  isGrOrStudentIdInput,\n} from '../utils/authAndSso';"
new = "  buildSyntheticStudentEmail,\n  isGrOrStudentIdInput,\n  isParentPortalIdInput,\n  isStudentPortalIdInput,\n  buildSyntheticPortalEmail,\n} from '../utils/authAndSso';"
if old not in content:
    print('old not found')
    # try showing what's around line 45
    lines = content.split('\\n')
    for i, line in enumerate(lines[:52]):
        print(f"{i+1}: {line}")
else:
    content = content.replace(old, new)
    with open(path, 'w') as f:
        f.write(content)
    print('updated import block')