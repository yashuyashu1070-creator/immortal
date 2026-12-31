# Sabha — Bengaluru Community Hall Discovery & 3D Space Booking

An improved, offline-capable static web application for discovering community halls in Bengaluru, inspecting individual spaces in an interactive 3D floor plan, viewing transparent hourly rates with stackable discounts, and submitting booking requests with instant offline booking codes.

## Improvements Over the Initial Base44 Build

1. **Fixed Worked Example Discount Math & Locality Badge**:
   - The worked example on the home page now uses the exact same `calculateQuote()` engine as the booking form, properly applying weekday (Mon–Thu), long-session (6h+), and book-ahead (14+ days) discounts up to the 30% cap.
   - Displays the hall's full locality (e.g., `Jayanagar 4th Block`) rather than truncating the first word of the hall name.
2. **Fixed UTC-to-Local Date Shift Bug**:
   - `parseLocalDate()` parses `YYYY-MM-DD` strings in local time instead of UTC midnight, so selecting `2027-01-25` displays `Mon, 25 Jan 2027` accurately in the live quote card.
3. **Zero-Dependency Interactive 3D Floor Plan**:
   - Custom `<canvas>` 3D perspective renderer (`js/plan3d.js`) with drag-to-orbit, zoom/reset controls, and click-to-select space volumes that works 100% offline.
4. **Cross-Route Navigation & Focus**:
   - **How it works** now works from any route (navigates to `#/` and scrolls smoothly to `#how-it-works`).
   - **Booking code** navigates to `#/bookings?focus=code` and focuses the lookup input.
5. **Form & Filter UX**:
   - Live inline guest capacity warning when guest count exceeds a space's capacity on `/halls/:id/book`.
   - Active filter chips and **Clear filters** action in *Halls near you*.
   - Responsive `auto-fit` grid for hall spaces and a scrollable `+ Add hall` modal labeled clearly as user-submitted local data.

## Project Structure

```text
immortal/
├── index.html       # App shell, navigation, footer, and Add Hall modal
├── css/
│   └── styles.css   # Warm editorial design system & responsive layouts
├── js/
│   ├── app.js       # Hash SPA router, views, and event handlers
│   ├── data.js      # 5 Bengaluru halls (16 spaces) + localStorage persistence
│   ├── plan3d.js    # Interactive 3D canvas floor plan renderer
│   └── pricing.js   # Local date parser & stackable discount engine
└── README.md
```

## Running Locally

Open `index.html` directly in a browser, or serve the folder with any static file server (e.g., VS Code Live Server, `npx serve`, or `python -m http.server`).
