import sharp from 'sharp';
import fs from 'fs';
import path from 'path';
import icoEndec from 'ico-endec';

const inputPath = 'f:/Pakedu/pakedu/pakedu/logo.png';
const outputDir = 'f:/Pakedu/pakedu/pakedu/public';

async function generateFavicon() {
  // Generate PNG buffers for favicon sizes
  const sizes = [16, 32, 48, 64, 128];
  const images = [];
  
  for (const size of sizes) {
    const buffer = await sharp(inputPath)
      .resize(size, size)
      .png()
      .toBuffer();
    
    images.push(buffer);
  }
  
  // Also create standard favicon sizes
  await sharp(inputPath).resize(16, 16).toFile(path.join(outputDir, 'favicon-16x16.png'));
  await sharp(inputPath).resize(32, 32).toFile(path.join(outputDir, 'favicon-32x32.png'));
  await sharp(inputPath).resize(180, 180).toFile(path.join(outputDir, 'apple-touch-icon.png'));
  await sharp(inputPath).resize(192, 192).toFile(path.join(outputDir, 'android-chrome-192x192.png'));
  await sharp(inputPath).resize(512, 512).toFile(path.join(outputDir, 'android-chrome-512x512.png'));
  
  // Encode to ICO format for favicon
  const icoBuffer = icoEndec.encode(images);
  
  // Write .ico file
  fs.writeFileSync(path.join(outputDir, 'favicon.ico'), icoBuffer);
  
  console.log('Generated favicon.ico and web app icons');
}

generateFavicon().catch(console.error);