# SASSVERSE — Design System

## Visual Direction
**Deep midnight digital universe meets Apple-grade typography and editorial restraint.**

## Core Tokens
- **Canvas & Surfaces**:
  - `--bg-void`: `#05050a` (deep midnight)
  - `--bg-obsidian`: `#0b0b14` (elevated stage)
  - `--surface-1`: `#11111e` (cards, composer, panels)
  - `--surface-2`: `#19192b` (hover/active surfaces)
  - `--border-subtle`: `rgba(255, 255, 255, 0.08)`
  - `--border-glow`: `rgba(139, 92, 246, 0.35)`
- **Controlled Accents**:
  - `--accent-violet`: `#8b5cf6` (primary action / core energy)
  - `--accent-neon-purple`: `#a855f7` (highlights, orbital rings)
  - `--accent-soft-blue`: `#60a5fa` (links, presence, calm nodes)
  - `--accent-cyan`: `#22d3ee` (telemetry, active signals)
- **Typography**:
  - Display: `Space Grotesk` / `Plus Jakarta Sans` (`-0.03em` tight tracking)
  - UI Sans: `Inter`
  - Mono: `JetBrains Mono`
- **Contrast Rule**: All text surfaces target WCAG 2.2 AA (`>= 4.5:1` for body text, `>= 3:1` for large display and focus indicators). Neon hues are reserved for thin borders, subtle radial glows (`<= 18%` opacity), and 3D emissive accents.

## 3D Visual Language
- Central luminous SASSVERSE Core (layered icosahedral glass + wireframe orbit rings + instanced stardust).
- Floating Chat Spheres & Community Planets (distinct orbital radii, surface shader/material accents, interactive hover labels, smooth camera interpolation).
- Customizable 3D Avatars (core geometry: `orb`, `prism`, `saturn`, `crystal`, `monolith` + color palette + orbital accessory + aura).
- **Fallback Guarantee**: Every 3D viewport has a clean 2D glassmorphic orbital map when `reduced_motion` or `low_power_3d` is enabled or WebGL is unavailable.
