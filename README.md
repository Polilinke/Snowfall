# Winterfall

A Windows desktop ambience application built with Tauri 2, Rust, React and TypeScript.

## Phase 1 source

The complete Phase 1 source package is included as `Winterfall-Phase1-Source.zip`. Extract it to work with the application source.

## Requirements

- Windows 10 or 11, 64-bit
- Node.js 20+
- Rust stable toolchain
- Microsoft C++ Build Tools (Desktop development with C++)
- WebView2 Runtime

## Run

1. Extract `Winterfall-Phase1-Source.zip`.
2. Open PowerShell in the extracted project folder.
3. Run `npm install`.
4. Run `npm run tauri dev`.

## Status

Phase 1 source is prepared. Native Windows compilation, tray behavior, and installer generation still require verification on a Windows development machine. Phase 2 will add the transparent desktop overlay and particle renderer.
