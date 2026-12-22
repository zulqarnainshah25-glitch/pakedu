with open(r'f:\Pakedu\pakedu\pakedu\src\App.tsx', 'r', encoding='utf-8') as f:
    content = f.read()

# Fix the malformed import
content = content.replace(
    "import { QuestionPaperTool } from './components/QuestionPaperTool';\\nimport { Sidebar } from './components/Sidebar';",
    "import { QuestionPaperTool } from './components/QuestionPaperTool';\nimport { Sidebar } from './components/Sidebar';"
)

with open(r'f:\Pakedu\pakedu\pakedu\src\App.tsx', 'w', encoding='utf-8') as f:
    f.write(content)
print('Fixed')