import {
  BENGALURU_CENTER,
  distanceKm,
  getAllHalls,
  getBookings,
  saveBooking,
  saveCustomHall
} from './data.js';
import {
  addDaysToDateStr,
  calculateQuote,
  computeWorkedExample,
  formatDisplayDate,
  formatINR,
  toLocalDateInputValue
} from './pricing.js';
import { mount3DPlan } from './plan3d.js';

const root = document.getElementById('app-root');
let activePlanController = null;

const state = {
  userLocation: BENGALURU_CENTER,
  usingDeviceLocation: false,
  sortBy: 'best', // best | nearest | lowest | largest
  filterDate: '',
  filterGuests: 'any',
  featuredSpaceId: null
};

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function getHashRoute() {
  const raw = window.location.hash.replace(/^#/, '') || '/';
  const [pathPart, queryPart] = raw.split('?');
  const params = new URLSearchParams(queryPart || '');
  return { path: pathPart || '/', params };
}

function navigate(hashPath) {
  window.location.hash = hashPath;
}

function cleanupPlan() {
  if (activePlanController) {
    activePlanController.destroy();
    activePlanController = null;
  }
}

function enrichHall(hall) {
  const dist = distanceKm(
    state.userLocation.lat,
    state.userLocation.lng,
    hall.lat,
    hall.lng
  );
  const minRate = Math.min(...hall.spaces.map((s) => s.ratePerHour));
  const maxCap = Math.max(...hall.spaces.map((s) => s.capacity));
  return { ...hall, distKm: dist, minRate, maxCap };
}

function getFilteredAndSortedHalls() {
  let halls = getAllHalls().map(enrichHall);

  if (state.filterGuests !== 'any') {
    halls = halls.filter((h) => {
      if (state.filterGuests === '100') return h.maxCap >= 50 && h.spaces.some((s) => s.capacity <= 120 || h.maxCap >= 100);
      if (state.filterGuests === '250') return h.maxCap >= 150;
      if (state.filterGuests === '500') return h.maxCap >= 300;
      if (state.filterGuests === '500+') return h.maxCap >= 450;
      return true;
    });
  }

  halls.sort((a, b) => {
    if (state.sortBy === 'nearest') return a.distKm - b.distKm;
    if (state.sortBy === 'lowest') return a.minRate - b.minRate;
    if (state.sortBy === 'largest') return b.maxCap - a.maxCap;
    // best match: rating + proximity
    return b.rating * 10 - b.distKm - (a.rating * 10 - a.distKm);
  });

  return halls;
}

function render3DPlanSection(hall, selectedSpaceId, isDarkSection = true) {
  const activeSpace = hall.spaces.find((s) => s.id === selectedSpaceId) || hall.spaces[0];
  return `
    <div class="plan-shell ${isDarkSection ? '' : 'plan-shell-light'}">
      <div class="plan-header">
        <div>
          <strong style="font-size:1.05rem;">${escapeHtml(hall.name)}</strong>
          <div style="font-size:0.84rem;color:#c7bdb2;">Drag to rotate · Click any space volume to inspect</div>
        </div>
        <div class="space-tabs" id="plan-space-tabs">
          ${hall.spaces
            .map(
              (s) => `
            <button type="button" class="space-tab ${s.id === activeSpace.id ? 'active' : ''}" data-space-id="${escapeHtml(s.id)}">
              ${escapeHtml(s.name)}
            </button>`
            )
            .join('')}
        </div>
      </div>

      <div class="plan-canvas-wrap">
        <canvas class="plan-canvas" id="hall-3d-canvas" aria-label="Interactive 3D floor plan"></canvas>
        <div class="plan-controls">
          <button type="button" class="plan-ctrl-btn" id="plan-zoom-in" title="Zoom in">+</button>
          <button type="button" class="plan-ctrl-btn" id="plan-zoom-out" title="Zoom out">−</button>
          <button type="button" class="plan-ctrl-btn" id="plan-reset" title="Reset view">Reset</button>
        </div>
      </div>

      <div class="plan-selected-bar" id="plan-selected-bar">
        <div>
          <strong id="plan-sel-name">${escapeHtml(activeSpace.name)}</strong>
          <div class="plan-selected-meta" id="plan-sel-meta">
            <span>Up to ${activeSpace.capacity} guests</span>
            <span>${activeSpace.sqft.toLocaleString('en-IN')} sq ft</span>
            <span>Min ${activeSpace.minHours} hrs</span>
            <span><strong>${formatINR(activeSpace.ratePerHour)}/hr</strong></span>
          </div>
        </div>
        <a href="#/halls/${escapeHtml(hall.id)}/book?space=${escapeHtml(activeSpace.id)}" class="btn btn-primary" id="plan-book-cta">
          Book ${escapeHtml(activeSpace.name)}
        </a>
      </div>
    </div>
  `;
}

function attach3DPlanHandlers(hall, initialSpaceId) {
  const canvas = document.getElementById('hall-3d-canvas');
  if (!canvas) return;

  function updateSelectedUI(spaceId) {
    const sp = hall.spaces.find((s) => s.id === spaceId) || hall.spaces[0];
    document.querySelectorAll('#plan-space-tabs .space-tab').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.spaceId === sp.id);
    });
    const nameEl = document.getElementById('plan-sel-name');
    const metaEl = document.getElementById('plan-sel-meta');
    const ctaEl = document.getElementById('plan-book-cta');
    if (nameEl) nameEl.textContent = sp.name;
    if (metaEl) {
      metaEl.innerHTML = `
        <span>Up to ${sp.capacity} guests</span>
        <span>${sp.sqft.toLocaleString('en-IN')} sq ft</span>
        <span>Min ${sp.minHours} hrs</span>
        <span><strong>${formatINR(sp.ratePerHour)}/hr</strong></span>
      `;
    }
    if (ctaEl) {
      ctaEl.href = `#/halls/${hall.id}/book?space=${sp.id}`;
      ctaEl.textContent = `Book ${sp.name}`;
    }
  }

  activePlanController = mount3DPlan({
    canvas,
    spaces: hall.spaces,
    selectedSpaceId: initialSpaceId,
    onSelectSpace: (spaceId) => updateSelectedUI(spaceId)
  });

  document.querySelectorAll('#plan-space-tabs .space-tab').forEach((btn) => {
    btn.addEventListener('click', () => {
      const sid = btn.dataset.spaceId;
      activePlanController.setSelectedSpace(sid);
      updateSelectedUI(sid);
    });
  });

  document.getElementById('plan-zoom-in')?.addEventListener('click', () => activePlanController.zoomIn());
  document.getElementById('plan-zoom-out')?.addEventListener('click', () => activePlanController.zoomOut());
  document.getElementById('plan-reset')?.addEventListener('click', () => activePlanController.resetView());
}

function renderHome() {
  document.title = 'Sabha — Walk the hall in 3D before you book it';
  const today = toLocalDateInputValue();
  const halls = getFilteredAndSortedHalls();
  const allHallsCount = getAllHalls().length;
  const totalSpaces = getAllHalls().reduce((s, h) => s + h.spaces.length, 0);
  const lowestStartingRate = Math.min(...getAllHalls().map((h) => Math.min(...h.spaces.map((sp) => sp.ratePerHour))));
  const featuredHall = halls[0] || enrichHall(getAllHalls()[0]);
  const worked = computeWorkedExample(featuredHall);

  const hasActiveFilter = Boolean(state.filterDate) || state.filterGuests !== 'any';

  root.innerHTML = `
    <section class="hero">
      <div class="container hero-grid">
        <div>
          <div class="eyebrow">Bengaluru Community Halls</div>
          <h1>Walk the hall in 3D before you book it.</h1>
          <p class="hero-sub">
            Inspect individual rooms, courtyards, and halls in an interactive 3D plan. See transparent hourly rates, stackable weekday &amp; early-bird discounts, and send booking requests directly.
          </p>

          <form class="search-bar" id="hero-search-form">
            <div class="search-field">
              <label for="hero-date">Event date</label>
              <input type="date" id="hero-date" min="${today}" value="${escapeHtml(state.filterDate)}" />
            </div>
            <div class="search-field">
              <label for="hero-guests">Guests</label>
              <select id="hero-guests">
                <option value="any" ${state.filterGuests === 'any' ? 'selected' : ''}>Any size</option>
                <option value="100" ${state.filterGuests === '100' ? 'selected' : ''}>Up to 100</option>
                <option value="250" ${state.filterGuests === '250' ? 'selected' : ''}>Up to 250</option>
                <option value="500" ${state.filterGuests === '500' ? 'selected' : ''}>Up to 500</option>
                <option value="500+" ${state.filterGuests === '500+' ? 'selected' : ''}>500+ guests</option>
              </select>
            </div>
            <button type="submit" class="btn btn-primary">Show halls</button>
          </form>

          <div class="hero-stats">
            <span>Rates from ${formatINR(lowestStartingRate)}/hour</span>
            <span>·</span>
            <span>${allHallsCount} halls</span>
            <span>·</span>
            <span>${totalSpaces} bookable spaces</span>
            <span>·</span>
            <span>Works without network</span>
          </div>
        </div>

        <div class="hero-media">
          <img src="${escapeHtml(featuredHall.photo)}" alt="${escapeHtml(featuredHall.name)}" />
          <div class="hero-callout">
            <strong>Live 3D plan</strong>
            <span>Inspect ${featuredHall.spaces.length} spaces inside ${escapeHtml(featuredHall.name)}</span>
          </div>
        </div>
      </div>
    </section>

    <section class="section" id="halls-near-you">
      <div class="container">
        <div class="section-header">
          <div>
            <h2>Halls near you</h2>
            <p class="section-sub">
              Showing ${halls.length} of ${allHallsCount} halls · Distances from ${state.usingDeviceLocation ? 'your current location' : 'Bengaluru city centre'}
            </p>
          </div>
          <div class="toolbar">
            <button type="button" class="btn btn-outline btn-sm" id="use-location-btn">
              ${state.usingDeviceLocation ? 'Location active' : 'Use my location'}
            </button>
            <button type="button" class="pill-btn ${state.sortBy === 'best' ? 'active' : ''}" data-sort="best">Best match</button>
            <button type="button" class="pill-btn ${state.sortBy === 'nearest' ? 'active' : ''}" data-sort="nearest">Nearest</button>
            <button type="button" class="pill-btn ${state.sortBy === 'lowest' ? 'active' : ''}" data-sort="lowest">Lowest rate</button>
            <button type="button" class="pill-btn ${state.sortBy === 'largest' ? 'active' : ''}" data-sort="largest">Largest</button>
            <button type="button" class="btn btn-dark btn-sm" id="open-add-hall">+ Add hall</button>
          </div>
        </div>

        ${
          hasActiveFilter
            ? `<div class="active-filters">
                <span>Active filters:</span>
                ${state.filterDate ? `<span class="filter-chip">Date: ${escapeHtml(formatDisplayDate(state.filterDate))}</span>` : ''}
                ${state.filterGuests !== 'any' ? `<span class="filter-chip">Guests: ${escapeHtml(state.filterGuests)}</span>` : ''}
                <button type="button" class="btn btn-ghost btn-sm" id="clear-filters-btn">Clear filters</button>
              </div>`
            : ''
        }

        ${
          halls.length === 0
            ? `<div class="card">
                <strong>No halls match your current guest filter.</strong>
                <p class="section-sub" style="margin-top:6px;">Try clearing the guest filter to view all ${allHallsCount} halls.</p>
                <button type="button" class="btn btn-primary btn-sm" style="margin-top:12px;" id="empty-clear-filters">Reset filters</button>
              </div>`
            : `<div class="halls-grid">
                ${halls
                  .map(
                    (h) => `
                  <article class="hall-card">
                    <div class="hall-card-media">
                      <img src="${escapeHtml(h.photo)}" alt="${escapeHtml(h.name)}" loading="lazy" />
                      <div class="badge-row">
                        <span class="badge ${h.verifiedOwner ? 'badge-verified' : 'badge-local'}">
                          ${h.verifiedOwner ? 'VERIFIED OWNER' : 'USER-SUBMITTED'}
                        </span>
                        <span class="badge">${h.distKm.toFixed(1)} km away</span>
                      </div>
                    </div>
                    <div class="hall-card-body">
                      <div class="hall-card-top">
                        <div>
                          <h3><a href="#/halls/${escapeHtml(h.id)}">${escapeHtml(h.name)}</a></h3>
                          <div class="hall-loc">${escapeHtml(h.locality)}, ${escapeHtml(h.city)}</div>
                        </div>
                        <div class="hall-rate">
                          <strong>${formatINR(h.minRate)}/hr</strong>
                          <span>starting rate</span>
                        </div>
                      </div>
                      <div class="hall-meta-line">
                        <span>★ ${h.rating.toFixed(1)} (${h.reviewCount})</span>
                        <span>${h.spaces.length} spaces</span>
                        <span>Up to ${h.maxCap} guests</span>
                      </div>
                      <div class="chip-list">
                        ${h.amenities.slice(0, 4).map((a) => `<span class="chip">${escapeHtml(a)}</span>`).join('')}
                      </div>
                      <div class="hall-card-actions">
                        <a href="#/halls/${escapeHtml(h.id)}" class="btn btn-outline btn-sm">Inspect 3D plan</a>
                        <a href="#/halls/${escapeHtml(h.id)}/book" class="btn btn-primary btn-sm">Book a space</a>
                      </div>
                    </div>
                  </article>`
                  )
                  .join('')}
              </div>`
        }
      </div>
    </section>

    <section class="dark-section">
      <div class="container">
        <div class="section-header">
          <div>
            <h2>Interactive 3D plan of the hall</h2>
            <p class="section-sub">Inspect room proportions, capacity, and hourly rates before visiting.</p>
          </div>
          <a href="#/halls/${escapeHtml(featuredHall.id)}" class="btn btn-outline btn-sm" style="background:transparent;color:#fff;border-color:rgba(255,255,255,0.25);">
            Open full hall details
          </a>
        </div>
        ${render3DPlanSection(featuredHall, featuredHall.spaces[0].id, true)}
      </div>
    </section>

    <section class="section">
      <div class="container two-col">
        <div class="card">
          <h2 style="font-family:var(--font-serif);margin-top:0;">Transparent rates &amp; stackable discounts</h2>
          <p class="section-sub">
            Every hall sets clear hourly rates per space. Eligible discounts stack automatically up to a 30% cap.
          </p>
          <div class="discount-list">
            <div class="discount-item">
              <div>
                <strong>Weekday booking (Mon–Thu)</strong>
                <div style="font-size:0.84rem;color:var(--ink-muted);">Lower mid-week rates for meetings, classes, and family events</div>
              </div>
              <span class="discount-pct">Up to ${featuredHall.discounts.weekdayPct}% off</span>
            </div>
            <div class="discount-item">
              <div>
                <strong>Long session (6+ hours)</strong>
                <div style="font-size:0.84rem;color:var(--ink-muted);">Automatic discount for full-day or 6-hour+ bookings</div>
              </div>
              <span class="discount-pct">${featuredHall.discounts.longSessionPct}% off</span>
            </div>
            <div class="discount-item">
              <div>
                <strong>Book ahead (14+ days)</strong>
                <div style="font-size:0.84rem;color:var(--ink-muted);">Reward for confirming dates at least two weeks in advance</div>
              </div>
              <span class="discount-pct">${featuredHall.discounts.bookAheadPct}% off</span>
            </div>
          </div>
        </div>

        <div class="example-card">
          <div class="example-header">
            <div>
              <div style="font-size:0.76rem;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;color:var(--accent);">Worked Example</div>
              <h3 style="font-family:var(--font-serif);margin:4px 0 2px;">${escapeHtml(featuredHall.name)}</h3>
              <div style="font-size:0.86rem;color:var(--ink-muted);">
                ${escapeHtml(worked.space.name)} for 6 hours on a weekday (${formatDisplayDate(worked.dateStr)}), booked 15+ days ahead
              </div>
            </div>
            <span class="badge" style="background:var(--surface-alt);">${escapeHtml(featuredHall.locality)}</span>
          </div>

          <div class="example-row">
            <span>${formatINR(worked.space.ratePerHour)} × 6 hours</span>
            <span>${formatINR(worked.quote.baseTotal)}</span>
          </div>
          ${worked.quote.discountsApplied
            .map(
              (d) => `
            <div class="example-row" style="color:var(--verified);">
              <span>${escapeHtml(d.label)}</span>
              <span>−${d.pct}%</span>
            </div>`
            )
            .join('')}
          <div class="example-row">
            <span>Combined savings (${worked.quote.totalDiscountPct}% capped at 30%)</span>
            <span>−${formatINR(worked.quote.discountAmount)}</span>
          </div>
          <div class="example-row total">
            <span>You pay</span>
            <span>${formatINR(worked.quote.finalTotal)}</span>
          </div>
          <div style="font-size:0.84rem;color:var(--ink-muted);margin-top:6px;">
            30% advance upon owner confirmation: <strong>${formatINR(worked.quote.advanceAmount)}</strong>
          </div>
        </div>
      </div>
    </section>

    <section class="section" id="how-it-works" style="padding-top:12px;">
      <div class="container">
        <div class="section-header">
          <div>
            <h2>How Sabha works</h2>
            <p class="section-sub">From checking distances to receiving your booking code.</p>
          </div>
        </div>
        <div class="steps-grid">
          <div class="step-card">
            <div class="step-num">01</div>
            <h3>Share your location</h3>
            <p>Sort Bengaluru halls by distance, starting rate, or capacity to match your guest count.</p>
          </div>
          <div class="step-card">
            <div class="step-num">02</div>
            <h3>Walk the 3D plan</h3>
            <p>Orbit the hall in 3D to compare Main Halls, Courtyards, and Studio Rooms side by side.</p>
          </div>
          <div class="step-card">
            <div class="step-num">03</div>
            <h3>See your exact quote</h3>
            <p>Pick your date and hours to check slot availability and stackable weekday/early-bird discounts.</p>
          </div>
          <div class="step-card">
            <div class="step-num">04</div>
            <h3>Get the owner's confirmation</h3>
            <p>Receive an instant offline-ready booking code. No online payment until the owner confirms.</p>
          </div>
        </div>
      </div>
    </section>
  `;

  attach3DPlanHandlers(featuredHall, featuredHall.spaces[0].id);

  document.getElementById('hero-search-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    state.filterDate = document.getElementById('hero-date').value;
    state.filterGuests = document.getElementById('hero-guests').value;
    renderHome();
    document.getElementById('halls-near-you')?.scrollIntoView({ behavior: 'smooth' });
  });

  document.querySelectorAll('[data-sort]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.sortBy = btn.dataset.sort;
      renderHome();
    });
  });

  document.getElementById('use-location-btn')?.addEventListener('click', () => {
    if (!navigator.geolocation) {
      alert('Geolocation is not supported in this browser.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        state.userLocation = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        state.usingDeviceLocation = true;
        state.sortBy = 'nearest';
        renderHome();
      },
      () => {
        alert('Could not access device location. Using Bengaluru city centre.');
      }
    );
  });

  const clearFilters = () => {
    state.filterDate = '';
    state.filterGuests = 'any';
    renderHome();
  };
  document.getElementById('clear-filters-btn')?.addEventListener('click', clearFilters);
  document.getElementById('empty-clear-filters')?.addEventListener('click', clearFilters);
  document.getElementById('open-add-hall')?.addEventListener('click', openAddHallModal);
}

function renderHallDetails(hallId) {
  const rawHall = getAllHalls().find((h) => h.id === hallId);
  if (!rawHall) {
    renderNotFound();
    return;
  }
  const hall = enrichHall(rawHall);
  document.title = `${hall.name} — Sabha`;
  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(hall.address)}`;

  root.innerHTML = `
    <section class="section" style="padding-top:28px;">
      <div class="container">
        <a href="#/" class="back-link">&larr; All halls</a>

        <div class="detail-hero">
          <div class="detail-photo">
            <img src="${escapeHtml(hall.photo)}" alt="${escapeHtml(hall.name)}" />
          </div>
          <div class="card">
            <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px;">
              <span class="badge ${hall.verifiedOwner ? 'badge-verified' : 'badge-local'}">
                ${hall.verifiedOwner ? 'VERIFIED OWNER' : 'USER-SUBMITTED'}
              </span>
              <span class="badge" style="background:var(--surface-alt);">${escapeHtml(hall.locality)}</span>
            </div>
            <h1 style="font-family:var(--font-serif);margin:0 0 6px;font-size:1.9rem;">${escapeHtml(hall.name)}</h1>
            <p class="section-sub" style="margin-bottom:14px;">${escapeHtml(hall.address)}</p>

            <div class="hall-meta-line" style="margin-bottom:16px;">
              <span>★ ${hall.rating.toFixed(1)} (${hall.reviewCount} reviews)</span>
              <span>Up to ${hall.maxCap} guests</span>
              <span>${hall.distKm.toFixed(1)} km away</span>
              <span>Open ${escapeHtml(hall.opensAt)}–${escapeHtml(hall.closesAt)}</span>
            </div>

            <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px;padding-top:12px;border-top:1px solid var(--border);">
              <div>
                <div style="font-size:0.78rem;color:var(--ink-muted);">Starting rate</div>
                <strong style="font-size:1.3rem;">${formatINR(hall.minRate)}/hr</strong>
              </div>
              <div style="display:flex;gap:10px;">
                <a href="${mapsUrl}" target="_blank" rel="noopener" class="btn btn-outline btn-sm">Google Maps</a>
                <a href="#/halls/${escapeHtml(hall.id)}/book" class="btn btn-primary">Book a space</a>
              </div>
            </div>
          </div>
        </div>

        <h2 style="font-family:var(--font-serif);margin-bottom:12px;">Interactive 3D floor plan</h2>
        ${render3DPlanSection(hall, hall.spaces[0].id, false)}

        <h2 style="font-family:var(--font-serif);margin:34px 0 14px;">Bookable spaces (${hall.spaces.length})</h2>
        <div class="spaces-grid">
          ${hall.spaces
            .map(
              (s) => `
            <div class="card">
              <h3 style="font-family:var(--font-serif);margin:0 0 4px;">${escapeHtml(s.name)}</h3>
              <div class="hall-meta-line" style="margin-bottom:12px;">
                <span>Up to ${s.capacity} guests</span>
                <span>${s.sqft.toLocaleString('en-IN')} sq ft</span>
                <span>Min ${s.minHours} hrs</span>
              </div>
              <div style="display:flex;justify-content:space-between;align-items:center;">
                <strong>${formatINR(s.ratePerHour)}/hr</strong>
                <a href="#/halls/${escapeHtml(hall.id)}/book?space=${escapeHtml(s.id)}" class="btn btn-primary btn-sm">Book ${escapeHtml(s.name)}</a>
              </div>
            </div>`
            )
            .join('')}
        </div>

        <div class="two-col" style="margin-top:32px;">
          <div class="card">
            <h3 style="font-family:var(--font-serif);margin-top:0;">Amenities</h3>
            <div class="chip-list">
              ${hall.amenities.map((a) => `<span class="chip">${escapeHtml(a)}</span>`).join('')}
            </div>
            <h3 style="font-family:var(--font-serif);margin:20px 0 8px;">Discounts</h3>
            <div class="hall-meta-line">
              <span>Weekday (Mon–Thu): ${hall.discounts.weekdayPct}%</span>
              <span>6h+ session: ${hall.discounts.longSessionPct}%</span>
              <span>14+ days ahead: ${hall.discounts.bookAheadPct}%</span>
            </div>
          </div>

          <div class="card">
            <h3 style="font-family:var(--font-serif);margin-top:0;">Hall owner &amp; desk</h3>
            <p style="margin:0 0 6px;"><strong>${escapeHtml(hall.owner.name)}</strong></p>
            <p style="margin:0 0 4px;color:var(--ink-muted);">Phone: ${escapeHtml(hall.owner.phone)}</p>
            <p style="margin:0;color:var(--ink-muted);">Email: ${escapeHtml(hall.owner.email)}</p>
          </div>
        </div>
      </div>
    </section>
  `;

  attach3DPlanHandlers(hall, hall.spaces[0].id);
}

function renderBookingPage(hallId, params) {
  const hall = getAllHalls().find((h) => h.id === hallId);
  if (!hall) {
    renderNotFound();
    return;
  }
  document.title = `Book ${hall.name} — Sabha`;

  const today = toLocalDateInputValue();
  const defaultDate = state.filterDate || addDaysToDateStr(today, 15);
  let selectedSpaceId = params.get('space') || hall.spaces[0].id;
  if (!hall.spaces.some((s) => s.id === selectedSpaceId)) {
    selectedSpaceId = hall.spaces[0].id;
  }

  root.innerHTML = `
    <section class="section" style="padding-top:28px;">
      <div class="container">
        <a href="#/halls/${escapeHtml(hall.id)}" class="back-link">&larr; Back to ${escapeHtml(hall.name)}</a>
        <h1 style="font-family:var(--font-serif);margin:0 0 6px;">Request a booking</h1>
        <p class="section-sub" style="margin-bottom:22px;">${escapeHtml(hall.name)} · ${escapeHtml(hall.locality)}</p>

        <div class="booking-layout">
          <form class="card" id="booking-form" novalidate>
            <div class="field">
              <span>Choose space</span>
              <select id="book-space" name="spaceId">
                ${hall.spaces
                  .map(
                    (s) => `
                  <option value="${escapeHtml(s.id)}" ${s.id === selectedSpaceId ? 'selected' : ''}>
                    ${escapeHtml(s.name)} (Up to ${s.capacity} guests · ${formatINR(s.ratePerHour)}/hr)
                  </option>`
                  )
                  .join('')}
              </select>
            </div>

            <div class="form-grid-2">
              <label class="field">
                <span>Date *</span>
                <input type="date" id="book-date" name="date" min="${today}" value="${escapeHtml(defaultDate)}" required />
              </label>
              <label class="field">
                <span>Guests *</span>
                <input type="number" id="book-guests" name="guests" min="1" value="80" required />
              </label>
              <label class="field">
                <span>From *</span>
                <input type="time" id="book-from" name="fromTime" value="10:00" required />
              </label>
              <label class="field">
                <span>To *</span>
                <input type="time" id="book-to" name="toTime" value="16:00" required />
              </label>
            </div>

            <div id="slot-status-box"></div>
            <div id="capacity-warning-box"></div>

            <label class="field">
              <span>Event type</span>
              <select name="eventType" id="book-event-type">
                <option>Wedding</option>
                <option>Reception</option>
                <option>Engagement</option>
                <option>Birthday</option>
                <option selected>Meeting</option>
                <option>Class or workshop</option>
                <option>Cultural programme</option>
                <option>Something else</option>
              </select>
            </label>

            <h3 style="font-family:var(--font-serif);margin:18px 0 10px;">Your details</h3>
            <div class="form-grid-2">
              <label class="field">
                <span>Full name *</span>
                <input type="text" name="fullName" id="book-name" required placeholder="Ananya Sharma" />
              </label>
              <label class="field">
                <span>Phone *</span>
                <input type="tel" name="phone" id="book-phone" required placeholder="+91 98450 00000" />
              </label>
            </div>
            <label class="field">
              <span>Email (optional)</span>
              <input type="email" name="email" id="book-email" placeholder="ananya@example.com" />
            </label>
            <label class="field">
              <span>Notes for the hall owner (optional)</span>
              <textarea name="notes" id="book-notes" rows="2" placeholder="Stage setup, chairs, parking needs..."></textarea>
            </label>

            <p class="form-error" id="booking-form-error" hidden></p>
            <button type="submit" class="btn btn-primary" style="width:100%;">Send booking request</button>
            <p style="font-size:0.82rem;color:var(--ink-muted);text-align:center;margin:8px 0 0;">
              No payment now. The owner confirms and collects the advance.
            </p>
          </form>

          <aside class="card quote-sticky" id="quote-card"></aside>
        </div>
      </div>
    </section>
  `;

  function updateLiveQuoteAndChecks() {
    const spaceId = document.getElementById('book-space').value;
    const space = hall.spaces.find((s) => s.id === spaceId) || hall.spaces[0];
    const dateStr = document.getElementById('book-date').value;
    const fromTime = document.getElementById('book-from').value;
    const toTime = document.getElementById('book-to').value;
    const guests = Number(document.getElementById('book-guests').value || 0);

    // Clash check against saved local bookings
    const existing = getBookings().filter(
      (b) =>
        b.hallId === hall.id &&
        b.spaceId === space.id &&
        b.date === dateStr &&
        !(toTime <= b.fromTime || fromTime >= b.toTime)
    );

    const slotBox = document.getElementById('slot-status-box');
    if (existing.length > 0) {
      slotBox.innerHTML = `<div class="alert alert-err">Slot clash: ${escapeHtml(space.name)} already has a request for ${existing[0].fromTime}–${existing[0].toTime}.</div>`;
    } else {
      slotBox.innerHTML = `<div class="alert alert-ok">This space is free for your slot.</div>`;
    }

    const capBox = document.getElementById('capacity-warning-box');
    if (guests > space.capacity) {
      capBox.innerHTML = `<div class="alert alert-warn">Guest count (${guests}) exceeds ${escapeHtml(space.name)}'s capacity (${space.capacity} guests). Consider a larger space.</div>`;
    } else {
      capBox.innerHTML = '';
    }

    const quote = calculateQuote({ space, hall, dateStr, fromTime, toTime });
    const quoteCard = document.getElementById('quote-card');
    quoteCard.innerHTML = `
      <div style="font-size:0.76rem;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;color:var(--accent);">Your quote</div>
      <h3 style="font-family:var(--font-serif);margin:4px 0 2px;">${escapeHtml(space.name)}</h3>
      <div style="font-size:0.88rem;color:var(--ink-muted);margin-bottom:12px;">
        ${escapeHtml(formatDisplayDate(dateStr))} · ${escapeHtml(fromTime)}–${escapeHtml(toTime)} (${quote.hours} hrs)
      </div>

      ${
        quote.hours < space.minHours
          ? `<div class="alert alert-warn">Minimum booking for ${escapeHtml(space.name)} is ${space.minHours} hours.</div>`
          : ''
      }

      <div class="example-row">
        <span>${formatINR(space.ratePerHour)} × ${quote.hours} hrs</span>
        <span>${formatINR(quote.baseTotal)}</span>
      </div>
      ${quote.discountsApplied
        .map(
          (d) => `
        <div class="example-row" style="color:var(--verified);">
          <span>${escapeHtml(d.label)}</span>
          <span>−${d.pct}%</span>
        </div>`
        )
        .join('')}
      ${
        quote.totalDiscountPct > 0
          ? `<div class="example-row">
              <span>Discount (${quote.totalDiscountPct}% total)</span>
              <span>−${formatINR(quote.discountAmount)}</span>
            </div>`
          : ''
      }
      <div class="example-row total">
        <span>Estimated total</span>
        <span>${formatINR(quote.finalTotal)}</span>
      </div>
      <div style="font-size:0.84rem;color:var(--ink-muted);margin-top:6px;">
        30% advance on confirmation: <strong>${formatINR(quote.advanceAmount)}</strong>
      </div>
    `;

    return { space, quote, hasClash: existing.length > 0 };
  }

  ['book-space', 'book-date', 'book-from', 'book-to', 'book-guests'].forEach((id) => {
    document.getElementById(id)?.addEventListener('input', updateLiveQuoteAndChecks);
    document.getElementById(id)?.addEventListener('change', updateLiveQuoteAndChecks);
  });

  updateLiveQuoteAndChecks();

  document.getElementById('booking-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const errEl = document.getElementById('booking-form-error');
    const { space, quote, hasClash } = updateLiveQuoteAndChecks();

    const date = document.getElementById('book-date').value;
    const fromTime = document.getElementById('book-from').value;
    const toTime = document.getElementById('book-to').value;
    const guests = Number(document.getElementById('book-guests').value || 0);
    const fullName = document.getElementById('book-name').value.trim();
    const phone = document.getElementById('book-phone').value.trim();

    if (!date || quote.hours <= 0 || !fullName || !phone) {
      errEl.textContent = 'Please complete date, valid time range, your name, and phone number.';
      errEl.hidden = false;
      return;
    }
    if (quote.hours < space.minHours) {
      errEl.textContent = `${space.name} requires at least ${space.minHours} hours.`;
      errEl.hidden = false;
      return;
    }
    if (hasClash) {
      errEl.textContent = 'Please pick a different time slot to avoid a booking clash.';
      errEl.hidden = false;
      return;
    }

    const code = Math.random().toString(36).substring(2, 12).toUpperCase();
    saveBooking({
      code,
      hallId: hall.id,
      hallName: hall.name,
      spaceId: space.id,
      spaceName: space.name,
      date,
      fromTime,
      toTime,
      guests,
      eventType: document.getElementById('book-event-type').value,
      fullName,
      phone,
      email: document.getElementById('book-email').value.trim(),
      notes: document.getElementById('book-notes').value.trim(),
      total: quote.finalTotal,
      advance: quote.advanceAmount,
      status: 'Pending owner confirmation',
      createdAt: new Date().toISOString()
    });

    navigate(`#/bookings?code=${code}`);
  });
}

function renderBookingsPage(params) {
  document.title = 'My bookings — Sabha';
  const bookings = getBookings();
  const queryCode = (params.get('code') || '').trim().toUpperCase();
  const matched = queryCode ? bookings.find((b) => b.code === queryCode) : null;

  root.innerHTML = `
    <section class="section" style="padding-top:28px;">
      <div class="container">
        <a href="#/" class="back-link">&larr; Find a hall</a>
        <h1 style="font-family:var(--font-serif);margin:0 0 6px;">My bookings</h1>
        <p class="section-sub" style="margin-bottom:22px;">
          Bookings made on this device are kept here, so they open even without a network.
        </p>

        <div class="card" style="margin-bottom:24px;">
          <form id="lookup-form" style="display:flex;flex-wrap:wrap;gap:10px;align-items:flex-end;">
            <label class="field" style="flex:1;min-width:220px;margin-bottom:0;">
              <span>Look up a booking code</span>
              <input type="text" id="lookup-code-input" placeholder="e.g. 7F3K9QW2AB" value="${escapeHtml(queryCode)}" />
            </label>
            <button type="submit" class="btn btn-dark">Find booking</button>
          </form>
          ${
            queryCode && !matched
              ? `<p class="form-error" style="margin-top:10px;margin-bottom:0;">No booking found for that code.</p>`
              : ''
          }
          ${
            matched
              ? `<div class="alert alert-ok" style="margin-top:12px;margin-bottom:0;">
                  Booking <strong>${escapeHtml(matched.code)}</strong> confirmed locally: ${escapeHtml(matched.hallName)} (${escapeHtml(matched.spaceName)}) on ${escapeHtml(formatDisplayDate(matched.date))}.
                </div>`
              : ''
          }
        </div>

        ${
          bookings.length === 0
            ? `<div class="card" style="text-align:center;padding:38px 20px;">
                <h3 style="font-family:var(--font-serif);margin-top:0;">No bookings on this device yet</h3>
                <p class="section-sub" style="margin-bottom:16px;">Explore Bengaluru halls in 3D and send your first booking request.</p>
                <a href="#/" class="btn btn-primary">Find a hall</a>
              </div>`
            : `<div class="spaces-grid">
                ${bookings
                  .map(
                    (b) => `
                  <article class="card">
                    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;">
                      <span class="badge badge-verified">${escapeHtml(b.code)}</span>
                      <span style="font-size:0.78rem;color:var(--ink-muted);">${escapeHtml(b.status)}</span>
                    </div>
                    <h3 style="font-family:var(--font-serif);margin:0 0 4px;">${escapeHtml(b.hallName)}</h3>
                    <div style="font-size:0.9rem;color:var(--ink-muted);margin-bottom:8px;">
                      ${escapeHtml(b.spaceName)} · ${escapeHtml(formatDisplayDate(b.date))} · ${escapeHtml(b.fromTime)}–${escapeHtml(b.toTime)}
                    </div>
                    <div style="display:flex;justify-content:space-between;align-items:center;padding-top:8px;border-top:1px solid var(--border);">
                      <span>${b.guests} guests · ${escapeHtml(b.eventType)}</span>
                      <strong>${formatINR(b.total)}</strong>
                    </div>
                  </article>`
                  )
                  .join('')}
              </div>`
        }
      </div>
    </section>
  `;

  if (params.get('focus') === 'code') {
    document.getElementById('lookup-code-input')?.focus();
  }

  document.getElementById('lookup-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const code = document.getElementById('lookup-code-input').value.trim().toUpperCase();
    navigate(code ? `#/bookings?code=${encodeURIComponent(code)}` : '#/bookings');
  });
}

function renderNotFound() {
  document.title = '404 — Sabha';
  root.innerHTML = `
    <section class="section">
      <div class="container">
        <div class="card" style="text-align:center;padding:48px 20px;">
          <h1 style="font-family:var(--font-serif);margin-top:0;">404 — The page you are looking for does not exist.</h1>
          <p class="section-sub" style="margin-bottom:20px;">The hall or route may have moved.</p>
          <div style="display:flex;justify-content:center;gap:12px;">
            <button type="button" class="btn btn-outline" id="go-back-btn">Go back</button>
            <a href="#/" class="btn btn-primary">Start over</a>
          </div>
        </div>
      </div>
    </section>
  `;
  document.getElementById('go-back-btn')?.addEventListener('click', () => window.history.back());
}

// Add Hall Modal
const modalBackdrop = document.getElementById('add-hall-modal');
function openAddHallModal() {
  modalBackdrop.hidden = false;
}
function closeAddHallModal() {
  modalBackdrop.hidden = true;
}

document.getElementById('close-add-hall')?.addEventListener('click', closeAddHallModal);
document.getElementById('cancel-add-hall')?.addEventListener('click', closeAddHallModal);
modalBackdrop?.addEventListener('click', (e) => {
  if (e.target === modalBackdrop) closeAddHallModal();
});

document.getElementById('add-hall-form')?.addEventListener('submit', (e) => {
  e.preventDefault();
  const fd = new FormData(e.target);
  const errEl = document.getElementById('add-hall-error');

  const name = (fd.get('name') || '').toString().trim();
  const locality = (fd.get('locality') || '').toString().trim();
  const city = (fd.get('city') || '').toString().trim() || 'Bengaluru';
  const rate = Number(fd.get('rate') || 0);
  const maxGuests = Number(fd.get('maxGuests') || 0);
  const ownerName = (fd.get('ownerName') || '').toString().trim();
  const ownerPhone = (fd.get('ownerPhone') || '').toString().trim();
  const address = (fd.get('address') || '').toString().trim();

  if (!name || !locality || !rate || !maxGuests || !ownerName || !ownerPhone || !address) {
    errEl.textContent = 'Please fill in all required fields marked with *.';
    errEl.hidden = false;
    return;
  }

  errEl.hidden = true;
  const id = `${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now().toString(36)}`;
  const amenitiesRaw = (fd.get('amenities') || '').toString();
  const amenities = amenitiesRaw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  saveCustomHall({
    id,
    name,
    locality,
    city,
    address,
    lat: BENGALURU_CENTER.lat + (Math.random() - 0.5) * 0.05,
    lng: BENGALURU_CENTER.lng + (Math.random() - 0.5) * 0.05,
    verifiedOwner: false,
    rating: 4.5,
    reviewCount: 1,
    opensAt: fd.get('opensAt') || '07:00',
    closesAt: fd.get('closesAt') || '22:00',
    photo: (fd.get('photo') || '').toString().trim() || 'https://images.unsplash.com/photo-1519167758481-83f550bb49b3?auto=format&fit=crop&w=1200&q=80',
    amenities: amenities.length ? amenities : ['Main Hall', 'Parking'],
    discounts: {
      weekdayPct: Number(fd.get('weekdayDiscount') || 10),
      longSessionPct: 8,
      bookAheadPct: Number(fd.get('aheadDiscount') || 10)
    },
    owner: { name: ownerName, phone: ownerPhone, email: 'owner@sabha.example' },
    spaces: [
      {
        id: `${id}-main`,
        name: 'Main Hall',
        capacity: maxGuests,
        sqft: maxGuests * 10,
        minHours: 3,
        ratePerHour: rate,
        box: { x: 0, z: 0, w: 2.8, d: 2.2, h: 1.3, color: '#b85032' }
      }
    ]
  });

  e.target.reset();
  closeAddHallModal();
  navigate('#/');
  renderRoute();
});

// Header navigation & mobile menu
const mobileDrawer = document.getElementById('mobile-drawer');
const mobileBtn = document.getElementById('mobile-menu-btn');
mobileBtn?.addEventListener('click', () => {
  const isHidden = mobileDrawer.hidden;
  mobileDrawer.hidden = !isHidden;
  mobileBtn.setAttribute('aria-expanded', String(isHidden));
});

function goToHowItWorks() {
  mobileDrawer.hidden = true;
  const { path } = getHashRoute();
  if (path !== '/') {
    navigate('#/');
    setTimeout(() => {
      document.getElementById('how-it-works')?.scrollIntoView({ behavior: 'smooth' });
    }, 60);
  } else {
    document.getElementById('how-it-works')?.scrollIntoView({ behavior: 'smooth' });
  }
}

document.getElementById('nav-how-it-works')?.addEventListener('click', goToHowItWorks);
document.getElementById('mobile-how-it-works')?.addEventListener('click', goToHowItWorks);

function renderRoute() {
  cleanupPlan();
  mobileDrawer.hidden = true;

  const { path, params } = getHashRoute();
  if (path === '/' || path === '') {
    renderHome();
    return;
  }
  if (path === '/bookings') {
    renderBookingsPage(params);
    return;
  }
  const bookMatch = path.match(/^\/halls\/([^/]+)\/book$/);
  if (bookMatch) {
    renderBookingPage(decodeURIComponent(bookMatch[1]), params);
    return;
  }
  const detailMatch = path.match(/^\/halls\/([^/]+)$/);
  if (detailMatch) {
    renderHallDetails(decodeURIComponent(detailMatch[1]));
    return;
  }
  renderNotFound();
}

window.addEventListener('hashchange', renderRoute);
renderRoute();
