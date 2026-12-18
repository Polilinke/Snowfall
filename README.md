# Winterfall

A Windows desktop ambience application built with Tauri 2, Rust, React and TypeScript.

## Phase 1

The repository contains the Phase 1 application source:
- Dark desktop dashboard with Overview, Environments, Effects, Soundscape and Settings sections
- Seven selectable environment presets
- Persistent local preferences and intensity/performance controls
- Tauri 2 native shell with a Windows system-tray menu and close-to-tray behavior
- Windows MSI and NSIS bundle configuration

## Phase 2 — desktop overlay (initial implementation)

- A second transparent, borderless, full-screen Tauri window, initially hidden
- Click-through behavior so normal desktop interaction can continue
- Canvas-based snowfall with intensity and performance-profile scaling
- A dashboard action to show the overlay
- Overlay reads the dashboard's saved settings and responds to changes

## Phase 3 — weather particle environments

The overlay now supports scene-driven canvas effects:
- Snowfall with drifting flakes
- Rain with angled streaks
- Distant storm with rain and intermittent lightning flashes
- Autumn leaves with rotation and breeze-like drift
- Summer meadow fireflies with pulsing glow
- Mountain mist with soft moving fog banks
- Cherry blossom petals with a fluttering motion

Particle density scales with the dashboard intensity and selected performance profile. The seven environment renderers are implemented. Live weather integration, audio and multi-monitor refinement belong to later roadmap phases. Native Windows runtime behaviour still requires testing.

## Requirements

- Windows 10 or 11, 64-bit
- Node.js 20+
- Rust stable toolchain
- Microsoft C++ Build Tools (Desktop development with C++)
- WebView2 Runtime

## Run in development

1. Open PowerShell in the repository folder.
2. Run `npm install`.
3. Run `npm run tauri dev`.

## Build installers

Run `npm run tauri build`. Installer artifacts should be generated under `src-tauri/target/release/bundle/`.

## Current verification status

Source files have been committed. Automated Windows CI is being used to check the frontend and native Tauri code. Runtime behaviour, tray interaction, and installer generation still need testing on the target laptop. Phase 2 introduced the transparent desktop overlay and particle renderer. Phase 3 provides the seven weather and seasonal particle environments. Phase 4 adds window-aware snow accumulation. The Windows CI pipeline checks both the frontend build and native Tauri compilation; end-to-end interaction still needs to be exercised on a Windows desktop.


## Phase 4 — window-aware snow accumulation

- The Rust desktop service enumerates visible, non-minimised top-level Windows application windows.
- Window bounds use the Desktop Window Manager's visible frame rectangle where available, avoiding invisible resize borders.
- The overlay polls window positions and draws a gradually growing snow cap along visible top edges when the snowfall environment is active.
- Window edges covered by higher-z-order windows are clipped so snow is not deliberately drawn across an obscured edge.
- Accumulation follows a window when it moves or resizes, stops growing while the atmosphere is paused, persists through settings changes, and is discarded after a window closes.
- This first implementation targets the primary display. Multi-monitor coordinate mapping, persistence across application restarts, and native Windows runtime validation remain outstanding.


## Phase 5 — wallpaper and live weather

- A dedicated Weather & Wallpaper dashboard section lets the user search for a city and view current conditions.
- Open-Meteo geocoding and forecast endpoints provide city-based weather without an API key or device-location permission.
- Optional Follow local weather mode maps current conditions to the closest existing Winterfall scene and refreshes the forecast every 30 minutes.
- A local image picker applies a JPG, PNG or BMP image as the actual Windows desktop wallpaper through the native Windows API. The selected image is copied into Winterfall's app-data folder; it is not uploaded.
- Weather requests send the selected city coordinates to Open-Meteo. No location is collected automatically.
- Runtime verification on a Windows desktop is still required, including wallpaper application and weather-driven scene changes.
