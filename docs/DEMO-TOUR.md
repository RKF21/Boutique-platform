# A five-minute tour of Solenne

Use a desktop browser first (the scroll choreography is richest there), then glance at a phone.
Sign in with the one-click buttons on **/sign-in**: *Demo Guest* and *Demo Host Admin*.
If a demo has been used a lot, the owner can reset the sample data with `npm run db:seed`.

## 1. The front door (1 min) `/`

Scroll slowly. Watch for:
- the headline revealing line by line from behind a mask;
- the page **changing colour** as you move through chapters (obsidian, then warm stone, then deep forest), and
  reversing when you scroll back up;
- the **signature collection** pinning in place and gliding sideways through the featured stays, with each photo
  drifting slightly against its frame and a progress line along the bottom.

## 2. Finding a place (1 min) `/stays`

- Switch between *All stays / Boutique hotels / Private villas / Resorts*. The cards **morph to their new positions**
  instead of jumping, and the active pill slides.
- Toggle the grid density at the top right.
- Set dates, guests, price and amenities. The address bar updates, so any filtered view is a shareable link.
  Stays already booked for your dates disappear.

## 3. Booking, safely (1.5 min) `/stays/[any stay]`

- Pick dates and a party size. The itemised price updates live; add an experience and watch it change.
- Choose **Hold these dates**. You get a 15-minute hold, a reference code and a countdown. Confirm it.
- **The party trick:** open a private window, sign in as a different account (create one in ten seconds), and try the
  same dates. It is refused politely. The database guarantees this even if two people click at the same instant
  ([how, in plain terms](BOOKING-SAFETY.md)).

## 4. The guest's view (30 s) `/trips`

Signed in as *Demo Guest*: upcoming and past stays with their full itinerary and status badges, a stay you can
review (it has been completed but not yet reviewed), cancellation on an eligible booking, and a wishlist.

## 5. The operator's view (1 min) `/admin`

Sign out, then sign in as *Demo Host Admin*:
- headline numbers (total revenue, active bookings, occupancy for the next 30 days, total properties);
- the reservations table: search, filter by status, sort, page, and move a booking through confirm, check in and
  complete. Illegal moves are not offered;
- **Stays** and **Experiences** tabs: add or edit through the side panel, or hide an item from guests with one click.
  Hide a stay, then open it in the guest view to see it disappear.

## 6. The details worth noticing

- **Experiences** (`/experiences`): filter the catalogue, then scroll the *One day, composed* route, which draws itself
  as you scroll.
- **Phone**: the header collapses to a menu, the collection becomes a swipeable rail, and the admin tables turn into
  cards. Nothing scrolls sideways by accident.
- **Reduced motion**: with the operating system's "reduce motion" setting on, the choreography switches off and the
  site stays fully usable.
- **Keyboard**: a "Skip to content" link appears on first Tab; tab pills respond to the arrow keys.
