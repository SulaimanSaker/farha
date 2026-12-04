---
paths:
  - "apps/web/**"
---

# Web standards (Next.js, Tailwind CSS)

## Design: Playful Pop

| Token | Value | Use |
|---|---|---|
| cream | `#FFF7EC` | Background |
| plum | `#2B1B3D` | Text |
| grape | `#6C4CF1` | Main buttons, with white text |
| coral | `#FF5A5F` | Accent, with plum text |
| sunny | `#FFC93C` | Highlight, with plum text |
| mint | `#2EC4A6` | Success, with plum text |

- Fonts: Baloo Bhaijaan 2 for headings, Rubik for text.
- Rounded shapes. The admin area uses the same brand, but calmer.
- Define tokens once in the theme. Do not scatter hex values through components.

## Languages

- No hard-coded user-facing text. Use translation files for `en` and `ar`.
- Set `lang` and `dir` on the page. Use logical properties (start and end, not left and right).
- Check every screen in both directions.
- Switching language keeps the current page and cart.
- Format prices as AED for the current language.

## Quality

- Use real buttons, links and labels. Everything works with a keyboard.
- Text contrast is at least 4.5:1. Touch targets are at least 44px.
- Respect reduced-motion preferences.
- Every page works on a phone.
- Show loading, empty and error states.
