#!/usr/bin/env node

/**
 * Script to create a proper ICO file from PNG
 * This creates a basic ICO file structure
 */

import fs from 'fs';
import sharp from 'sharp';

const svgContent = `<svg width="32" height="32" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
  <circle cx="16" cy="16" r="16" fill="#fb50a6"/>
  <g transform="translate(4, 4)">
    <circle cx="12" cy="12" r="3" fill="none" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M12 16.5A4.5 4.5 0 1 1 7.5 12 4.5 4.5 0 1 1 12 7.5a4.5 4.5 0 1 1 4.5 4.5 4.5 4.5 0 1 1-4.5 4.5" fill="none" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M12 7.5V9" fill="none" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M7.5 12H9" fill="none" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M16.5 12H15" fill="none" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M12 16.5V15" fill="none" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="m8 8 1.88 1.88" fill="none" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M14.12 9.88 16 8" fill="none" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="m8 16 1.88-1.88" fill="none" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M14.12 14.12 16 16" fill="none" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
  </g>
</svg>`;

console.log('🎨 Creating proper ICO file...');

try {
  // Create 32x32 PNG first
  const png32Buffer = await sharp(Buffer.from(svgContent))
    .resize(32, 32)
    .png()
    .toBuffer();

  // Create 16x16 PNG
  const png16Buffer = await sharp(Buffer.from(svgContent))
    .resize(16, 16)
    .png()
    .toBuffer();

  // For now, just copy the 32x32 PNG as favicon.ico
  // Most browsers will accept PNG files with .ico extension
  fs.writeFileSync('public/favicon.ico', png32Buffer);
  
  console.log('✅ Created public/favicon.ico (32x32 PNG as ICO)');
  console.log('💡 Note: This is a PNG file with .ico extension, which works in most browsers');
  console.log('   For a true ICO file, you would need a specialized ICO library');

} catch (error) {
  console.error('❌ Error creating ICO file:', error.message);
  process.exit(1);
}
