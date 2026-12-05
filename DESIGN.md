# Design

Responsive SaaS. Deep navy chrome, emerald actions, light work surface. shadcn/ui, Lucide, Recharts. Desktop sidebar; below `md`, sidebar becomes a sheet.

## Color

| Token | Hex | Use |
| --- | --- | --- |
| `navy-950` | `#071525` | Sidebar, top bar |
| `navy-900` | `#0B1F3A` | Ink, headings |
| `canvas` | `#F4F7FB` | Page background |
| `surface` | `#FFFFFF` | Cards, dialogs |
| `line` | `#E2E8F0` | Borders, dividers |
| `muted` | `#5C6B7A` | Secondary text |
| `emerald` | `#059669` | Primary button, success, positive chart series |
| `emerald-hover` | `#047857` | Primary hover |
| `danger` | `#B91C1C` | Destructive confirm only |

Navy text on light surfaces. White text on navy. Emerald is for actions and positive values, not large backgrounds.

## Type and shape

- UI font: Geist (Next.js default).
- Page title `text-2xl` semibold navy. Section label `text-sm` medium.
- Radius: shadcn default. Cards: white, `line` border, light shadow.
- Icons: Lucide, 16–20px, current color. One icon per nav item.

## Layout

- Sidebar width `16rem`, navy-950, active item emerald text with a faint emerald wash.
- Content padding `1.5rem`, lists in cards, primary action top-right of the page header.
- Forms: one column on small screens, two columns from `md` when fields are short.
- Tables: horizontal scroll on small screens. Status as text plus a small emerald or muted dot.

## Charts

Recharts on `surface`. Emerald for the main series, `navy-900` at 40% opacity for comparison. Axis and grid use `muted` and `line`. No extra palette.

## Check-in

One purpose screen. Start camera only after consent. Show a clear PIN alternative before capture. Success state only after the server confirms the record. Error and pending states stay on the same screen.
