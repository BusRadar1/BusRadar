# ADR-006: Frontend layout and styling

* **Status:** Proposed
* **Date:** 2026-12-09
* **Author:** TomaszDylik (frontend)
* **Deciders:** team (to be accepted at the Wednesday meeting)

## Context

The frontend is a single `<app-live-map />` (Angular 22, Leaflet 1.9.4 with a MapLibre base layer, ADR-005). There is no routing (`app.routes.ts` is empty), no layout and no shared styles: `styles.css` only sets the page height, and colours and fonts are written directly in `vehicle-marker.css` and `live-map.css`. The next tasks (#67-#75) add a navigation bar, statistics and rankings screens, a slide-out panel, a line filter and vehicle details, and later login and favorites. Each of them needs the same answers: how the screen is split on a phone and on a desktop, where colours and spacing come from, and how new views relate to the map. This ADR fixes those answers before the first of them is built.

Constraints and facts that drive the decision:

* Most passengers will open the app on a phone, at a stop. The project charter asks for a live map, statistics, rankings and "my trips", and the team agreed to build mobile-first.
* The map is expensive to create: Leaflet plus a MapLibre GL layer loaded with a dynamic `import()` (ADR-005), and about 400 vehicle markers updated every 10 s. Destroying and re-creating it on every navigation would lose the zoom and centre and download the style again.
* Leaflet builds its markers and popups outside Angular templates, so component-scoped styles do not reach them (this is why `vehicle-marker.css` is a global file registered in `angular.json`).
* Leaflet sets its own z-index values inside the map: panes 200-700, controls 800, the control corners 1000.
* Styles are plain CSS, not SCSS. CSS custom properties cannot be used inside `@media` conditions, so a breakpoint cannot be a token.
* `angular.json` budgets: initial bundle 500 kB warning / 1 MB error, and 4 kB warning / 8 kB error for any single component stylesheet. Shared rules therefore belong in global files, not repeated in components.
* The delay colours (on time, late, very late, stale) already exist in `vehicle-marker.css` and the team knows them from the demo.
* `@angular/cdk` is not installed yet. `index.html` has `lang="en"` and a viewport tag without `viewport-fit=cover`.

## Decision

**Mobile-first with one breakpoint at 768 px.** Base styles are written for a 375 px phone. Everything that differs on a larger screen goes into `@media (min-width: 768px)`. Below 768 px is the "phone" layout, from 768 px the "desktop" layout; a tablet in portrait already gets the desktop layout. 768 px is written as a literal in media queries and in TypeScript (`BreakpointObserver`), and a comment in `tokens.css` names it as the only breakpoint.

**Angular CDK and our own CSS, no component library.** We use CDK for behaviour without looks: `a11y` (focus trap and focus return in the panel), `layout` (`BreakpointObserver` for 768 px) and `drag-drop` (dragging the bottom sheet). Everything visible is our CSS built from the tokens. A component library is not used, because the app has a handful of components (a bar, a panel, a list, buttons) and the map needs its own look; Angular Material would bring its theme, density and Material look that we would have to override, and Tailwind would add a build step and a second way of styling next to the global marker CSS that Leaflet needs anyway.

**Design tokens: semantic CSS custom properties in one file.** `src/styles/tokens.css` defines every token on `:root` and is registered in `angular.json` before `styles.css`. Names say what a value is for, not what it looks like: `--color-surface`, not `--white`. There is no palette layer and no project prefix. Components use only tokens; a raw colour or pixel value in a component is a review comment. `styles.css` holds base styles (box-sizing, font, body, focus outline). The categories and first values:

| Category | Tokens | Values |
|---|---|---|
| Colour | `--color-bg`, `--color-surface`, `--color-text`, `--color-text-muted`, `--color-border`, `--color-primary`, `--color-focus` | `--color-bg` is today's map background `rgb(242 243 240)`, `--color-primary` today's dot blue `rgb(0 90 200)`, `--color-text` today's label `rgb(28 28 30)` |
| Delay | `--color-delay-on-time`, `--color-delay-late`, `--color-delay-very-late`, `--color-delay-stale` | today's marker colours: `rgb(30 150 70)`, `rgb(235 150 0)`, `rgb(215 40 40)`, `rgb(140 140 145)` |
| Spacing | `--space-1` ... `--space-8` | a 4 px scale: 4, 8, 12, 16, 24, 32 px (`--space-1`, `-2`, `-3`, `-4`, `-6`, `-8`) |
| Typography | `--font-family`, `--font-size-xs` ... `--font-size-lg`, `--font-weight-regular`, `--font-weight-bold` | `system-ui, sans-serif`; 11, 13, 16, 20 px |
| Radius | `--radius-sm`, `--radius-md`, `--radius-lg`, `--radius-full` | 4, 8, 16 px, 9999 px |
| Shadow | `--shadow-sm`, `--shadow-md` | for the bars and the panel |
| Layer | `--z-view`, `--z-panel`, `--z-nav` | 10, 20, 30 (see the layout below) |
| Size | `--touch-target`, `--nav-height`, `--panel-width` | 44 px; the rest set in #69 and #71 |

The delay colours move from `vehicle-marker.css` to tokens in #67, and the markers must look exactly as before.

**Layout: the map is always mounted, views open on top of it.** The app shell renders the map full screen and a `router-outlet` above it. The route `''` shows only the map. Other routes (`stats`, `rankings`, later the account) are full-screen views with an opaque background placed over the map, below the navigation bar. The map is not destroyed: leaving a view shows the map with the same zoom, centre and vehicles. While a view is open, the map is made `inert` so keyboard and screen-reader users do not land in it. The map container gets `isolation: isolate`, so Leaflet's z-index values (200-1000) stay inside the map and the app layers need only the small `--z-*` values above.

```
Phone (< 768 px)                     Desktop (>= 768 px)

+-----------------------+            +-------------------------------------------+
|                       |            | BusRadar   Mapa  Statystyki  Rankingi     |  top bar
|          map          |            +-------------------------------------------+
|                       |            |                             +-----------+ |
|                       |            |            map              |  panel    | |
+-----------------------+            |                             |  (floats  | |
| panel (bottom sheet)  |            |                             |  over the | |
|  peek or expanded     |            |                             |   map)    | |
+-----------------------+            |                             +-----------+ |
| Mapa  Statystyki  Rank|  bottom    +-------------------------------------------+
+-----------------------+  bar

A view (Statystyki, Rankingi) covers the map area on both layouts; the bars stay visible.
```

**Navigation: a bottom bar on a phone, a top bar on desktop.** The phone bar sits at the bottom, within reach of the thumb, with an icon and a label per item and room for `env(safe-area-inset-bottom)` (which needs `viewport-fit=cover` in `index.html`). From 768 px the same items move to a top bar with the app name. Items: Mapa, Statystyki, Rankingi, and a reserved place for the account that stays empty until login is available. Every tappable element is at least `--touch-target` (44 px) in both directions.

**Panel: one component, a bottom sheet on a phone and a floating card on desktop.** On a phone the panel is a bottom sheet resting on the bottom bar, with two heights, peek (about a third of the screen, the map above stays usable) and expanded (most of the screen, a strip of the map stays visible); it is dragged by its handle and closed by dragging down. On desktop it is a card of `--panel-width` floating over the right side of the map with a margin, so the map keeps its size and Leaflet does not need `invalidateSize()`. On both, it closes with a close button and `Escape`, takes focus when opened and returns it when closed, and its animation respects `prefers-reduced-motion`. It shows one thing at a time and opening new content replaces the old one: vehicle details (#74), the line filter (#73), and later favorites. Navigating to a view closes the panel.

**Icons: inline SVG in our own component.** A small `<app-icon name="...">` component renders the SVG inline, so the icon takes `currentColor` and its size from the text. The drawings are copied from Lucide (ISC licence, kept in a comment next to them) and only the icons we use are added, so there is no new dependency and nothing unused in the bundle.

**Light theme only, ready for dark.** We ship one light theme. Because tokens are semantic, a dark theme later is one `@media (prefers-color-scheme: dark)` block overriding the colour tokens, plus a dark map style.

**Font: `system-ui`.** As today in the markers and the popup: nothing to download, and the native look on Android and iOS.

**Interface language: Polish.** All user-facing texts (navigation, panel, popup, messages) are Polish and written directly in templates, without Angular i18n. Code, identifiers, comments and documentation stay in English, as `CONTRIBUTING.md` requires. `index.html` changes to `lang="pl"`, and the English texts in today's popup become Polish in #74.

## Considered Options

### Styling

#### Option A: Angular CDK and our own CSS with tokens (chosen)

* **Pros:** Only behaviour comes from a library: focus handling, breakpoints and dragging are solved and accessible, while the look is fully ours. CDK is tree-shaken, so only the modules we import are in the bundle. The same tokens style Angular components and the global marker CSS Leaflet needs. No theme to fight.
* **Cons:** Every visible component (bar, panel, list, button) is written by us. Consistency depends on using the tokens, which reviews have to check.

#### Option B: Angular Material

* **Pros:** Ready components (bottom sheet, toolbar, list, chips) with accessibility built in. Official, well documented, follows Angular versions.
* **Cons:** The Material look and theming system, which we would have to override to match the map and the delay colours. Its bottom sheet is a modal dialog, not a sheet that leaves the map usable. A larger bundle and more CSS per component, close to the 4 kB component style budget. Its components do not style Leaflet markers, so a second styling system remains anyway.

#### Option C: Tailwind CSS

* **Pros:** Fast to write, consistent spacing and colours from its config, little CSS shipped after purging.
* **Cons:** A new build step and a new way of writing styles for the whole team. Markers built by Leaflet in TypeScript would need utility classes in strings or stay in plain CSS, so the project would have two styling systems. It gives looks but not behaviour: the panel focus and dragging would still need CDK or our code.

### Breakpoints

* **One at 768 px (chosen):** two layouts to build and test. A tablet in portrait gets the desktop layout, which suits it (enough width for a side panel).
* **Two, at 600 and 1024 px:** a separate tablet layout (bottom bar with a side panel). A third variant of every component to build and test, for a small share of users.
* **One at 1024 px:** a tablet gets the phone layout, so a bottom sheet would stretch across a wide landscape screen.

### Tokens

* **Semantic names in one file (chosen):** one place to read, names explain use, dark mode is one override block.
* **A palette layer under semantic aliases** (`--green-600` -> `--color-delay-on-time`): the standard in large design systems, but twice the tokens for an app with a dozen colours.
* **Semantic names with a `--br-` prefix:** protects against clashes with variables from libraries, but no library we use defines unprefixed `--color-*` or `--space-*`, so it only makes names longer.

### Views and the map

* **Views over a mounted map (chosen):** the map keeps its state and is created once, and views get the whole screen for tables and charts.
* **Views inside the panel:** the map always visible, but statistics tables and rankings do not fit in a bottom sheet.
* **Separate routes that destroy the map:** the simplest routing, but every return to the map creates Leaflet and MapLibre again, loses zoom and centre, and downloads the style again.

### Panel on desktop

* **Floating over the map (chosen):** the map keeps its size, nothing to recalculate, the same component and animation as on a phone, only positioned differently.
* **Docked, narrowing the map:** nothing is covered, but every open and close changes the map size, needs `invalidateSize()` and makes the map jump.

## Consequences

* **Positive:** Every next task has a fixed answer for layout, colours, spacing and language, so tasks #67-#75 can be reviewed against this ADR. The map is created once per visit. Delay colours are defined once and shared by the markers, the panel and later statistics. No component library to upgrade or override.
* **Negative:** We write and maintain our own bar, panel and buttons. One breakpoint means the desktop layout must also work at 768 px width. Without i18n, an English version later means going through every template. Keeping the map mounted under views keeps its polling running in the background, which costs requests while a view is open (it can be paused later if needed).
* **Follow-up:**
  * #67: `src/styles/tokens.css` and base styles, delay colours as tokens, `lang="pl"` and `viewport-fit=cover` in `index.html`.
  * #68: app shell, routing, the map mounted under views, `isolation: isolate` and `inert`.
  * #69: navigation bars and `<app-icon>`.
  * #70: the `stats` and `rankings` views.
  * #71: install `@angular/cdk` (measure the bundle size after it) and build the panel.
  * #73, #74: line filter and vehicle details in the panel; popup texts in Polish.

## References

* Issue [#66](https://github.com/BusRadar1/BusRadar/issues/66): this ADR
* Issues #67-#75: tasks built on this ADR
* [ADR-005](005-map-base-layer.md): the map base layer (Leaflet with a MapLibre GL layer)
* [Angular CDK](https://material.angular.dev/cdk/categories): `a11y`, `layout`, `drag-drop`
* [Lucide icons](https://lucide.dev/license): ISC licence
* [Leaflet CSS](https://github.com/Leaflet/Leaflet/blob/main/dist/leaflet.css): z-index values of panes and controls
