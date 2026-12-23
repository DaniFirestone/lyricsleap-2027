# Quick Reference

Lookup-optimized cheat sheet. For full reasoning, always open [DEVELOPER_GUIDE.md](../../../../DEVELOPER_GUIDE.md).

## Colors

See the table in the guide: theme classes only (`bg-card`, `text-primary`, `text-accent`, `border-border`). Active items use `border-primary/40 bg-primary/10`.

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

## Animation timings

- **Any transition**: 0.15s – 0.35s
- **Stagger step**: 0.03s – 0.05s per item
- **Use**: Tailwind transitions and `animate-*` classes (no animation library)
- **Avoid animating**: `width`, complex CSS; prefer `opacity`, `x`, `y`, `scale`

Full section: [#animation-guidelines](../../../../DEVELOPER_GUIDE.md#animation-guidelines).
