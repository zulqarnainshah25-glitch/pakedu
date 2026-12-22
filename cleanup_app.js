const fs = require('fs');

const filePath = 'src/App.tsx';
let content = fs.readFileSync(filePath, 'utf8');

// The replacement was:
// <Sidebar
//   isOpen={true}
//   onClose={() => {}}
//   mobileMenuOpen={mobileMenuOpen}
//   setMobileMenuOpen={setMobileMenuOpen}
// />
// followed by leftover code starting with 'xt-[#D6CCC2]/75">'
// and ending with '</aside>' followed by mobile backdrop or main viewport.

const marker1 = 'setMobileMenuOpen={setMobileMenuOpen}\r\n      />xt-[#D6CCC2]/75">';
const marker2 = 'setMobileMenuOpen={setMobileMenuOpen}\n      />xt-[#D6CCC2]/75">';

let startIndex = content.indexOf(marker1);
if (startIndex === -1) {
  startIndex = content.indexOf(marker2);
}

if (startIndex === -1) {
  console.log('Marker not found!');
  process.exit(1);
}

console.log('Found start marker at position:', startIndex);

// We want to keep:
// <Sidebar
//   isOpen={true}
//   onClose={() => {}}
//   mobileMenuOpen={mobileMenuOpen}
//   setMobileMenuOpen={setMobileMenuOpen}
// />
//
// And remove everything after that up to:
//       {/* =================================================================== */}
//       {/* MAIN WORKSPACE VIEWPORT                                             */}
//       {/* =================================================================== */}

const endMarker = '/* =================================================================== */\r\n      {/* MAIN WORKSPACE VIEWPORT';
const endMarker2 = '/* =================================================================== */\n      {/* MAIN WORKSPACE VIEWPORT';

let endIndex = content.indexOf(endMarker, startIndex);
if (endIndex === -1) {
  endIndex = content.indexOf(endMarker2, startIndex);
}

if (endIndex === -1) {
  console.log('End marker not found!');
  process.exit(1);
}

console.log('Found end marker at position:', endIndex);

// Cut from right after setMobileMenuOpen={setMobileMenuOpen}\r\n      />
// to before the Main Workspace comment
const keepStart = content.substring(0, startIndex + 'setMobileMenuOpen={setMobileMenuOpen}\r\n      />'.length);
const keepEnd = content.substring(endIndex);

const newContent = keepStart + '\r\n\r\n      ' + keepEnd;
fs.writeFileSync(filePath, newContent, 'utf8');
console.log('App.tsx updated successfully!');
