# SIAKAD SMK Tutwuri Handayani — UI Design System

## Product direction
A calm, compact, data-first school administration interface. Keep the existing school identity and workflows. Avoid decorative dashboards, repeated explanatory copy, nested cards, oversized empty panels, and tiny labels.

## Brand tokens
- Navy: #14325C (primary navigation, primary actions, headings and active states)
- Gold: #E8A317 (small accents, selected indicators and key highlights; do not use for large surfaces)
- Canvas: #F7F7F5
- Surface: #FFFFFF
- Ink: #1C1F24
- Muted: #64748B
- Border: #E5E7EB
- Success: #16805D
- Warning: #B7791F
- Danger: #B42318

## Typography
Use Plus Jakarta Sans throughout; tabular numerals for IDs, counts, scores and currency.
- Page title: 20–22px, weight 700
- Section title: 15–16px, weight 650
- Body and table cells: 14px, weight 400–500
- Table headings and field labels: 12–13px, weight 600
- Metadata: 12px minimum; avoid 9–10px text for meaningful information
- Body line-height: 1.45–1.55

## Layout and spacing
- Use a consistent 4px spacing scale: 4, 8, 12, 16, 20, 24, 32.
- Align page headings, filters, tables and action bars to the same content edge.
- Keep one clear page heading and one primary action area.
- Prefer a single content surface over cards nested inside cards.
- Summary pages may use a small number of useful metric panels and charts; do not duplicate sidebar navigation as cards.
- Data-entry and master-data pages should prioritize the table and its toolbar.
- Keep page descriptions and generic helper paragraphs out unless needed to explain a critical action or error.

## Tables
- Use real semantic tables with a visible header row, consistent column alignment and row separators.
- Desktop/tablet: preserve the existing table layout and pagination.
- Phones: keep the table semantic and horizontally scrollable when necessary; do not turn every row into a decorative card.
- Cell text: 14px desktop/tablet, 13px minimum on phones.
- Header: 12–13px, medium/semi-bold, neutral surface.
- Row padding: 10–14px vertically and 12–14px horizontally.
- Keep row actions compact but with clear labels or accessible titles.
- Preserve search, sorting, filters, pagination and export behavior.

## Cards and panels
- Use cards only when grouping related information improves scanning.
- Surface white, 1px neutral border, 8–14px radius, minimal shadow.
- Standard padding 16px; compact panels 12px.
- Avoid oversized radius, heavy shadows, gradients and ornamental icons.

## Controls and interaction
- Desktop controls: 40–44px high.
- Phone controls and touch targets: at least 44px high.
- Primary button: navy fill, white text. Secondary: white surface, neutral border, navy text.
- Gold is an accent, not a second primary button color.
- Keep hover/focus states visible; respect reduced-motion preferences.
- Keep existing role permissions, API behavior, data flow and business rules unchanged during visual work.

## Responsive constraints
- Mobile-only layout adjustments belong under the 640px breakpoint.
- Do not change desktop/tablet structure while fixing phone layouts.
- Prevent horizontal page overflow; allow horizontal scrolling only within table containers.
- Grid items and text containers must be shrinkable (`min-width: 0`) so content adapts to the available width.
- Wrap at natural word boundaries; never force ordinary labels, years, amounts or IDs to split at arbitrary characters.
- Use content-driven grid columns for compact metric groups so they can reflow before labels become cramped.
- Preserve readable controls, navigation labels and table headers on phones.

## Quality bar
A role page is ready when its heading, toolbar, primary content, table/card treatment, typography, empty/loading/error states and responsive behavior follow these rules without changing its data or permissions.
