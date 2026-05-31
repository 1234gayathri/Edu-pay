# Universal Fee Management System — Frontend Build Plan

A premium, enterprise-grade SaaS frontend inspired by Stripe / Linear / Notion. Indigo–violet primary, white/slate surfaces, soft shadows, rounded-2xl cards, Inter typography. Fully responsive with a collapsible sidebar on desktop and a slide-in drawer + bottom nav on mobile.

## 1. Design System (foundation)

- Tokens in `index.css` + `tailwind.config.ts`:
  - Primary `#4f46e5` (indigo 600), Secondary `#6366f1`, Accent `#8b5cf6` (violet)
  - Surfaces: `#ffffff` card, `#f8fafc` app bg, slate-200 borders
  - Status: emerald (success), amber (pending), rose (overdue)
  - Radius 0.875rem, soft shadow stack, gradient utility `bg-gradient-primary`
- Font: Inter (300–700) via Google Fonts
- Shadcn primitives extended: Button, Card, Input, Select, Table, Dialog, Sheet, Dropdown, Tabs, Badge, Toast (Sonner), Skeleton, Tooltip, Avatar, Progress
- Motion: `framer-motion` page transitions, card hover lift, animated counters, sidebar collapse
- Charts: `recharts` for area, bar, pie

## 2. App Architecture

```text
src/
  layouts/
    AdminLayout.tsx      // sidebar + topbar + outlet
    StudentLayout.tsx    // simplified nav for student portal
    AuthLayout.tsx       // split-screen with gradient illustration
  components/
    nav/Sidebar.tsx, Topbar.tsx, MobileBottomNav.tsx
    common/StatCard.tsx, SectionHeader.tsx, EmptyState.tsx,
            DataTable.tsx, StatusBadge.tsx, PageTransition.tsx
    charts/RevenueAreaChart.tsx, CollectionBarChart.tsx, FeeBreakdownPie.tsx
    receipts/ReceiptCard.tsx (print-ready)
    fields/FieldBuilder.tsx, FieldPreview.tsx
  pages/
    auth/Login.tsx, Register.tsx, ForgotPassword.tsx
    admin/Dashboard.tsx, Students.tsx, StudentProfile.tsx,
          FeeStructure.tsx, Payments.tsx, CollectPayment.tsx,
          Receipts.tsx, Reports.tsx, CustomFields.tsx,
          Settings.tsx, Notifications.tsx
    student/Dashboard.tsx, Payments.tsx, Receipts.tsx, Profile.tsx
  lib/mockData.ts        // realistic mock students, fees, transactions
  router.tsx
```

Routing with `react-router-dom`:
- `/login`, `/register`, `/forgot`
- `/admin/*` → AdminLayout
- `/student/*` → StudentLayout
- `/` redirects to `/login`

State is local + mock data only (no backend in this pass).

## 3. Pages & Key UI

**Auth (split-screen)** — left gradient panel with illustration + product story; right form card with animated focus rings. Register has logo upload with drag-drop preview.

**Admin Dashboard** — 4 KPI cards (Total Students, Fee Collected, Pending, Monthly Revenue) with delta chips; Revenue area chart (6M); Quick Collect Payment card; Recent Transactions table; Upcoming Dues side panel; Notifications popover.

**Students** — searchable/filterable table, status badges, bulk-upload button, pagination; Student Profile page with avatar, contact, course, custom fields, fee timeline, payment history.

**Fee Structure** — category cards (Tuition / Hostel / Transport / Exam), tabs for Monthly / Semester / Yearly, editable pricing table.

**Collect Payment** — student search, due summary, amount + mode (Cash / UPI / Card / Net Banking), installment toggle, success animation + receipt preview.

**Receipts** — list + premium printable receipt template (logo, student, receipt #, QR placeholder, amounts, signature line).

**Reports** — filters (class, course, date, status), KPI strip, bar + pie charts, data table, Export PDF/Excel buttons.

**Custom Fields Builder** — left palette of field types, drag/drop onto canvas, right config panel, live form preview.

**Settings** — logo + signature upload (drag-drop), institute info form, receipt format, theme toggle.

**Student Portal** — clean dashboard with fee status card, pending balance, payment timeline, download receipt buttons.

## 4. Responsive

- ≥1024px: fixed sidebar 256px + content
- 768–1023: collapsible icon rail
- <768: top app bar + slide-in Sheet menu + fixed bottom nav (Dashboard / Pay / Receipts / Profile); tables become stacked cards

## 5. Technical Details

- New deps: `framer-motion`, `recharts`, `react-router-dom` (verify installed), `lucide-react` (already in shadcn), `sonner`
- All shadcn variants extended via tokens — never raw hex in components
- Mock data file drives every page so the UI feels alive
- Accessibility: semantic landmarks, focus rings, aria-labels on icon buttons
- SEO basics on each public route (title + meta)

## 6. Out of Scope (this pass)

- Real auth / database / payments integration
- PDF/Excel actual file generation (buttons trigger toasts)
- Email/SMS notifications

End state: a polished, navigable, fully-mocked frontend that demos every module convincingly.
