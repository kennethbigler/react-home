# Accessibility

This site and its games are built to be usable by everyone, including people who use keyboards, screen readers, magnification, voice control, or reduced-motion settings.

**Status:** Targeting WCAG 2.2 Level AA. This is a goal, not a verified conformance claim. No independent audit or VPAT exists.

**Last reviewed:** 2026-12-11

## Priorities

- Core resume content and navigation work with keyboard and screen readers.
- Games are usable without a mouse where the game design allows.
- Charts and visualizations get text alternatives.
- Color is never the only way to convey state.

## Report a barrier

Open a [GitHub issue](https://github.com/kennethbigler/react-home/issues/new) and add the `accessibility` label.

Helpful details (all optional):

- Page URL and what you tried to do
- What blocked you
- Browser, operating system, and assistive technology, if any

You do not need to disclose a disability or attach screenshots or recordings.

## Response process

1. I acknowledge reports and triage them by user impact.
2. Blockers on core resume pages come first, then games and charts.
3. Accepted issues are tracked in GitHub with the `accessibility` label.
4. I post workarounds on the issue when a fix will take time.

## Supported environments

| Area | Intended support |
| ---- | ----------- |
| Browsers | Current Chrome and Safari |
| Screen readers | VoiceOver (macOS, iOS) |
| Input | Keyboard, touch, pointer |
| Settings | Light and dark theme, 200% zoom, `prefers-reduced-motion` |

> **TODO (owner):** confirm which of these you actually test with, and edit this table.

Other combinations (for example NVDA, JAWS, Firefox, or Windows High Contrast) are not routinely tested. Reports from them are welcome.

## How accessibility is built

- **Component library:** [Material UI (MUI)](https://mui.com/) components are preferred over custom widgets. They provide keyboard support, ARIA roles for complex widgets, and focus management.
- **Semantic structure:** Landmarks, a single `h1` per route, and a "Skip to main content" link targeting `#main-content`.
- **Language:** `<html lang="en">` is set.
- **Theme tokens:** Colors come from the MUI theme palette, not hard-coded values.
- **Motion:** Animations should respect `prefers-reduced-motion` (currently handled in chart components; not yet audited site-wide).

### What MUI does and does not cover

MUI's own [accessibility conformance report](https://mui.com/material-ui/getting-started/accessibility/) is a self-assessed draft with partial component coverage. It notes that an app built with MUI is not automatically accessible. Gaps it lists, and how this project handles them:

| MUI gap | Project response |
| ------- | ---------------- |
| Default focus indicator may have low contrast | Verify focus visibility manually; use the theme `focusVisible` option where needed |
| Some default palette colors fall short on contrast | Check contrast in light and dark themes; override palette entries |
| Selected `ToggleButton` state can rely on color alone | Add a non-color cue such as an icon |
| Dynamic status (loading, errors) is not announced | Use `role="status"` / `role="alert"` or MUI `Alert` |
| Indeterminate progress cannot be paused | Show it only while work is in progress |

The developer is responsible for page-level concerns: headings, landmarks, page titles, skip links, alt text, accessible names on icon-only buttons, and form error messaging.

## Testing

Automated checks catch only part of the issues. They supplement, and do not replace, manual testing.

| Check | Where it runs |
| ----- | ------------- |
| `eslint-plugin-jsx-a11y` | `npm run lint`, CI |
| `jest-axe` component tests | `npm run test:no-watch`, CI |
| Hydration-aware axe scan across routes (`scripts/a11y-live-scan.mjs`) | `npm run a11y:live-scan`, CI |
| [GitHub Accessibility Scanner](https://github.com/github/accessibility-scanner) (axe and alt-text scans on the live site) | CI |
| Lighthouse CI (`lighthouserc.json`) | `npm run lhci`, CI |

Manual checks before shipping UI changes:

- Tab through the page: visible focus, logical order, no keyboard traps
- VoiceOver pass on changed views
- 200% zoom and text-spacing overrides: no clipped or hidden content
- Light and dark theme contrast
- Reduced-motion setting enabled

## Known limitations

| Area | Limitation | Workaround | Tracking |
| ---- | ---------- | ---------- | -------- |
| Charts | Visual charts may offer less detail than the underlying data | Use the adjacent table or text summary where provided | Use the `accessibility` label |
| Games | Some games rely on drag, hover, or timing | Use keyboard controls or alternate buttons where provided | Use the `accessibility` label |
| Screen readers | Only VoiceOver is routinely tested | Report issues with other tools | Use the `accessibility` label |

> Update this table as audits find real issues. Link each row to its GitHub issue.

## Contributing accessible changes

Before opening a pull request that changes UI:

- Run `npm run verify`.
- Use semantic HTML and MUI components first; add ARIA only when no native option exists.
- Give icon-only and custom clickable controls an accessible name.
- Use `theme.palette.*` tokens, not hard-coded colors.
- Pair color-coded states with text or an icon.
- Keep or restore visible focus styles; never use `outline: none` without a replacement.
- Respect `prefers-reduced-motion`.
- Add or update `jest-axe` assertions for new components.

Coding agents follow the same rules. See the `a11y-checklist` skill in `.claude/skills/` and [AGENTS.md](AGENTS.md).

## Standards

- **Project target:** [WCAG 2.2](https://www.w3.org/TR/WCAG22/) Level AA
- **Legal references** (tracked separately; verify current versions): ADA Title II (WCAG 2.1 AA), Section 508 (WCAG 2.0 AA), EU EN 301 549

## Ownership

Maintained by [@kennethbigler](https://github.com/kennethbigler). Review this file after audits, major UI changes, or at least once a year.
