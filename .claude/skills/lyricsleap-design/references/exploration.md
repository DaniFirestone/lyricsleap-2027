# Design Exploration

When the user wants to explore design directions for a LyricsLeap feature.

## Constraints that do not move

No matter how "exploratory" the conversation, these hold:

- Palette is fixed: `#0b1628`, `#0d1b30`, `#162040`, `#06b6d4`, `#c084fc`, and the border rgbas. New colors are not on the table.
- Flat: no gradients, no glows, no shadows.
- Typography scale is fixed (see [quick-reference.md](quick-reference.md)).
- `motion/react` is the animation library, used with explicit rgba values in `style`.

**Variants should differ in layout, hierarchy, interaction, or information architecture — not in visual style.** A "bold alternative" with a purple-to-orange gradient or a neon glow is out of bounds. If the user asks for something visually distinctive, point at these constraints and ask whether they want to revise [DEVELOPER_GUIDE.md](../../../../DEVELOPER_GUIDE.md) first.

## Process

1. **Offer the visual companion early.** The superpowers brainstorming skill has a visual companion that renders mockups in a browser. For layout/hierarchy questions, this beats text every time.
2. **Present 2–3 variants.** Each variant should pick a different answer to a meaningful design question (e.g., "sidebar vs. overlay vs. inline panel", "eager translations vs. click-to-reveal", "one-column print vs. two-column").
3. **For each variant, cite which guide sections it leans on.** If a variant would require breaking a guide rule, say so explicitly and stop.
4. **Recommend one.** Brainstorming discipline: lead with the recommendation and the main tradeoff, not a neutral list.
5. **Run the [review-checklist.md](review-checklist.md) mentally against the recommended variant** before committing to it.

## Anti-patterns to avoid during exploration

- Proposing variants that require new colors, fonts, gradients, glows, or shadows
- Using `frontend-design` patterns (bold aesthetic direction, creative typography, asymmetric overlap) — that skill is for different projects
- Presenting more than 3 variants (cognitive overload; commit to a position)
- Showing a variant without explaining which guide rules it relies on
