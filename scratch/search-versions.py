#!/usr/bin/env python
import os

def search_versions(path, pattern):
    results = []
    for root, dirs, files in os.walk(path):
        # Skip node_modules and hidden dirs
        dirs[:] = [d for d in dirs if d not in ['node_modules', '.git', '.idea'] and not d.startswith('.')]
        for f in files:
            full = os.path.join(root, f)
            if any(skip in full for skip in ['node_modules', '.git', '.idea', '.gradle']):
                continue
            try:
                with open(full, 'r', encoding='utf-8', errors='ignore') as fh:
                    for i, line in enumerate(fh, 1):
                        if pattern in line:
                            results.append((full, i, line.strip()[:100]))
            except:
                pass
    return results

results = search_versions('f:\\Pakedu\\pakedu\\pakedu', '1.0.7')
for r in results:
    print(f'{r[0]}:{r[1]}: {r[2]}')
