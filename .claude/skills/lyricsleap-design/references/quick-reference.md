# Quick Reference

Lookup-optimized cheat sheet. For full reasoning, always open [DEVELOPER_GUIDE.md](../../../../DEVELOPER_GUIDE.md).

## Colors

| Token | Hex | Use |
|-------|-----|-----|
| `--background-primary` | `#0b1628` | Main background, default interactive surface |
| `--background-secondary` | `#0d1b30` | Card surfaces |
| `--background-tertiary` | `#162040` | Button fills |
| `--accent-cyan` | `#06b6d4` | Primary accent (CTAs, active states, focus) |
| `--accent-purple` | `#c084fc` | Cultural-context highlights |
| `--border-primary` | `rgba(51,65,85,0.6)` | Standard borders |
| `--border-secondary` | `rgba(100,116,139,1)` | Slate-700 strong borders |

Cyan tint for active backgrounds: `rgba(6,182,212,0.08)`. Cyan border for active: `rgba(6,182,212,0.3)` or `border-cyan-500/40`.

Full section: [#core-design-philosophy](../../../../DEVELOPER_GUIDE.md#core-design-philosophy).

## Typography

| Element | Class |
|---------|-------|
| Lyric lines | `text-base leading-relaxed` |
| Selected line insights | `text-base` |
| Song title | `text-lg` |
| Body / cultural context | `text-sm` + `leading-relaxed` for multi-line |
| Word chip main | `text-sm` |
| Word chip translation | `text-xs` |
| Section labels | `text-xs uppercase tracking-wider` |
| Buttons | `text-sm` |
| Line numbers | `text-xs` |

**Rule**: no hardcoded font-weight or line-height classes except `leading-relaxed` for extended reading. Let the theme handle the rest. Full section: [#typography-standards](../../../../DEVELOPER_GUIDE.md#typography-standards).

## Icons

| Size | Class | Use |
|------|-------|-----|
| Large | `w-6 h-6` | Empty states, large CTAs |
| Standard | `w-4 h-4` | Buttons, section headers |
| Compact | `w-3.5 h-3.5` | Inline hints, small labels |

## Motion-safe color pattern

Tailwind color classes don't animate through Motion. When a `motion.*` component transitions colors, inline `rgba()`/hex in `style`:

```tsx
// ❌ Tailwind class inside animated component
<motion.div className="bg-cyan-400/10 border-cyan-500" />

// ✅ Explicit values in style
<motion.div style={{
  backgroundColor: 'rgba(6,182,212,0.08)',
  border: '1px solid rgba(6,182,212,0.3)',
}} />
```

Full section: [#component-standards](../../../../DEVELOPER_GUIDE.md#component-standards) → "Color Application in Motion Components".

## Animation timings

- **Any transition**: 0.15s – 0.35s
- **Stagger step**: 0.03s – 0.05s per item
- **Import from**: `motion/react` (never `framer-motion`)
- **Conditional renders**: always wrap in `<AnimatePresence>`
- **Avoid animating**: `width`, complex CSS; prefer `opacity`, `x`, `y`, `scale`

Full section: [#animation-guidelines](../../../../DEVELOPER_GUIDE.md#animation-guidelines).

## Common patterns

```tsx
// Card
<div
  className="rounded-2xl border border-slate-800 p-5"
  style={{ backgroundColor: '#0d1b30' }}
/>

// Interactive button (default)
<button
  className="px-4 py-2 rounded-xl text-sm border border-slate-700 hover:border-slate-600 transition-all"
  style={{ backgroundColor: '#162040' }}
/>

// Cyan accent button
<button
  className="px-4 py-2 rounded-xl text-sm border border-cyan-500/50 text-cyan-300"
  style={{ backgroundColor: 'rgba(6,182,212,0.08)' }}
/>

// Page entrance
<motion.div
  initial={{ opacity: 0, y: 12 }}
  animate={{ opacity: 1, y: 0 }}
  transition={{ delay: 0.08 }}
/>
```
