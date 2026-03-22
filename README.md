# Apollo UI Lab

Apollo UI Lab is a Chrome extension for live webpage modification with a retro-gamified control panel.

It lets you select elements on any page, edit styles, update inline HTML/CSS, run custom scripts, save presets, and switch extension panel themes.

## Current Status

This project currently runs as a Manifest V3 extension with a content-script based sidebar interface.

## Features

- Toggle panel with keyboard shortcut
- Element selection mode on active webpage
- Live style controls (color, background, font, size, display)
- Inline HTML and CSS editing for selected element
- Site-level and global preset save/load
- Custom script editor with per-site save/load and optional autorun
- Lightweight CPU and RAM display
- Theme switcher for panel appearance (mario, space, retro, calm, custom)

## Project Structure

- apollo-content.js: Main extension behavior and UI logic
- styles.css: Sidebar and theme styling
- manifest.json: Chrome extension manifest and commands
- content.js: Older script kept in repository history
- sound.mp3: Optional key sound asset

## Install Locally

1. Open Chrome and go to chrome://extensions
2. Enable Developer mode
3. Click Load unpacked
4. Select this folder
5. Open any webpage and press the shortcut

## Keyboard Shortcut

- Mac: Command + Shift + Y
- Windows/Linux: Ctrl + Shift + Y

## Development

1. Edit files in this repository
2. Reload the extension from chrome://extensions
3. Refresh the target webpage
4. Test the panel and controls

## Notes

- The extension injects UI into all pages matched by the manifest.
- If updates do not appear, reload extension and hard-refresh the page.
- Some pages with strict CSP or dynamic DOM updates may need retesting after navigation.

## License

No license file is currently included. Add one if you plan to distribute publicly.
