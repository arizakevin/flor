# Flor Logo Icons

This directory contains all the generated icon files for the Flor app.

## Files Generated

### SVG Files
- `favicon.svg` - 16x16 SVG favicon (scalable)
- `logo-icon.svg` - 32x32 SVG icon (scalable)
- `logo-icon-512.svg` - 512x512 SVG icon (high-res)

### Favicon Files
- `favicon.ico` - 32x32 ICO favicon (standard format)
- `favicon-16x16.png` - 16x16 PNG favicon
- `favicon-32x32.png` - 32x32 PNG favicon
- `favicon-48x48.png` - 48x48 PNG favicon
- `favicon-96x96.png` - 96x96 PNG favicon (Flor app icon)
- `chelonelabsIcon-96x96.png` - 96x96 PNG Chelone Labs turtle icon

### PNG Files
- `logo-icon-16x16.png` - 16x16 PNG icon
- `logo-icon-32x32.png` - 32x32 PNG icon
- `logo-icon-48x48.png` - 48x48 PNG icon
- `logo-icon-64x64.png` - 64x64 PNG icon
- `logo-icon-96x96.png` - 96x96 PNG icon
- `logo-icon-128x128.png` - 128x128 PNG icon
- `logo-icon-192x192.png` - 192x192 PNG icon (PWA)
- `logo-icon-256x256.png` - 256x256 PNG icon
- `logo-icon-512x512.png` - 512x512 PNG icon (PWA)
- `apple-touch-icon.png` - 180x180 Apple touch icon

### Configuration Files
- `manifest.json` - Web app manifest for PWA support
- `icon-manifest.json` - Reference file with icon specifications

## Design

The logo is based on the Lucide Flower icon from the LogoIcon component:
- **Background**: Circular with pink color `#fb50a6`
- **Flower**: White Lucide flower icon with stroke-based design
- **Style**: Clean, minimalist line art with rounded strokes

## Usage

### Favicon
The favicon is automatically configured in `index.html` and will appear in browser tabs.

### PWA Icons
The manifest.json file is linked in `index.html` for Progressive Web App support.

### Apple Touch Icon
Configured for iOS devices when users add the app to their home screen.

## Regeneration

To regenerate the icons, run:
```bash
node scripts/generate-png-icons.js
```

This will create all PNG versions from the SVG source.

## Color Reference

- **Primary**: `#fb50a6` - Pink
- **White**: `white` - Flower and text
- **Background**: Transparent or white depending on context
