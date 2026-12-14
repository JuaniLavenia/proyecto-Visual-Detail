# Redesign: "Showroom nocturno" (proposal A)

**Locator**: odd/tasks/redesign-showroom.md (front repo). Branch `feat/redesign-showroom` from local `main` (8da5c6a; fetch failed offline). Delivery: `single-pr` (user). Runner: none (no test runner) → `pnpm build` + grep checks + browser QA.
Design reference: canvas https://claude.ai/artifact/Vnu8WfRv8C9JF7rnvGUiue (artboard "Propuesta A — Showroom nocturno").

## Specs
- S1 Apply proposal A to the whole site: "Todo el sitio (Recommended)" = "Tienda pública + admin + modo ventas (POS). Tokens semánticos en @theme y migración de todas las pantallas. PR grande pero sitio coherente."
- S2 Palette (from the proposal's style tile): `#0B0D10` background, `#14171C` surface, `#23272E` border, `#F3F4F6` text, `#F5B800` accent; muted text `#9AA1AC`; raised surface `#1B1F25`; strong border `#3A3F48`. Defined once as semantic tokens in `@theme`; the unused legacy tokens (`primary`, `secondary`, `accent` navy, `highlight #e94560`) and the Header.css `:root` variables (`--color-l1 #fff004`, `--color-l2 #00b3f5`, `--color-bg`) are removed.
- S3 Type: "Space Grotesk 700" for headings, "Inter 400 / 500 / 600 para textos y UI"; replaces Rubik (only weight 300 was loaded).
- S4 Rules from the proposal: "Amarillo solo para la acción principal y el foco. Radios: 8 controles · 12 cards · 16 media. Stock en verde / gris, nunca rojo para contadores." Revised by L14–L15: solid yellow fill stays reserved for the primary action; yellow as a detail (icon tints `bg-accent/10 text-accent`, short section underline, secondary text links, hover borders `accent/40`, current menu item icon) is allowed, about 2–3 detail kinds per screen.
- S5 Header as in the mock: logo, nav, search, favorites + cart buttons with count badges anchored to their button (no magic `right: 127px` offsets), keeping the current compact-on-scroll and mobile behaviour.
- S6 No behaviour change: same routes, handlers, accessibility labels and responsive layouts; only styling. Status colours stay distinguishable (success green, warning accent/amber, danger red only for errors/destructive actions).

## Tasks
| ID | Specs | Route | Status | Commit |
|---|---|---|---|---|
| T1 Foundation: tokens, fonts, base (index.css, index.html, Home swiper/scrollbar) | S2 S3 S4 | inline | done (build ok) | 4ddf263 |
| T2 Header + Footer (Header.css → tokens/Tailwind, badges) | S2 S4 S5 S6 | inline | done (build ok) | e89c089 |
| T3 Shared: ProductCard, ProductDetailContent, CategoryBtn, common/* | S2 S4 S6 | inline | done (build ok) | bf4ef9a |
| T4 Store pages: Home, Products, ProductDetail, Cart(+fields), Favorites, Auth, Profile, Contact, Location | S1 S2 S4 S6 | delegated (writer trigger a: parallel) | done (build ok) | aaee3a5 |
| T5 Admin pages | S1 S2 S4 S6 | delegated (writer trigger a: parallel) | done (build ok) | b70c509 |
| T6 POS pages (+ print ticket untouched) | S1 S2 S4 S6 | delegated (writer trigger a: parallel) | done (build ok) | 4f2a4a1 |
| Q1 Build + leftover grep + browser QA of key pages | all | inline | done (POS and phone width checked by the user) | 3ae100a, 0c6aaf5 |

## Log
- L1 (2026-12-14, user): "uff muy buenos! me gusta mucho la propuesta A, creo que vamos a ir con esa. Empezamos en una rama nueva partiendo de main? haremos un solo PR"
- L2 (2026-12-14, user, scope question): "Todo el sitio (Recommended)".
- L3 Analysis (diagnosis artboard): 3 coexisting palettes; Rubik 300 only; yellow used for every role; red for counters; ProductCard navy gradient; header magic offsets; mixed radii; body `text-gray-900` on `bg-gray-950`. ~40 JSX files carry hard-coded gray/yellow/red/blue/green classes; admin files are the heaviest.
- L4 Route note: T4–T6 may run as parallel writers (disjoint dirs, each several files) after T1 lands; decided when T3 closes.
- L5 (2026-12-14, user): "por las dudas estas usando la skill modern-web-guidance?" → it was not loaded; loaded and applied from here on. Base gains `color-scheme: dark`, `accent-color`, `::selection`, standard `scrollbar-color` (thumb `#5c636e`, ≥3:1) with `@supports not` WebKit fallback, `font-size-adjust: from-font` (guides: browser-ui-theming, customize-scrollbar-color-and-thickness, visually-stable-font-fallbacks).
- L6 Finding: `Header.css` was imported nowhere (dead since the Tailwind header); the "magic offsets" in L3 never applied. File removed. S5 badges now anchor to their buttons in Header.jsx.
- L7 Build warning `button&` nested rule comes from `swiper/modules/pagination.css` (dependency), not from this change.
- L8 T3: class migration uses a sed codemod (kept in the session scratchpad; hover/focus variants mapped before plain classes). Semantic pass on top: accent kept only for primary buttons, current page in pagination and focus; active filter chip inverted (fg on canvas); admin quick actions neutral except "Nuevo"; favourite-active and out-of-stock no longer red; ErrorBoundary was a light card, now dark; toasts/dialog buttons moved to shades with ≥4.5:1 text (blue-600, green-700, red-600, accent with on-accent).
- L9 Route: T4/T5/T6 are independent units with disjoint dirs (src/pages store / admin / Pos), each 10+ files → three parallel writers; parent owns git, src/index.css, the build and the seam check. `.pos-payment` blue accent rule removed from index.css (global accent-color now covers it).
- L10 Seam (parent): writers stayed inside their surfaces; 3 whitespace-only diffs reverted. SweetAlert had three different fixes (gray confirm, accent hex with white text, red) → unified through SweetAlert 11.22 CSS variables on `html:root` (confirm = accent + on-accent text, cancel = line-strong, focus ring accent) and `customClass: { confirmButton: "swal-danger" }` for the 8 destructive confirms; all inline `confirm/cancelButtonColor` and the ACCENT/DANGER constants removed. `pnpm build` ok; legacy-class grep clean except the intentional paper preview in Pos/Ticket.jsx.
- L11 Notable writer decisions to review in QA: admin `Products/index.css` deleted (unused); emoji prefixes removed from Products filter pills (visible label text changed slightly); checkout confirm moved from green to accent; "Cerrar Sesión" no longer red; SalesSummary/Sellers focus outlines accent.
- Next: browser QA (blocked on how to run the app: `.env` is not readable by the agent and the network was offline earlier).
- L12 (2026-12-14, user): "ahi ya levante el back y el front para que revises, estan apuntando a QA: http://localhost:5173/"
- L13 Browser QA (1536px, admin session): Home, Productos, Carrito, Dashboard, Pedidos, Productos admin, Usuarios, Vendedores, Pedidos y envíos, Resumen del día look right; native date picker renders dark. Fixed: Home category tiles without image showed a ghost initial now visible under the title (pre-existing, made visible by text-muted) → removed; header overflowed its container with Inter → desktop nav is icons-only (label kept for screen readers + title tooltip) between lg and xl, labels from xl, search xl:w-48; role pill "Local (modo venta)" wrapped → nowrap. Not checked: `/venta` (only store accounts reach it; agent does not enter passwords) and phone width (the browser window is maximized and cannot be resized).
- L14 (2026-12-14, user): "genial! me gusta como va quedando. Personalmente cre que le hace falta hacer mas detallitos en color amarillo, porque lo veo como todo muy apagado, que opinas? Donde mas lo note fue en el dashboard del admin"
- L15 (2026-12-14, user, on the proposal to apply accent details to the dashboard first and extend if approved): "dale me parece bien"
- L16 Dashboard pilot: KPI icons accent-tinted, "Pedidos Recientes" accent underline, "Ver todos" accent link, quick actions hover border accent/40; header marks the current page (NavLink: raised chip + accent icon; Admin item active on /adm/*). Checked in the browser at 1536px.
- L17 (2026-12-14, user): "me gusta! extendelo a la tienda"
- L18 Store accent details: Home section underlines accent + brand card hover accent/40 + "Ver productos →" accent; product brand in ProductCard and product detail in accent; footer contact icons accent; Cart/Favorites title icons and empty-state tiles accent-tinted; cart coupon/summary icon tile accent-tinted; Contact and Location info icon tiles accent-tinted. Checked in the browser (Home, Productos, Contacto, Carrito). Admin pages other than the dashboard not extended (user asked for the store).
- L19 (2026-12-14, user): "extendelo también al resto del admin"
- L20 Admin accent details: KPI icon tiles accent-tinted in Productos and Usuarios (same as dashboard); form section icons accent in ProductCreate/ProductEdit/Taxonomy; accent underline under section headings in Resumen del día and Pedidos y envíos; WhatsApp link in Pedidos hovers accent. Checked in the browser (Productos, Usuarios, Resumen del día, Crear producto). `pnpm build` ok.
- L21 (2026-12-14, user): "quedo genial, solo falta la parte del perfil y eso"
- L22 Profile + auth accent details: profile tabs active = raised chip with accent border/icon (matches header current item); "Mis Pedidos" / "Información Personal" accent underline; avatar accent-tinted; leftover emoji empty states (📦, 👤) replaced by accent-tinted icons; login/register, forgot and reset password titles get a centered accent underline; forgot-password success icon accent-tinted. Checked in the browser: /perfil (both tabs), /recuperar. Login/register and reset not opened (would need logging out / a reset token).
- L23 (2026-12-14, user): "quedo perfecto! ya revise en mobile y en modo venta, se ve todo bien" → Q1 closed. All tasks done; delivery: single PR (L1), push/PR pending the user's go-ahead.
