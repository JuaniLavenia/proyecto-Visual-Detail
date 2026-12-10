# pos-sales

Objective: an in-store sales mode ("modo venta") inside the site, sharing one stock with the web store and ready for more physical stores.
Branch: one branch + PR to `main` per unit, in each repo it touches (user merges). Status: PLANNED, no code yet. Test runner: backend `pnpm test` (node:test + supertest); frontend has none (`pnpm build` + manual check).
Owner-facing explainer (Spanish, non-technical): https://claude.ai/artifact/QBd3WpLugw1DrgiAuAyLaE

## Specs

- **S1** Stock per store. New `Sucursal`, `Inventario { producto, sucursal, cantidad }` and a `MovimientoStock` ledger (sale, reservation, release, adjustment, restock). Migrate today's `Product.stock` into the main sucursal. "si pone otra tienda fisica, esa otra tienda tendra otro stock". The web store and the current store sell from the same stock ("si ambas manejan el mismo stock"): the web is linked to the main sucursal. The product API keeps returning `stock` so the current front does not break.
- **S2** Web orders reserve stock. A `Pedido` reserves stock when created and releases it when cancelled ("que se reserven"). The decrement is atomic (only if enough stock remains) and runs in a transaction; out of stock is reported at checkout. Today web orders never touch stock.
- **S3** Store account and sellers. New role `sucursal` bound to one sucursal, allowed only in the sales mode (no admin access). Sellers are not site users: `Vendedor { nombre, pinHash, sucursales, activo }`, managed by the admin. "cuando comience su jornada, debera ingresar, decir que vendedor es". One seller at a time but they alternate ("atiende un solo vendedor a la vez, pero pueden ser diferentes vendedores"): the active seller is switched with a tap + PIN, and every sale records its seller. PIN hashed with bcrypt, temporary lockout after repeated failures.
- **S4** Sales screen and ticket. "cuando venda, ahi en vivo ingrese los productos y genere una especie de ticket, y luego guardarlo". Separate `Venta` model (not `Pedido`): lines with server-side unit price snapshot, total, payment method, seller, sucursal, optional client. Fixed payment methods for v1: Efectivo, Transferencia, Débito, Crédito, Mercado Pago (pending owner confirmation). Product search by name, tolerant to small typos. Very simple UI for non-technical sellers. Ticket: "por el momento no tienen impresora, pero estaria bueno que si en un futuro pone una le sirva, por ahora mejor mostrarlo en pantalla y mandarlo por WhatsApp" — on-screen ticket, `wa.me` text link (direct to the client's chat when a phone is known), `@media print` 80 mm layout ready. Ticket says it is not a fiscal invoice. No public ticket URL.
- **S5** Clients and prices. "habria que poder elegir si es un cliente ya registrado, asi el sistema diga si es mayorista o no, y dejar la posibilidad de que si es un cliente nuevo, poder registrarlo". No client = consumidor final (minorista price). Client search returns minimal fields (name, phone, role). New clients: name, phone, email, created as full web accounts and invited by email to set their own password ("vamos por la invitacion por mail"), reusing the password-reset flow with a longer-lived link (~7 days). An existing email offers to select that client instead. A client created from the store is always minorista; only the admin promotes to mayorista. Discounts are out of scope ("Lo de los descuentos se podria dejar para mas adelante").
- **S6** Web orders in the sales mode. Pending web orders appear in the sales mode with their age, so they are not forgotten ("que los vendedores o mi amigo esten pendientes y no se olviden de finalizar el pedido, o bien, si lo van a retirar al local, desde alli cerrarlo al pedido"). Closing one records the payment method, marks it Completado and creates a `Venta` linked by `pedidoOrigen` that CONSUMES the existing reservation (never decrements stock twice). The admin can still cancel from the admin orders screen.
- **S7** Deliveries. "si hace envios, y por lo general los hace el mismo, ya sea por pedido web o si le piden personalmente". `Pedido` gets `tipoEntrega` (retiro / envio) chosen at checkout, with the profile address confirmed for envio. A store `Venta` can be "para enviar" (delivery pending → delivered). One "Envíos pendientes" list for both origins. The owner is also a `Vendedor` and can close orders and mark deliveries from the admin on his phone. Shipping cost is undecided ("tal vez si o tal vez no"): optional manual `costoEnvio` (default 0) set when closing; the web checkout shows "Costo de envío a coordinar".
- **S8** Daily summary. "con un resumen del día le alcanza por ahora": total sold, by payment method, by seller, and web orders closed that day, per sucursal and date. No cash counting / open-close of the register in v1.

Out of v1: discounts, barcode reader (products have no SKU/barcode), cash counting, offline sales, auto-expiring reservations, fiscal invoicing (AFIP/ARCA).

## Tasks

| ID | Specs | Repos | Route | Risk | Status |
|---|---|---|---|---|---|
| U1 | S1 | back | inline | item 1 (migrates stored stock data): dry-run, backup, independent verifier | pending |
| U2 | S2 | back + front | inline | item 4 (concurrent decrement): atomic conditional update in a transaction, independent verifier | pending |
| U3 | S3 | back + front | inline | item 2 (new role, PIN auth) | pending |
| U4 | S4 | back + front | inline | — | pending |
| U5 | S5 | back + front | inline | item 2 (store account must never create/promote mayorista) | pending |
| U6 | S6 | back + front | inline | item 4 (reservation consumed once) | pending |
| U7 | S7 | back + front | inline | — | pending |
| U8 | S8 | back + front | inline | — | pending |

Delivery: one branch + PR to main per unit, merged before the next one (stacked-to-main).

## Log

- **L1** (2026-12-09) User request: "Necesito planificar y analizar diferentes opciones: mi amigo, el dueño del negocio de esta pagina, me pregunta si se puede hacer un pequeño sistema dentro de la misma pagina, tipo que sea un apartado diferente, donde el ingrese en una especie de modo "venta", y pueda generar los pedidos que le compran en la tienda fisica. Yo me imagino que cuando comience su jornada, debera ingresar, decir que vendedor es, y cuando venda, ahi en vivo ingrese los productos y genere una especie de ticket, y luego guardarlo. Que sea un sistema que se pueda expandir en un futuro, por ejemplo si pone otra tienda fisica, esa otra tienda tendra otro stock. Analizalo y dame opciones y propuestas, charlemos jaja"
- **L2** Finding: `Product.stock` is a single number; web orders (`Pedido`) never decrement it; it only feeds the admin low/no-stock stats. Products have no SKU/barcode.
- **L3** (2026-12-09) "genial, si ambas manejan el mismo stock".
- **L4** (2026-12-09) "bien si, que se reserven y yo creo que una mejor opcion seria que las ventas web se regitren en este nuevo sistema, cosa que los vendedores o mi amigo esten pendientes y no se olviden de finalizar el pedido, o bien, si lo van a retirar al local, desde alli cerrarlo al pedido."
- **L5** (2026-12-09) PIN on the store device accepted: "perfecto, si, me cierra lo del PIN".
- **L6** (2026-12-09) Store context: "si atiende un solo vendedor a la vez, pero pueden ser diferentes vendedores. Te cuento como es el tema jaja, actualmente su tienda fisica esta en la casa de sus padres, y los vendedores son su padre o su hermano, hay una sola compu donde se fijan el precio nada mas, y los productos estan detras del mostrador, exhibidos." => daily register per sucursal with switchable seller, not one shift per seller; keep v1 very simple.
- **L7** (2026-12-09) "si con un resumen del día le alcanza por ahora, ya con eso el hara los controles necesarios."
- **L8** (2026-12-10) Ticket: no printer yet; screen + WhatsApp, print-ready for later.
- **L9** (2026-12-10) Clients: registered client decides the price; new clients registered from the store; discounts later. Then "si vamos por la invitacion por mail, asi dejen su correo y se termine de registrar y de paso lo invitemos a usar la tienda online".
- **L10** (2026-12-10) Deliveries: the owner ships web and in-person orders himself; shipping cost undecided ("mmmm ahi ya no se jaja, tal vez si o tal vez no").
- **L11** Pending with the owner (not blocking U1): shipping cost policy; payment-method list. Next step: U1 (inventory), backend only.
