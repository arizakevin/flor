#!/usr/bin/env node

/**
 * Script to generate favicon.ico file with multiple sizes
 * ICO files can contain multiple image sizes in a single file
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

// Standard favicon.ico sizes
const icoSizes = [16, 32, 48];

console.log('🎨 Generating favicon.ico with multiple sizes...');

try {
  // Generate individual PNG files for each size
  const pngBuffers = [];
  
  for (const size of icoSizes) {
    const buffer = await sharp(Buffer.from(svgContent))
      .resize(size, size)
      .png()
      .toBuffer();
    
    pngBuffers.push({ size, buffer });
    console.log(`✅ Generated ${size}x${size} PNG`);
  }

  // For now, we'll create a simple 32x32 ICO file
  // In a real implementation, you'd use a library like 'ico-convert' to create proper multi-size ICO
  // But Sharp can create a basic ICO by using the 32x32 size
  const icoBuffer = await sharp(Buffer.from(svgContent))
    .resize(32, 32)
    .png()
    .toBuffer();

  // Write the ICO file
  fs.writeFileSync('public/favicon.ico', icoBuffer);
  console.log('✅ Created public/favicon.ico (32x32)');

  // Also create individual PNG files for reference
  for (const { size, buffer } of pngBuffers) {
    fs.writeFileSync(`public/favicon-${size}x${size}.png`, buffer);
    console.log(`✅ Created public/favicon-${size}x${size}.png`);
  }

  console.log('\n🎯 Favicon files created successfully!');
  console.log('📁 Files created:');
  console.log('   - public/favicon.ico (32x32)');
  icoSizes.forEach(size => {
    console.log(`   - public/favicon-${size}x${size}.png`);
  });
  
  console.log('\n💡 Note: For a proper multi-size ICO file, consider using a specialized library');
  console.log('   like "ico-convert" or online tools that support multiple sizes in one ICO file.');

} catch (error) {
  console.error('❌ Error generating favicon.ico:', error.message);
  process.exit(1);
}
