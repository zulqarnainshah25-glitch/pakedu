#!/usr/bin/env python
import os

def find_versions():
    results = []
    
    # Check build.gradle files
    gradle_files = []
    for root, dirs, files in os.walk('f:\\Pakedu\\pakedu'):
        if 'android' in root and 'build.gradle' in files:
            gradle_files.append(os.path.join(root, 'build.gradle'))
    
    for file in gradle_files:
        with open(file, 'r', encoding='utf-8') as f:
            lines = f.readlines()
            for i, line in enumerate(lines):
                if 'versionCode' in line and '7' in line:
                    results.append(f"{file}:{i+1} - versionCode 7")
                if 'versionName' in line and '"1.0.7"' in line:
                    results.append(f"{file}:{i+1} - versionName \"1.0.7\"")
    
    # Check package.json
    package_json_path = 'f:\\Pakedu\\pakedu\\package.json'
    if os.path.exists(package_json_path):
        with open(package_json_path, 'r', encoding='utf-8') as f:
            content = f.read()
            if '1.0.7' in content:
                results.append('package.json: version \"1.0.7\"')
    
    # Check appVersion.ts
    app_version_path = 'f:\\Pakedu\\pakedu\\src\\utils\\appVersion.ts'
    if os.path.exists(app_version_path):
        with open(app_version_path, 'r', encoding='utf-8') as f:
            content = f.read()
            if '1.0.7' in content:
                results.append('appVersion.ts: contains 1.0.7')
    
    return results

for item in find_versions():
    print(item)