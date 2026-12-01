#!/usr/bin/env node

/**
 * Script to generate PNG icons from SVG using Sharp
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

const sizes = [16, 32, 48, 64, 96, 128, 192, 256, 512];

console.log('🎨 Generating Flor logo PNG icons...');

// Ensure public directory exists
if (!fs.existsSync('public')) {
  fs.mkdirSync('public', { recursive: true });
}

// Generate PNG files for each size
for (const size of sizes) {
  try {
    const buffer = await sharp(Buffer.from(svgContent))
      .resize(size, size)
      .png()
      .toBuffer();
    
    const filename = `public/logo-icon-${size}x${size}.png`;
    fs.writeFileSync(filename, buffer);
    console.log(`✅ Created ${filename}`);
  } catch (error) {
    console.error(`❌ Error creating ${size}x${size} icon:`, error.message);
  }
}

// Create a favicon.ico (16x16)
try {
  const faviconBuffer = await sharp(Buffer.from(svgContent))
    .resize(16, 16)
    .png()
    .toBuffer();
  
  fs.writeFileSync('public/favicon-16x16.png', faviconBuffer);
  console.log('✅ Created public/favicon-16x16.png');
} catch (error) {
  console.error('❌ Error creating favicon:', error.message);
}

// Create a 96x96 favicon for Flor app
try {
  const favicon96Buffer = await sharp(Buffer.from(svgContent))
    .resize(96, 96)
    .png()
    .toBuffer();
  
  fs.writeFileSync('public/favicon-96x96.png', favicon96Buffer);
  console.log('✅ Created public/favicon-96x96.png');
} catch (error) {
  console.error('❌ Error creating 96x96 favicon:', error.message);
}

// Create apple-touch-icon (180x180)
try {
  const appleIconBuffer = await sharp(Buffer.from(svgContent))
    .resize(180, 180)
    .png()
    .toBuffer();
  
  fs.writeFileSync('public/apple-touch-icon.png', appleIconBuffer);
  console.log('✅ Created public/apple-touch-icon.png');
} catch (error) {
  console.error('❌ Error creating apple-touch-icon:', error.message);
}

console.log('\n🎯 PNG icons generated successfully!');
console.log('📁 Files created:');
sizes.forEach(size => {
  console.log(`   - public/logo-icon-${size}x${size}.png`);
});
console.log('   - public/favicon-16x16.png');
console.log('   - public/apple-touch-icon.png');
console.log('\n💡 You can now use these PNG files as favicons, app icons, etc.');
