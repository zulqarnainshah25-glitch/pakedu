import fs from 'fs';

const filePath = 'src/App.tsx';
let content = fs.readFileSync(filePath, 'utf8');

const startPos = content.indexOf('setMobileMenuOpen={setMobileMenuOpen}');
if (startPos === -1) {
  console.log('Start pos not found!');
  process.exit(1);
}

const endPos = content.indexOf('MAIN WORKSPACE VIEWPORT');
if (endPos === -1) {
  console.log('End pos not found!');
  process.exit(1);
}

console.log('Start pos:', startPos, 'End pos:', endPos);

const keepStart = content.substring(0, startPos + 'setMobileMenuOpen={setMobileMenuOpen}'.length) + '\r\n      />';
const keepEnd = content.substring(endPos - 10); // just before the comment

const newContent = keepStart + '\r\n\r\n      ' + keepEnd;
fs.writeFileSync(filePath, newContent, 'utf8');
console.log('App.tsx updated successfully!');
