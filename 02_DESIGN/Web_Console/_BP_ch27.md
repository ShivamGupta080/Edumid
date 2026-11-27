27. Design system essentials
These are the minimum shared tokens and components the design team should define before screen design begins. Values are proposals; the point is that every screen uses tokens, never ad-hoc colours or sizes.
27.1 Foundations
Token group
Specification (proposed)
Colour roles
Primary (navy), Accent (teal), Surface, Surface-alt, Border, Text-primary, Text-secondary; Status: neutral, in-progress, attention, positive, negative, closed. Every text / background pair must meet WCAG AA contrast.
Dark / high-contrast
High-contrast theme for tablet shop-floor use is required; dark mode optional.
Typography
One sans-serif family with Latin and Indic script support. Scale: Display 28, Title 22, Heading 18, Subheading 16, Body 14, Caption 12. Table text 13–14. Mobile body 16.
Spacing
4 px base; 8-point rhythm; page padding 24 desktop, 16 mobile.
Radius and elevation
Radius 4 (inputs), 8 (cards), 16 (sheets); elevation by border first, soft shadow for overlays only.
Iconography
One consistent outline set; every icon-only control has a tooltip / accessible label.
Motion
100–200 ms for state changes; reduced-motion respected; no decorative animation.
27.2 Component inventory
Component
Variants / states to design
Used by
Button
Primary, secondary, tertiary, destructive; sizes S / M / L (L for tablet); loading, disabled-with-reason
All
Inputs
Text, number, phone, email, date, dropdown, multi-select, typeahead, textarea, file; default, focus, error, disabled, read-only-locked
All forms
Status chip
Families in section 4.7; with icon; sizes S / M
All lists
Data table
Dense / comfortable; sticky header; selection; row actions; skeleton; empty
All web roles
Card
KPI tile (with trend), task card, student card, job card, order card
Dashboards, mobile
Tabs and stepper
Record tabs; wizard stepper (vertical on mobile)
Records, wizards
Drawer / dialog / bottom sheet
Quick view, standard confirm, reason, type-to-confirm, approval
All
Banner / toast
Locked, overdue, offline, success, error
All
Timeline
Milestone timeline (customer / parent safe), audit timeline
Order, student, ticket
Photo frame
Square 1:1, with quality overlay and AI status chip
Student, field, proof
Progress
Ring, bar, segmented (Pending / Verified / Locked)
Dashboards, verification
SLA chip
Due in, due today, overdue, breached
Queues
Filter bar and chips
Inline filters, drawer, removable chips
All lists
Composer
Reply / internal note with distinct styling
Tickets, records