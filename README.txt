SGG PRODUCTION SCHEDULE — WINDOWS APP
======================================

QUICKEST WAY TO BUILD THE EXE:
--------------------------------
1. Make sure Node.js is installed (https://nodejs.org — choose LTS)
2. Double-click  BUILD.bat
3. Wait ~5 minutes for the first build
4. Your installer is in the  dist\  folder

That's it. The BUILD.bat handles everything automatically.


WHAT YOU GET IN dist/:
-----------------------
  SGG Production Schedule Setup 1.0.0.exe
    → Full installer with Start Menu shortcut, Desktop shortcut,
      uninstaller, and runs the app after install.

  SGG-Schedule-Portable-1.0.0.exe
    → Single EXE, no installation needed. Just copy and run.
      Good for USB sticks or machines where you can't install.


MANUAL BUILD (if BUILD.bat doesn't work):
------------------------------------------
Open a Command Prompt or PowerShell in this folder, then run:

  npm install
  npm run build:win

For 32-bit Windows (older PCs):
  npm run build:win32


WHAT THE APP INCLUDES:
-----------------------
  • Full SGG Production Schedule (sync from Monday.com)
  • Schedule Grid — all jobs, colours, filters
  • Analytics & Breakdown
  • Panes tracker
  • Loading Lists
  • Fabbys Bifolding Door Job Tracker
    - Kanban board: Check / Assemble / Build Sash / CNC / Downstairs
    - Personal tabs for Jimmy, Kevin, Tony
    - Admin audit trail (password: Bunty123!)
    - Writes status changes back to Monday automatically

KEYBOARD SHORTCUTS:
--------------------
  F12         Open DevTools (for debugging)
  F11         Toggle full screen
  Ctrl+R      Reload the app
  Ctrl+=      Zoom in
  Ctrl+-      Zoom out
  Ctrl+0      Reset zoom
  Alt+F4      Exit


PROJECT STRUCTURE:
-------------------
  main.js          Electron main process (window, menus, dialogs)
  preload.js       Secure bridge between web app and Windows APIs
  src/index.html   The SGG Schedule web app (the main program)
  assets/          Icons
  package.json     Build configuration
  BUILD.bat        One-click build script


REQUIREMENTS:
--------------
  To BUILD: Node.js 18+ (https://nodejs.org)
  To RUN:   Windows 10 or Windows 11 (64-bit)
             Windows 7/8/8.1 — use win32 build (32-bit)

  The built EXE has no external dependencies — just install and run.


DATA STORAGE:
--------------
  All data (API token, Fabbys jobs, settings) is stored locally on the
  PC in:  %APPDATA%\sgg-schedule\

  This means data is preserved between app updates and reinstalls.
