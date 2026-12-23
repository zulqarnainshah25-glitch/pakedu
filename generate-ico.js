import sharp from 'sharp';
import fs from 'fs';
import path from 'path';
import icoEndec from 'ico-endec';

const inputPath = 'f:/Pakedu/pakedu/pakedu/logo.png';
const outputDir = 'f:/Pakedu/pakedu/pakedu/icons';

async function generateIco() {
  // Generate PNG buffers for multiple sizes
  const sizes = [16, 24, 32, 48, 64, 128, 256];
  const images = [];
  
  for (const size of sizes) {
    // Generate PNG buffer (not raw)
    const buffer = await sharp(inputPath)
      .resize(size, size)
      .png()
      .toBuffer();
    
    // ico-endec expects PNG or BMP buffers
    images.push(buffer);
  }
  
  // Encode to ICO format
  const icoBuffer = icoEndec.encode(images);
  
  // Write .ico file
  fs.writeFileSync(path.join(outputDir, 'app-icon.ico'), icoBuffer);
  fs.writeFileSync(path.join('f:/Pakedu/pakedu/pakedu', 'app-icon.ico'), icoBuffer);
  
  console.log('Generated proper multi-size app-icon.ico with sizes:', sizes.join(', '));
}

generateIco().catch(console.error);