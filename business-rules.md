# DukaanLink — Business Rules, RBAC & State Machines

> **Status:** Authoritative Domain Specification  
> **Enforcement Principle:** Every permission, MOQ threshold, price calculation, inventory deduction, and state transition is enforced on the **server** (`apps/api`). Frontend checks exist solely for UX guidance.

---

## 1. Role-Based Access Control (RBAC)

Three roles exist on the platform: `retailer`, `wholesaler`, and `super_admin`.

- Public registration (`POST /api/auth/register`) permits only `retailer` and `wholesaler`.
- `super_admin` accounts are provisioned strictly via secure server-side bootstrap script or another `super_admin` (never via public API).
- Every authenticated request checks:
  1. Valid signed JWT & active session.
  2. `user.isActive === true`.
  3. `user.marketCode === activeMarket.marketCode` (except cross-market super_admin diagnostics if ever enabled).
  4. Explicit permission match for the requested action and resource ownership (`retailerId` or `wholesalerId`).

### Permission Matrix

| Domain / Capability | `retailer` | `wholesaler` | `super_admin` |
| :--- | :---: | :---: | :---: |
| View public pages & active market config | Yes | Yes | Yes |
| Register (`retailer` / `wholesaler`) | Public | Public | Blocked on public route |
| Update own business profile & locale | Yes | Yes | Yes |
| Browse approved wholesale offers & compare prices | Yes | Read-only (own) | Full read |
| Manage cart & initiate checkout | Yes | No | No |
| View & track own purchase orders | Yes (own) | No | Full read |
| Create/edit wholesale offers, price, MOQ & stock | No | Yes (verified only for publishing) | Moderate / suspend |
| Advance fulfillment status (`packed`, `dispatched`, `delivered`) | No | Yes (own confirmed orders) | Override with audit log |
| Confirm delivery receipt / raise order complaint | Yes (own orders) | Respond to own complaints | Resolve / dismiss |
| Approve / reject wholesaler verification | No | No | Yes |
| Approve / reject product & offer moderation | No | No | Yes |
| Manage categories & canonical products | No | Propose new SKU (pending) | Full CRUD |
| Suspend/reactivate retailer or wholesaler accounts | No | No | Yes |
| View/manage subscriptions & commission records | No | View own statements | Full management |

---

## 2. Core Commercial & Market Rules

1. **Single Configurable Market Scope**: All users, offers, carts, and orders are bound to the active external `marketCode`. Delivery addresses must select a valid `zoneCode` from the active market configuration.
2. **Wholesaler Verification Gate**:
   - New wholesalers register with `verificationStatus = 'pending'`.
   - Unverified wholesalers **cannot** have live offers visible to retailers and **cannot** receive orders.
   - Only `super_admin` can transition `pending → verified` or `pending → rejected` (with mandatory `rejectionReason` on rejection).
3. **Catalogue Moderation Gate**:
   - Wholesale offers created by verified wholesalers default to `moderationStatus = 'pending'` (or require re-moderation if core product identity changes).
   - Retailers only see offers where `isActive = true`, `moderationStatus = 'approved'`, wholesaler `verificationStatus = 'verified'`, and `availableQty >= moq`.
4. **MOQ & Pricing Integrity**:
   - Every cart line item and checkout item must satisfy `quantity >= offer.moq`.
   - Order totals are **recomputed server-side** from live `WholesaleOffer.wholesalePrice` at checkout initiation and frozen as immutable line-item snapshots on the `Order`.
5. **Order Confirmation Rule (aligned with the project proposal MVP)**:
   - **Default — pay on delivery (`ONLINE_PAYMENTS_ENABLED` unset):** no payment gateway at checkout. The order is created as `pending` with `paymentStatus = 'pay_on_delivery'`, stock is reserved, and the ordered items leave the cart. The owning wholesaler **accepts** (`pending → confirmed`, reserved stock is committed) or **rejects** (`pending → rejected`, reserved stock is released). Unanswered orders expire after `PENDING_ORDER_TTL_HOURS` (default 48) and release their stock.
   - **Optional — online payment (`ONLINE_PAYMENTS_ENABLED=true`):** the order is created as `awaiting_payment` and is confirmed only on the server when the gateway webhook (or server-to-server verification) is cryptographically verified as `succeeded`; never on a client redirect. A wholesaler can never confirm an `awaiting_payment` order.

---

## 3. State Machines

### 3.1 Payment Transaction State Machine

```mermaid
stateDiagram-v2
    [*] --> initiated: Checkout created
    initiated --> pending_gateway: Gateway session issued
    pending_gateway --> verified_paid: Signed webhook verified (idempotent)
    pending_gateway --> failed: Gateway failure / decline
    pending_gateway --> expired: Reservation TTL elapsed
    verified_paid --> refund_pending: Post-payment cancellation approved
    refund_pending --> refunded: Gateway refund confirmed
```

**Invariants:**
- Webhook processing is **idempotent** on `(gatewayProvider, gatewayEventId)`. Duplicate webhooks return `200 OK` without re-triggering stock commits or notifications.
- `verified_paid` requires verified cryptographic signature + exact `amount` and `currency` match against `CheckoutSession`.

### 3.2 Inventory & Reservation State Machine

Available stock is always computed as:  
`availableQty = stockQty - reservedQty` (enforced with atomic conditional MongoDB updates so `reservedQty <= stockQty` and `availableQty >= 0` at all times).

```mermaid
stateDiagram-v2
    [*] --> active: Atomic reserve at checkout (reservedQty += qty)
    active --> committed: Payment verified_paid (stockQty -= qty, reservedQty -= qty)
    active --> released: Payment failed or user cancels (reservedQty -= qty)
    active --> expired: Hold TTL elapsed (reservedQty -= qty)
```

**Invariants:**
- No overselling: reservation uses an atomic query (`{ _id: offerId, $expr: { $gte: [{ $subtract: ['$stockQty', '$reservedQty'] }, qty] } }`) inside a MongoDB session/transaction.
- If a wholesaler reduces `stockQty`, it cannot be lowered below current `reservedQty`.
- A background expiry job releases `active` reservations whose `expiresAt < now`.

### 3.3 Order Lifecycle State Machine

```mermaid
stateDiagram-v2
    [*] --> pending: Order placed (default, pay on delivery) & stock reserved
    pending --> confirmed: Wholesaler accepts (stock committed)
    pending --> rejected: Wholesaler rejects (stock released)
    pending --> expired: No answer within PENDING_ORDER_TTL_HOURS
    [*] --> awaiting_payment: Online-payment mode: checkout created & stock reserved
    awaiting_payment --> confirmed: Instant on Payment verified_paid
    awaiting_payment --> payment_failed: Payment failed
    awaiting_payment --> expired: Payment TTL expired
    confirmed --> packing: Wholesaler begins packing
    packing --> dispatched: Wholesaler dispatches stock
    dispatched --> delivered: Delivery completed / confirmed
    confirmed --> cancelled: Cancellation (policy-gated, triggers refund)
```

**Invariants:**
- **Accept / reject** is an atomic claim on `orderStatus = 'pending'` (and an unexpired reservation), so double clicks or a race with the expiry job never commit or release stock twice.
- **Online-payment confirmation:** Transition `awaiting_payment → confirmed` happens together with `PaymentTransaction → verified_paid` and `InventoryReservation → committed`.
- Wholesalers see `pending` orders (to decide) and accepted ones; never unpaid `awaiting_payment` checkouts.
- Every transition appends `{ from, to, actorId, actorRole, timestamp, note }` to `order.statusHistory`.
- `delivered`, `cancelled`, `rejected`, `payment_failed`, and `expired` are terminal states.
- Every order has a printable order summary (`/orders/:id/invoice`) built from the frozen line items.

---

## 4. Open Business Decisions Pending Confirmation

- **Reservation TTL duration** (e.g., 15 minutes vs. 30 minutes) before `awaiting_payment` orders expire.
- **Single-wholesaler vs. multi-wholesaler checkout** (one payment intent splitting into multiple wholesaler orders vs. per-wholesaler checkout).
- **Post-payment cancellation window & refund rules** (whether retailers can self-cancel before `packing`, and whether stock automatically restocks on cancellation).
- **Partial fulfillment / short-delivery handling** when a wholesaler cannot fulfill 100% of a confirmed line item.
- **Commission & subscription fee formulas** (percentage vs. flat fee, invoicing cadence).
