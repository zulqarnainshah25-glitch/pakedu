import sharp from 'sharp';
import fs from 'fs';
import path from 'path';

const inputPath = 'f:/Pakedu/pakedu/pakedu/logo.png';
const outputDir = 'f:/Pakedu/pakedu/pakedu/icons';

if (!fs.existsSync(outputDir)) {
  fs.mkdirSync(outputDir, { recursive: true });
}

async function generateIcons() {
  const image = sharp(inputPath);
  const metadata = await image.metadata();
  console.log('Original image:', metadata.width, 'x', metadata.height);

  // Android mipmap sizes
  const mipmapSizes = {
    'mipmap-mdpi': 48,
    'mipmap-hdpi': 72,
    'mipmap-xhdpi': 96,
    'mipmap-xxhdpi': 144,
    'mipmap-xxxhdpi': 192,
  };

  for (const [dir, size] of Object.entries(mipmapSizes)) {
    const fullDir = path.join('f:/Pakedu/pakedu/pakedu/android/app/src/main/res', dir);
    if (fs.existsSync(fullDir)) {
      await image.clone().resize(size, size).toFile(path.join(fullDir, 'ic_launcher.png'));
      await image.clone().resize(size, size).toFile(path.join(fullDir, 'ic_launcher_round.png'));
      console.log('Generated', dir, ':', size, 'x', size);
    }
  }

  // Play Store icon (512x512)
  await image.clone().resize(512, 512).toFile(path.join(outputDir, 'play-store-icon.png'));
  console.log('Generated play-store-icon.png: 512x512');

  // Electron icon sizes for .ico
  const electronSizes = [16, 24, 32, 48, 64, 128, 256];
  for (const size of electronSizes) {
    await image.clone().resize(size, size).toFile(path.join(outputDir, `icon-${size}.png`));
  }
  console.log('Generated electron icon PNGs');

  console.log('All icons generated!');
}

generateIcons().catch(console.error);