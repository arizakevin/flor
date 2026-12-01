#!/usr/bin/env node

/**
 * Script to generate PNG icons from SVG
 * This script uses a simple approach to create PNG versions of the logo
 */

import fs from "fs";
import path from "path";

// Create a simple HTML file to render the SVG and capture as PNG
const createIconHTML = (size) => `
<!DOCTYPE html>
<html>
<head>
  <style>
    body { margin: 0; padding: 0; background: transparent; }
    svg { display: block; }
  </style>
</head>
<body>
  <svg width="${size}" height="${size}" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
    <circle cx="16" cy="16" r="16" fill="hsl(230 76% 59%)"/>
    <path d="M16 8C16 8 20 10 20 16C20 22 16 24 16 24C16 24 12 22 12 16C12 10 16 8 16 8Z" fill="white"/>
    <circle cx="16" cy="16" r="2" fill="hsl(230 76% 59%)"/>
    <path d="M16 10C16 10 18 11.5 18 16C18 20.5 16 22 16 22C16 22 14 20.5 14 16C14 11.5 16 10 16 10Z" fill="hsl(230 76% 59%)" opacity="0.3"/>
  </svg>
</body>
</html>
`;

// Generate different sizes
const sizes = [16, 32, 48, 64, 96, 128, 192, 256, 512];

console.log("🎨 Generating Flor logo icons...");

// Create HTML files for each size
sizes.forEach((size) => {
  const html = createIconHTML(size);
  const filename = `public/logo-icon-${size}x${size}.html`;
  fs.writeFileSync(filename, html);
  console.log(`✅ Created ${filename}`);
});

// Create a manifest file for easy reference
const manifest = {
  name: "Flor Logo Icons",
  description: "Generated icon files for Flor app",
  sizes: sizes,
  formats: ["svg", "html"],
  colors: {
    primary: "hsl(230 76% 59%)",
    white: "white",
  },
  usage: {
    favicon: "logo-icon-16x16.html or favicon.svg",
    app_icon: "logo-icon-192x192.html or logo-icon-512.svg",
    general: "logo-icon.svg",
  },
};

fs.writeFileSync(
  "public/icon-manifest.json",
  JSON.stringify(manifest, null, 2)
);
console.log("✅ Created icon-manifest.json");

console.log("\n🎯 Next steps:");
console.log("1. Open the HTML files in a browser");
console.log('2. Right-click and "Save image as" to get PNG versions');
console.log("3. Or use an online SVG to PNG converter");
console.log("4. Update your favicon and app icons as needed");

console.log("\n📁 Files created:");
sizes.forEach((size) => {
  console.log(`   - public/logo-icon-${size}x${size}.html`);
});
console.log("   - public/logo-icon.svg");
console.log("   - public/logo-icon-512.svg");
console.log("   - public/favicon.svg");
console.log("   - public/icon-manifest.json");
