import {
  SLOT_MS, emptyData, watchData, watchAdminRole, persistData, seedStations, observeAccount, isOwnerAccount,
  refreshAccount, sendVerification, sendReset, signInAccount, registerAccount, signOutAccount, ensureProfile,
  createManagedAdmin, cancelAdminInvite, revokeAdmin, acceptAdminInvite, deleteStation
} from "./firebase.js?v=9.12";

(() => {
  "use strict";

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const uid = (prefix = "id") => `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  const nowIso = () => new Date().toISOString();
  const escapeHtml = (value = "") => String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
  const normalizeEmail = (value = "") => value.trim().toLowerCase();
  const normalizePhone = (value = "") => value.replace(/[\s-]/g, "").replace(/^\+966/, "").replace(/^0(?=5)/, "");
  const isValidPhone = (phone) => /^5\d{8}$/.test(normalizePhone(phone));
  const isStrongPassword = (password = "") => password.length >= 8 && /[A-Za-z]/.test(password) && /\d/.test(password);
  const icons = {
    bolt: '<svg viewBox="0 0 24 24"><path d="M13 2 4.5 13H11l-1 9 8.5-12H12l1-8Z"/></svg>',
    grid: '<svg viewBox="0 0 24 24"><rect x="3" y="3" width="7" height="7" rx="1.4"/><rect x="14" y="3" width="7" height="7" rx="1.4"/><rect x="3" y="14" width="7" height="7" rx="1.4"/><rect x="14" y="14" width="7" height="7" rx="1.4"/></svg>',
    mail: '<svg viewBox="0 0 24 24"><rect x="2.5" y="4.5" width="19" height="15" rx="3"/><path d="m3 7 9 7 9-7"/></svg>',
    chevron: '<svg viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></svg>',
    theme: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19M5 19l1.4-1.4M17.6 6.4 19 5"/></svg>',
    home: '<svg viewBox="0 0 24 24"><path d="m3 11 9-8 9 8"/><path d="M5 10v10h14V10M9 20v-6h6v6"/></svg>',
    pin: '<svg viewBox="0 0 24 24"><path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/></svg>',
    calendar: '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/></svg>',
    user: '<svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg>',
    users: '<svg viewBox="0 0 24 24"><path d="M16 21a6 6 0 0 0-12 0M10 11a4 4 0 1 0 0-8"/><path d="M18 8a3 3 0 0 1 0 6M20 21a5 5 0 0 0-4-4.58"/></svg>',
    chart: '<svg viewBox="0 0 24 24"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg>',
    charger: '<svg viewBox="0 0 24 24"><rect x="5" y="2" width="11" height="20" rx="2"/><path d="M8 6h5M8 10h5M16 7h2a2 2 0 0 1 2 2v7a2 2 0 0 0 2 2"/></svg>',
    logout: '<svg viewBox="0 0 24 24"><path d="M10 17l5-5-5-5M15 12H3M14 3h5a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-5"/></svg>',
    menu: '<svg viewBox="0 0 24 24"><path d="M4 7h16M4 12h16M4 17h16"/></svg>',
    bell: '<svg viewBox="0 0 24 24"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/></svg>',
    search: '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></svg>',
    plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
    edit: '<svg viewBox="0 0 24 24"><path d="m4 16-1 5 5-1L19 9l-4-4L4 16Z"/><path d="m13 7 4 4"/></svg>',
    trash: '<svg viewBox="0 0 24 24"><path d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14M10 11v6M14 11v6"/></svg>',
    eye: '<svg viewBox="0 0 24 24"><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12Z"/><circle cx="12" cy="12" r="2.5"/></svg>',
    close: '<svg viewBox="0 0 24 24"><path d="m6 6 12 12M18 6 6 18"/></svg>',
    check: '<svg viewBox="0 0 24 24"><path d="m5 12 4 4L19 6"/></svg>',
    clock: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
    download: '<svg viewBox="0 0 24 24"><path d="M12 3v12M7 10l5 5 5-5M4 21h16"/></svg>',
    settings: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .34 1.88l.06.06-2.83 2.83-.06-.06A1.7 1.7 0 0 0 15 19.4a1.7 1.7 0 0 0-1 .6 1.7 1.7 0 0 0-.4 1.1V21h-4v-.1A1.7 1.7 0 0 0 8.6 19.4a1.7 1.7 0 0 0-1.88.34l-.06.06-2.83-2.83.06-.06A1.7 1.7 0 0 0 4.6 15a1.7 1.7 0 0 0-.6-1 1.7 1.7 0 0 0-1.1-.4H3v-4h.1A1.7 1.7 0 0 0 4.6 8.6a1.7 1.7 0 0 0-.34-1.88l-.06-.06 2.83-2.83.06.06A1.7 1.7 0 0 0 9 4.6a1.7 1.7 0 0 0 1-.6 1.7 1.7 0 0 0 .4-1.1V3h4v.1A1.7 1.7 0 0 0 15.4 4.6a1.7 1.7 0 0 0 1.88-.34l.06-.06 2.83 2.83-.06.06A1.7 1.7 0 0 0 19.4 9c.1.4.3.7.6 1 .3.2.7.4 1.1.4h.1v4h-.1a1.7 1.7 0 0 0-1.7.6Z"/></svg>',
    arrow: '<svg viewBox="0 0 24 24"><path d="m9 18 6-6-6-6"/></svg>',
    car: '<svg viewBox="0 0 24 24"><path d="m5 11 2-5h10l2 5M3 14a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3v4H3v-4Z"/><circle cx="7" cy="18" r="2"/><circle cx="17" cy="18" r="2"/></svg>',
    shield: '<svg viewBox="0 0 24 24"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z"/><path d="m9 12 2 2 4-5"/></svg>',
    money: '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="12" cy="12" r="3"/><path d="M7 9H5v2M17 15h2v-2"/></svg>',
    info: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/></svg>',
    lock: '<svg viewBox="0 0 24 24"><rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>'
  };
  const icon = (name, className = "") => `<span class="icon ${className}">${icons[name] || icons.info}</span>`;

  function initialStations() {
    return [
        {
          id: "st_riyadh_front", name: "Riyadh Front", city: "Riyadh", address: "Airport Road, Riyadh Front", lat: 24.8412, lng: 46.7334, status: "active", openHours: "Open 24 hours", amenities: "Cafe, restrooms, Wi-Fi", createdAt: "2026-01-01T00:00:00.000Z",
          chargers: [
            { id: "ch_rf_1", code: "RF-A01", type: "CCS2", power: 150, price: 1.25, status: "available" },
            { id: "ch_rf_2", code: "RF-A02", type: "CCS2", power: 120, price: 1.15, status: "available" },
            { id: "ch_rf_3", code: "RF-B01", type: "Type 2", power: 22, price: 0.75, status: "available" },
            { id: "ch_rf_4", code: "RF-B02", type: "Type 2", power: 22, price: 0.75, status: "available" }
          ]
        },
        {
          id: "st_kafd", name: "King Abdullah Financial District", city: "Riyadh", address: "Al Aqiq District, KAFD", lat: 24.7672, lng: 46.6438, status: "active", openHours: "06:00 - 00:00", amenities: "Restaurants, lounge, security", createdAt: "2026-01-01T00:00:00.000Z",
          chargers: [
            { id: "ch_kf_1", code: "KF-A01", type: "CCS2", power: 180, price: 1.45, status: "available" },
            { id: "ch_kf_2", code: "KF-A02", type: "CHAdeMO", power: 100, price: 1.2, status: "available" },
            { id: "ch_kf_3", code: "KF-B01", type: "Type 2", power: 22, price: 0.8, status: "available" }
          ]
        },
        {
          id: "st_jeddah_corniche", name: "Jeddah Corniche", city: "Jeddah", address: "Corniche Road, Al Shati District", lat: 21.6324, lng: 39.1042, status: "active", openHours: "Open 24 hours", amenities: "Cafe, supermarket, sea view", createdAt: "2026-01-01T00:00:00.000Z",
          chargers: [
            { id: "ch_jc_1", code: "JC-A01", type: "CCS2", power: 150, price: 1.3, status: "available" },
            { id: "ch_jc_2", code: "JC-A02", type: "CCS2", power: 150, price: 1.3, status: "available" },
            { id: "ch_jc_3", code: "JC-B01", type: "Type 2", power: 22, price: 0.7, status: "available" }
          ]
        },
        {
          id: "st_dhahran", name: "Dhahran Mall", city: "Dhahran", address: "Prince Faisal Bin Fahd Road", lat: 26.3054, lng: 50.1692, status: "active", openHours: "09:00 - 23:30", amenities: "Shopping, restaurants, lounge", createdAt: "2026-01-01T00:00:00.000Z",
          chargers: [
            { id: "ch_dm_1", code: "DM-A01", type: "CCS2", power: 120, price: 1.1, status: "available" },
            { id: "ch_dm_2", code: "DM-B01", type: "Type 2", power: 22, price: 0.7, status: "available" }
          ]
        }
    ];
  }

  let db = emptyData();
  let savedData = emptyData();
  let session = null;
  let account = null;
  let connecting = true;
  let accountProblem = "";
  let directAuthAction = false;
  let disconnectData = () => {};
  let disconnectRole = () => {};
  let accountVersion = 0;
  let dataVersion = 0;
  let busy = false;
  let incomingData;
  let snapshotTimer;
  let stationSetupAttempted = false;

  function queueCloudView() {
    clearTimeout(snapshotTimer);
    snapshotTimer = setTimeout(() => {
      if (busy || !incomingData) return;
      db = incomingData;
      incomingData = null;
      savedData = structuredClone(db);
      const user = db.users.find(user => user.id === account?.uid);
      session = user?.status === "active" ? { userId: user.id } : null;
      accountProblem = user?.status === "suspended" ? "This account is suspended. Contact an administrator." : "";
      const hadStationSetup = db.activity.some(entry => ["Initial station data added", "Station added", "Station deleted"].includes(entry.action));
      if (session && user.role === "admin" && !db.stations.length && !hadStationSetup && !stationSetupAttempted) {
        const version = accountVersion;
        stationSetupAttempted = true;
        connecting = true;
        render();
        runAction(async () => {
          try { await seedStations(initialStations(), user.name); }
          finally {
            if (version === accountVersion) {
              connecting = false;
              render();
            }
          }
        });
        return;
      }
      connecting = false;
      render();
      refreshBookingOptions();
      refreshMaintenanceForm();
    }, 35);
  }

  async function runAction(action) {
    if (busy) return;
    busy = true;
    try { await action(); }
    catch (error) { storageError(error); }
    finally {
      busy = false;
      if (incomingData) queueCloudView();
    }
  }

  async function selectAccount(user) {
    const version = ++accountVersion;
    disconnectData();
    disconnectRole();
    closeModal();
    stationSetupAttempted = false;
    incomingData = null;
    account = user;
    session = null;
    accountProblem = "";
    db = emptyData();
    savedData = emptyData();
    connecting = Boolean(user?.emailVerified);
    render();
    if (!connecting) return;
    try {
      const profile = await ensureProfile(user);
      if (version !== accountVersion) return;
      if (profile.status === "suspended") {
        accountProblem = "This account is suspended. Contact an administrator.";
        connecting = false;
        render();
        return;
      }
      let previousRole;
      disconnectRole = watchAdminRole(user, admin => {
        if (version !== accountVersion || previousRole === admin) return;
        const snapshotVersion = ++dataVersion;
        const revoked = previousRole === true && !admin;
        previousRole = admin;
        disconnectData();
        if (revoked) closeModal();
        incomingData = null;
        db = emptyData();
        savedData = emptyData();
        session = null;
        accountProblem = "";
        connecting = true;
        if (revoked) location.hash = "dashboard";
        render();
        disconnectData = watchData(user, admin, next => {
          if (version !== accountVersion || snapshotVersion !== dataVersion) return;
          incomingData = next;
          queueCloudView();
        }, error => {
          if (version === accountVersion && snapshotVersion === dataVersion) showAccountLoadError(error);
        });
      }, error => { if (version === accountVersion) showAccountLoadError(error); });
    } catch (error) {
      if (version === accountVersion) showAccountLoadError(error);
    }
  }

  function showAccountLoadError(error) {
    disconnectData();
    closeModal();
    incomingData = null;
    db = emptyData();
    savedData = emptyData();
    session = null;
    accountProblem = "Could not load Firestore data. Check the published rules and your connection.";
    connecting = false;
    console.error("ChargeSpot Firestore", error);
    render();
  }

  const ui = { bookingTab: "upcoming", menuOpen: false, stationFilters: {}, chartDays:7, filtersOpen: false, stationView: "map", position: null, report: { period: "month" } };
  let streetMap = null;
  let streetMapView = null;
  let chargingTicker = null;
  let lastBookingClock = 0;
  let lastRenderedRoute;

  const getUser = (id) => db.users.find((user) => user.id === id);
  const currentUser = () => getUser(session?.userId);
  const isDriverProfile = user => user?.role === "driver" && user.accountType !== "admin";
  const getStation = (id) => db.stations.find((station) => station.id === id);
  const getCharger = (station, id) => station?.chargers.find((charger) => charger.id === id);
  const stationStatus = station => station.status === "active" && station.chargers.length && station.chargers.every(charger => charger.status === "broken")
    ? "inactive" : station.status;
  const stationIsActive = station => Boolean(station && stationStatus(station) === "active");
  async function save() {
    const version = accountVersion;
    const access = dataVersion;
    const next = structuredClone(db);
    await persistData(savedData, next);
    if (version !== accountVersion || access !== dataVersion) throw new Error("Account changed while saving");
    savedData = next;
  }
  const bookingStart = (booking) => +new Date(booking.start);
  const bookingEnd = (booking) => +new Date(booking.start) + Number(booking.duration || 0) * 60000;
  const bookingIsReserved = (booking) => ["confirmed", "pending"].includes(booking.status);
  const bookingBlocksSlot = (booking) => booking.status === "charging" || bookingIsReserved(booking);
  const bookingIsLive = (booking) => bookingBlocksSlot(booking) && bookingEnd(booking) > Date.now();
  const bookingCanCancel = (booking, now = Date.now()) => bookingIsReserved(booking) && bookingStart(booking) > now;
  const bookingCanStart = (booking) => bookingIsReserved(booking) && bookingStart(booking) <= Date.now() && bookingEnd(booking) > Date.now();
  const hasChargedAt = (userId, stationId) => db.bookings.some(b => b.userId === userId && b.stationId === stationId &&
    b.status === "completed" && b.invoice);
  const chargerIsOperational = (charger) => charger?.status === "available";
  function chargerStatus(charger) {
    if (!chargerIsOperational(charger)) return charger.status;
    const now = Date.now();
    const booking = db.bookings.find(booking => booking.chargerId === charger.id && bookingBlocksSlot(booking) &&
      bookingStart(booking) <= now && now < bookingEnd(booking));
    if (booking) return booking.status === "charging" ? "charging" : "reserved";
    return db.slots.some(lock => lock.chargerId === charger.id && lock.slot === Math.floor(now / SLOT_MS)) ? "reserved" : "available";
  }
  const chargerIsAvailable = (charger) => chargerStatus(charger) === "available";
  const initials = (name = "") => name.split(/\s+/).slice(0, 2).map((part) => part[0]).join("");
  const formatDate = (value, { year = "numeric", ...options } = {}) => new Intl.DateTimeFormat(document.documentElement.lang === "ar" ? "ar" : "en-GB", {
    day: "numeric", month: "short", year: year === false ? undefined : year, calendar: "gregory", ...options
  }).format(new Date(value));
  const formatTime = (value) => new Intl.DateTimeFormat(document.documentElement.lang === "ar" ? "ar" : "en-US", { hour: "2-digit", minute: "2-digit", hour12: true }).format(new Date(value));
  const formatMoney = (value) => new Intl.NumberFormat(document.documentElement.lang === "ar" ? "ar-SA" : "en", { style:"currency", currency:"SAR", currencyDisplay:"code" }).format(Number(value || 0));
  const statusLabel = (status) => ({ broken: "Out of service", active: "Active", inactive: "Inactive", deleting: "Deleting", available: "Available", reserved: "Reserved", confirmed: "Confirmed", pending: "Pending", charging: "Charging", completed: "Completed", expired: "Expired", cancelled: "Cancelled", suspended: "Suspended" }[status] || status);
  const statusClass = (status) => ({ broken: "danger", active: "success", available: "success", confirmed: "success", completed: "info", charging: "success", expired: "muted", reserved: "warning", pending: "warning", deleting: "warning", cancelled: "danger", suspended: "danger", inactive: "muted" }[status] || "muted");
  const statusBadge = (status) => `<span class="badge ${statusClass(status)}">${statusLabel(status)}</span>`;

  function notify(message, type = "success") {
    const root = $("#toast-root");
    const toast = document.createElement("div");
    toast.className = `toast ${type === "error" ? "error" : ""}`;
    toast.innerHTML = `${icon(type === "error" ? "info" : "check")}<span>${escapeHtml(translate(message))}</span>`;
    root.appendChild(toast);
    setTimeout(() => toast.remove(), 3600);
  }

  function showFormError(form, fieldName, message) {
    clearFormError(form);
    const input = form?.elements?.[fieldName];
    const field = input?.closest(".field");
    if (!field) return notify(message, "error");
    input.classList.add("invalid");
    input.setAttribute("aria-invalid", "true");
    const box = document.createElement("span");
    box.className = "field-error";
    box.setAttribute("role", "alert");
    box.textContent = translate(message);
    field.appendChild(box);
    input.focus();
  }

  function clearFormError(form) {
    form?.querySelectorAll(".field-error").forEach((box) => box.remove());
    form?.querySelectorAll(".invalid").forEach((input) => {
      input.classList.remove("invalid");
      input.removeAttribute("aria-invalid");
    });
  }

  function routeTo(route) {
    ui.menuOpen = false;
    if (location.hash !== `#${route}`) location.hash = route;
    else { closeModal(); render(); }
  }

  function getRoute() {
    const route = location.hash.replace(/^#\/?/, "").split("?", 1)[0];
    if (route === "features") return "home";
    if (route === "stations" && currentUser()?.role === "driver") return "dashboard";
    if (route === "chargers" && currentUser()?.role === "admin") return "stations";
    return route || (session ? "dashboard" : "home");
  }

  function adminInviteFromRoute() {
    if (getRoute() !== "admin-invite") return null;
    const params = new URLSearchParams(location.hash.split("?")[1]);
    const id = params.get("token") || "";
    const email = normalizeEmail(params.get("email") || "");
    if (!/^[0-9a-f]{64}$/.test(id) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) return null;
    return { id, email, signingIn: params.get("mode") === "signin" };
  }

  function adminInviteHash(invite, signingIn = false) {
    const params = new URLSearchParams({ token: invite.id, email: invite.email });
    if (signingIn) params.set("mode", "signin");
    return `#admin-invite?${params}`;
  }

  function brand() {
    return `<span class="brand"><span class="brand-mark" aria-hidden="true">${icons.bolt}</span><span>Charge<span class="brand-accent">Spot</span></span></span>`;
  }

  const authTag = "EV Charging Management System";

  function authShell(title, body, layout = "") {
    return `<main class="auth-shell neon-auth ${layout}">
      <div class="auth-photo" aria-hidden="true"></div>
      <div class="auth-language">${languagePicker()}</div>
      <div class="auth-column">
        <header class="auth-heading">${routeLink("home", brand(), "brand-link")}<span>${authTag}</span></header>
        <section class="auth-form-panel"><div class="auth-form-wrap"><h1>${title}</h1>${body}</div></section>
      </div>
    </main>`;
  }

  function renderLogin() {
    return authShell("Welcome back", `<form id="login-form">
      <div class="field"><label for="login-email">Email</label><div class="auth-input"><span class="auth-field-icon" aria-hidden="true">${icon("mail")}</span><input id="login-email" name="email" type="email" dir="ltr" spellcheck="false" autocomplete="email" placeholder="Enter your email" required></div></div>
      <div class="field"><label for="login-password">Password</label><div class="auth-input password-wrap"><span class="auth-field-icon" aria-hidden="true">${icon("lock")}</span><input id="login-password" name="password" type="password" dir="ltr" autocomplete="current-password" placeholder="Enter your password" required>${passwordToggle()}</div></div>
      <div class="row-between auth-options"><label class="check-line"><input name="remember" type="checkbox"> Remember me</label>${routeLink("forgot", "Forgot password?", "text-link")}</div>
      <button class="btn btn-primary btn-block" type="submit">Log in</button>
    </form><p class="auth-switch">${routeLink("signup", "Create account", "text-link")}</p>`, "auth-login");
  }
  function passwordToggle() {
    return `<button class="password-toggle" type="button" data-action="toggle-password" aria-label="Show password">${icon("eye")}</button>`;
  }

  function renderSignup() {
    return authShell("Create account", `<form id="signup-form" class="form-grid">
            <div class="field"><label>Full name</label><input name="name" required minlength="3" maxlength="100" placeholder="Your full name" /></div>
            <div class="field"><label>Mobile number</label><input name="phone" inputmode="numeric" maxlength="9" required placeholder="5XXXXXXXX" /><span class="field-hint">9 digits, starting with 5.</span></div>
            <div class="field span-2"><label>Email address</label><input name="email" type="email" autocomplete="email" required placeholder="name@example.com" /></div>
            <div class="field"><label>Vehicle model</label><input name="vehicle" maxlength="80" required placeholder="e.g. Tesla Model 3" /></div>
            <div class="field"><label>License plate</label><input name="plate" maxlength="24" required placeholder="ABC 1234" /></div>
            <div class="field span-2"><label>Password</label><div class="password-wrap"><input name="password" type="password" autocomplete="new-password" required placeholder="Letters and numbers" />${passwordToggle()}</div><span class="field-hint">At least 8 characters with one letter and one number.</span></div>
            <label class="check-line span-2"><input name="terms" type="checkbox" required /> I agree to the demo terms and privacy policy</label>
            <button class="btn btn-primary btn-block span-2" type="submit">Create account</button>
          </form>
          <p class="auth-switch">Already have an account? ${routeLink("login","Log in","text-link")}</p>`, "auth-signup");
  }

  function renderForgot() {
    return authShell("Forgot your password?", `<p>Enter your email to receive a password reset link.</p>
          <form id="forgot-form">
            <div class="field"><label>Email address</label><input name="email" type="email" required placeholder="name@example.com" /></div>
            <button class="btn btn-primary btn-block" type="submit">Send reset link</button>
          </form>
          <p class="auth-switch">${routeLink("login","Back to sign in","text-link")}</p>`, "auth-recovery");
  }

  function accountStatusPage() {
    if (connecting) return authShell("Connecting to ChargeSpot", '<p role="status">Loading account and station data…</p>');
    if (accountProblem) return authShell("Account access", '<p role="alert">' + accountProblem + '</p><div class="page-actions">' +
      act("reload-account", "Retry") + act("logout", "Sign out") + '</div>');
    return authShell("Verify your email", '<p>Open the verification link in your email, then return here.</p>' +
      '<p dir="ltr" data-user-content>' + escapeHtml(account?.email || "") + '</p><div class="page-actions">' +
      '<button class="btn btn-primary" type="button" data-action="check-verification">I verified my email</button>' +
      act("resend-verification", "Resend verification email") + act("logout", "Sign out") + '</div>');
  }

  function renderAdminInvite() {
    const invite = adminInviteFromRoute();
    if (!invite) return authShell("Admin invitation", '<p role="alert">This invitation is unavailable.</p>');
    const email = `<p dir="ltr" data-user-content>${escapeHtml(invite.email)}</p>`;
    if (account && normalizeEmail(account.email) !== invite.email) {
      return authShell("Admin invitation", `${email}<p>Use the account that matches this invitation.</p>${act("logout", "Sign out")}`);
    }
    if (connecting || accountProblem || (account && !account.emailVerified)) return accountStatusPage();
    if (account) return authShell("Admin invitation", `${email}<p>Accept the invitation to use the admin dashboard.</p><div class="page-actions">${act("accept-admin-invite", "Accept admin invitation")}${act("logout", "Sign out")}</div>`);
    return authShell(invite.signingIn ? "Sign in to accept invitation" : "Create your admin account", `${email}
      <form id="admin-invite-auth-form">
        ${invite.signingIn ? "" : '<div class="field"><label>Full name</label><input name="name" autocomplete="name" required minlength="3" maxlength="100"></div>'}
        <div class="field"><label>Password</label><div class="password-wrap"><input name="password" type="password" autocomplete="${invite.signingIn ? "current-password" : "new-password"}" required>${passwordToggle()}</div></div>
        ${invite.signingIn ? "" : '<p class="field-hint">At least 8 characters with one letter and one number.</p>'}
        <button class="btn btn-primary btn-block" type="submit">${invite.signingIn ? "Log in" : "Create account"}</button>
      </form>
      <p class="auth-switch"><a class="text-link" href="${escapeHtml(adminInviteHash(invite, !invite.signingIn))}">${invite.signingIn ? "Create account" : "Use an existing account"}</a></p>`, "auth-login");
  }

  const navByRole = {
    driver: [["dashboard","home","Dashboard"],["bookings","calendar","My Bookings"],["notifications","bell","Notifications"],["vehicles","car","My Vehicles"],["profile","user","Profile"]],
    admin: [["dashboard","grid","Dashboard"],["stations","pin","Stations"],["maintenance","settings","Maintenance"],["users","users","Users"],["bookings","calendar","Bookings"],["reports","chart","Reports"]]
  };

  const roleExtras = {
    driver: [],
    admin: [["activity","clock","Activity Log"],["notifications","bell","Notifications"],["profile","user","Settings"]]
  };

  function dashboardShell(route) {
    const user = currentUser();
    const links = isOwnerAccount(account) ? [...navByRole.admin, ["admins","shield","Manage admins"]] : navByRole[user.role];
    const extras = roleExtras[user.role];
    const current = [...links, ...extras].find(([key]) => key === route) || links[0];
    const title = current[0] === "dashboard" ? (user.role === "admin" ? "Admin Dashboard" : "Driver Dashboard") : current[2];
    const nav = links.map(([key, mark, label]) => `<button type="button" class="nav-item ${current[0] === key ? "active" : ""}" data-route="${key}" ${current[0] === key ? 'aria-current="page"' : ""}>${icon(mark)}<span>${label}</span>${key === "notifications" && unreadCount(user) ? `<span class="nav-count">${unreadCount(user)}</span>` : ""}</button>`).join("");
    const profileLabel = user.role === "admin" ? "Admin" : user.name;
    const navigation = `${routeLink("dashboard",brand(),"brand-link")}<nav class="nav-list" aria-label="Main navigation">${nav}</nav>`;
    const sidebarContent = user.role === "driver"
      ? `<div class="driver-sidebar-scroll" dir="ltr"><div dir="${document.documentElement.dir}">${navigation}</div></div>`
      : navigation;
    return `<div class="app-shell neon-workspace ${user.role}-workspace ${ui.menuOpen ? "menu-open" : ""}">
      <aside class="sidebar" id="workspace-sidebar">${sidebarContent}</aside>
      <button class="overlay" type="button" data-action="toggle-menu" aria-label="Close menu" tabindex="-1"></button>
      <section class="main">
        <header class="topbar">
          <div class="topbar-lead"><button type="button" class="icon-btn mobile-menu" data-action="toggle-menu" aria-label="${ui.menuOpen ? "Close menu" : "Open menu"}" aria-controls="workspace-sidebar" aria-expanded="${ui.menuOpen}">${icon("menu")}</button><div class="topbar-title"><h1>${title}</h1></div></div>
          <div class="top-actions">${languagePicker()}<details class="account-menu">
            <summary aria-label="Account menu"><span class="avatar">${icon("user")}</span><span class="account-name"><strong data-user-content>${escapeHtml(profileLabel)}</strong>${user.role === "driver" ? "<small>Driver</small>" : ""}</span>${icon("chevron")}</summary>
            <div class="account-popup">${(user.role === "admin" ? extras : [["profile","user","Profile"]]).map(([key,mark,label])=>routeLink(key,icon(mark)+label,"nav-item")).join("")}
            <button type="button" class="nav-item" data-action="theme">${icon("theme")}${document.documentElement.dataset.theme === "light" ? "Dark mode" : "Light mode"}</button>
            <button type="button" class="nav-item" data-action="logout">${icon("logout")} Sign out</button></div>
          </details></div>
        </header>
        <main class="content">${renderRolePage(user, current[0])}</main>
      </section>
    </div>`;
  }
  function renderRolePage(user, route) {
    if (route === "dashboard") return user.role === "admin" ? renderAdminOverview() : stationDirectory();
    if (route === "stations" && user.role === "admin") return renderAdminStations();
    if (route === "bookings") return user.role === "admin" ? renderAdminBookings() : renderDriverBookings(user);
    if (route === "users" && user.role === "admin") return renderUsers();
    if (route === "admins" && isOwnerAccount(account)) return renderAdminAccess();
    if (route === "reports" && user.role === "admin") return renderReports();
    if (route === "activity" && user.role === "admin") return activityPage();
    if (route === "maintenance" && user.role === "admin") return maintenancePage();
    if (route === "vehicles" && user.role === "driver") return garage(user);
    if (route === "profile") return renderProfile(user);
    if (route === "notifications") return notificationPage(user);
    return user.role === "admin" ? renderAdminOverview() : stationDirectory();
  }

  const statCard = (label, value, iconName, tone = "", trend = "") => `<article class="stat-card"><div class="stat-top"><span class="stat-icon ${tone}">${icon(iconName)}</span>${trend ? `<span class="stat-trend">${trend}</span>` : ""}</div><strong>${value}</strong><span>${label}</span></article>`;
  const pageHead = (title, text, actions = "") => `<div class="page-head"><div><h2>${title}</h2><p>${text}</p></div>${actions ? `<div class="page-actions">${actions}</div>` : ""}</div>`;

  const photoFrames = new Map([["st_riyadh_front","0% 50%"],["st_kafd","50% 50%"],["st_jeddah_corniche","100% 50%"]]);

  function overviewBookingTable(bookings, admin) {
    if (!bookings.length) return emptyCompact(admin ? "No bookings yet" : "No upcoming booking");
    const headers = ["Booking ID",...(admin ? ["User"] : []),"Station",...(admin ? [] : ["Charger Type"]),"Date & Time","Status"];
    const rows = bookings.map(booking=>{
      const station = getStation(booking.stationId);
      const charger = getCharger(station,booking.chargerId);
      const userCell = `<td data-user-content>${escapeHtml(getUser(booking.userId)?.name || "Deleted user")}</td>`;
      const chargerCell = `<td>${charger ? `${escapeHtml(charger.type)} (${charger.power} kW)` : "—"}</td>`;
      const end = new Date(+new Date(booking.start) + Number(booking.duration)*60000);
      return `<tr><td><strong>BK-${escapeHtml(booking.id.slice(-5).toUpperCase())}</strong></td>${admin ? userCell : ""}
      <td data-user-content>${escapeHtml(station?.name || "Deleted station")}</td>${admin ? "" : chargerCell}
      <td>${formatDate(booking.start)} · ${formatTime(booking.start)}${admin ? "" : ` – ${formatTime(end)}`}</td>
      <td>${admin ? statusBadge(booking.status) : `<span class="badge success">Upcoming</span>`}</td></tr>`;
    }).join("");
    return `<div class="overview-table-scroll"><table class="overview-table"><thead><tr>${headers.map(label=>`<th scope="col">${label}</th>`).join("")}</tr></thead><tbody>${rows}</tbody></table></div>`;
  }

  function renderAdminOverview() {
    const active = db.stations.filter(stationIsActive);
    const chargers = active.flatMap(station=>station.chargers);
    const metrics = [
      ["pin","Total Stations",active.length],
      ["bolt","Available Chargers",chargers.filter(chargerIsAvailable).length],
      ["calendar","Active Bookings",db.bookings.filter(bookingIsLive).length],
      ["users","Registered Users",db.users.filter(isDriverProfile).length]
    ];
    const recent = [...db.bookings].sort((a,b)=>new Date(b.createdAt || b.start)-new Date(a.createdAt || a.start)).slice(0,5);
    return `<section class="admin-metrics">${metrics.map(([mark,label,value])=>`<article class="panel metric-tile"><span class="metric-icon">${icon(mark)}</span><div><span>${label}</span><strong>${value}</strong></div></article>`).join("")}</section>
      <section class="admin-board"><article class="panel"><div class="panel-head"><h2 class="workspace-heading">Bookings Overview</h2><label class="quick-select chart-period">${icon("calendar")}<select id="overview-period" aria-label="Booking period">
        ${[7,14,30].map(days=>`<option value="${days}" ${ui.chartDays===days?"selected":""}>Last ${days} Days</option>`).join("")}</select></label></div>
        <div id="overview-chart">${overviewChart()}</div></article>
      <article class="panel overview-bookings"><div class="panel-head"><h2 class="workspace-heading">Recent Bookings</h2>${routeLink("bookings","View All","text-link")}</div>${overviewBookingTable(recent,true)}</article></section>`;
  }

  function overviewChart() {
    const count = ui.chartDays;
    const days = Array.from({length:count},(_,index)=>{
      const day = new Date();
      day.setDate(day.getDate()-count+1+index);
      return day;
    });
    const tally = new Map();
    for (const booking of db.bookings) {
      const date = new Date(booking.createdAt || booking.start);
      if (Number.isNaN(+date)) continue;
      const key = localDay(date);
      tally.set(key,(tally.get(key) || 0)+1);
    }
    const counts = days.map(day=>tally.get(localDay(day)) || 0);
    const step = Math.max(1, Math.ceil(Math.max(...counts)/6));
    const left=40, top=12, width=410, height=228;
    const points = counts.map((value,index)=>[left+index*width/(count-1),top+height-(value/(step*6))*height]);
    const path = points.map(p=>p.join(",")).join(" ");
    const locale = document.documentElement.lang;
    const formatter = new Intl.DateTimeFormat(locale,count===7?{weekday:"short"}:{month:"short",day:"numeric",calendar:"gregory"});
    const grid = Array.from({length:7},(_,i)=>{
      const y=top+i*height/6;
      return `<path class="chart-grid" d="M${left},${y}H${left+width}"/><text x="${left-12}" y="${y+4}" text-anchor="end">${step*(6-i)}</text>`;
    }).join("");
    const labels = days.map((date,index)=>{
      if (count!==7 && index!==count-1 && index%(count===14?3:7)!==0) return "";
      const [x] = points[index];
      return `<path class="chart-grid" d="M${x},${top}V${top+height}"/><text x="${x}" y="${top+height+22}" text-anchor="middle">${escapeHtml(formatter.format(date))}</text>`;
    }).join("");
    return `<svg class="overview-chart" viewBox="0 0 480 275" role="img" aria-label="Booking activity chart">
      <defs><linearGradient id="overview-area" x2="0" y2="1"><stop stop-color="currentColor" stop-opacity=".38"/><stop offset="1" stop-color="currentColor" stop-opacity=".02"/></linearGradient></defs>
      ${grid}${labels}<path class="chart-axis" d="M${left},${top}V${top+height}H${left+width}"/>
      <polygon fill="url(#overview-area)" points="${left},${top+height} ${path} ${left+width},${top+height}"/>
      <polyline points="${path}" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round"/>
      ${points.map(([x,y],index)=>count<=14?`<circle cx="${x}" cy="${y}" r="4.2" fill="currentColor"><title>${escapeHtml(formatDate(days[index]))} · ${counts[index]} ${translate("Bookings")}</title></circle>`:"").join("")}
    </svg>`;
  }

  function progressRow(label, value) {
    const safe = Math.max(0, Math.min(100, Number(value) || 0));
    return `<div><div class="progress-row-head"><span>${escapeHtml(label)}</span><span>${safe}%</span></div><div class="progress-track"><div class="progress-fill" style="width:${safe}%"></div></div></div>`;
  }

  function driverStationCard(station) {
    const chargers = station.chargers.filter(matchesStationCharger);
    const available = chargers.filter(chargerIsAvailable);
    const bookable = available[0] || chargers.find(chargerIsOperational);
    const maxPower = Math.max(0, ...chargers.map(charger => Number(charger.power)));
    const minPrice = Math.min(...chargers.map(charger => Number(charger.price)));
    const distance = distanceLabel(station);
    const id = escapeHtml(station.id);
    return `<article class="station-card station-result">
      <div class="station-cover" style="--station-frame:${photoFrames.get(station.id) || "50% 50%"}"><span class="cover-badge ${available.length ? "" : "off"}">${available.length ? "Available" : "Unavailable"}</span></div>
      <div class="result-top">
        <span class="small-icon">${icon("charger")}</span>
        <div class="list-main"><h3 data-user-content>${escapeHtml(station.name)}</h3><span data-user-content>${escapeHtml(station.city)} · ${escapeHtml(station.address)}${distance ? ` · ${escapeHtml(distance)}` : ""}</span></div>
      </div>
      <dl class="result-metrics"><div><dt>Available</dt><dd>${available.length}/${chargers.length}</dd></div>
        <div><dt>Max power</dt><dd>${maxPower} kW</dd></div>
        <div><dt>SAR / kWh</dt><dd>${Number.isFinite(minPrice) ? minPrice.toFixed(2) : "—"}</dd></div></dl>
      <div class="station-actions">
        ${act("station-details", "Details", `data-id="${id}"`)}
        <button type="button" class="btn btn-primary btn-sm" data-action="open-booking" data-id="${id}" data-charger="${escapeHtml(bookable?.id || "")}" ${bookable ? "" : "disabled"}>Book now</button>
      </div>
    </article>`;
  }


  function renderAdminStations() {
    const chargers = db.stations.reduce((n,s)=>n+s.chargers.length,0);
    return `${pageHead("Stations & Chargers", `${db.stations.length} stations and ${chargers} registered chargers.`, `<button class="btn btn-primary" data-action="add-station">${icon("plus")} Add station</button>`)}
      <div class="filter-bar"><div class="search-box">${icon("search")}<input id="admin-station-search" placeholder="Search stations..." /></div><select id="admin-station-status"><option value="">All statuses</option><option value="active">Active</option><option value="inactive">Inactive</option></select></div>
      <div class="table-wrap"><table class="data-table"><thead><tr><th>Station</th><th>City</th><th>Chargers</th><th>Available</th><th>Status</th><th>Actions</th></tr></thead><tbody id="admin-stations-body">${db.stations.map(adminStationRow).join("")}</tbody></table></div>
      <div id="admin-stations-empty" hidden>${emptyState("search", "No results found", "Adjust your search or filter.")}</div>`;
  }

  function adminStationRow(station) {
    const deleting = station.status === "deleting";
    const available = deleting ? 0 : station.chargers.filter(chargerIsAvailable).length;
    const search = `${station.name} ${station.city} ${station.address}`.toLowerCase();
    const id = escapeHtml(station.id);
    const status = stationStatus(station);
    return `<tr data-search="${escapeHtml(search)}" data-status="${status}">
      <td><div class="cell-title"><span class="small-icon">${icon("pin")}</span><div><strong>${escapeHtml(station.name)}</strong><span>${escapeHtml(station.address)}</span></div></div></td>
      <td>${escapeHtml(station.city)}</td><td>${station.chargers.length}</td><td>${available}</td><td>${statusBadge(status)}</td>
      <td><div class="table-actions">
        <button class="table-action" type="button" title="Manage chargers" aria-label="Manage chargers" data-action="manage-chargers" data-id="${id}" ${deleting ? "disabled" : ""}>${icon("charger")}</button>
        <button class="table-action" type="button" title="Edit" aria-label="Edit" data-action="edit-station" data-id="${id}" ${deleting ? "disabled" : ""}>${icon("edit")}</button>
        <button class="table-action danger" type="button" title="Delete station" aria-label="Delete station" data-action="delete-station" data-id="${id}">${icon("trash")}</button>
      </div></td></tr>`;
  }

  function renderDriverBookings(user) {
    const mine = db.bookings.filter(booking => booking.userId === user.id);
    const upcoming = mine.filter(bookingIsLive).length;
    const tabs = [["upcoming", `Upcoming (${upcoming})`], ["past", `History (${mine.length - upcoming})`]];
    return `${pageHead("My Bookings", "All your upcoming and previous charging reservations.", `<button class="btn btn-primary" data-route="dashboard">${icon("plus")} New booking</button>`)}
      ${currentChargingCard(user)}
      <div class="tabs" role="group" aria-label="Booking views">${tabs.map(([tab, label]) => `<button type="button" class="tab ${ui.bookingTab === tab ? "active" : ""}"
        data-action="booking-tab" data-tab="${tab}" aria-pressed="${ui.bookingTab === tab}" aria-controls="driver-bookings-results">${label}</button>`).join("")}</div>
      <section class="bookings-list" id="driver-bookings-results">${driverBookingResults(mine)}</section>`;
  }

  function driverBookingResults(bookings) {
    const upcoming = ui.bookingTab === "upcoming";
    const filtered = bookings.filter(booking => bookingIsLive(booking) === upcoming).sort((a,b) => bookingStart(b) - bookingStart(a));
    return filtered.length ? filtered.map(driverBookingCard).join("") :
      emptyState("calendar", "No bookings here", upcoming ? "Reserve a charger from your dashboard." : "Your previous sessions will appear here.");
  }

  function switchBookingTab(tab) {
    const results = $("#driver-bookings-results");
    const user = currentUser();
    if (user?.role !== "driver" || !["upcoming", "past"].includes(tab) || tab === ui.bookingTab) return;
    ui.bookingTab = tab;
    if (!results) return render();
    for (const control of $$('[data-action="booking-tab"]')) {
      const selected = control.dataset.tab === tab;
      control.classList.toggle("active", selected);
      control.setAttribute("aria-pressed", String(selected));
    }
    results.innerHTML = driverBookingResults(db.bookings.filter(booking => booking.userId === user.id));
    localize(results);
    if (motionEnabled()) {
      results.animate?.([{ opacity: .72, transform: "translateY(5px)" }, { opacity: 1, transform: "none" }],
        { duration: 220, easing: "ease-out" });
    }
  }

  function activeChargingBooking(userId = currentUser()?.id) {
    return db.bookings.find(item => item.userId === userId && item.status === "charging" && bookingEnd(item) > Date.now());
  }

  function formatTimer(totalSeconds) {
    const safe = Math.max(0, Math.floor(Number(totalSeconds) || 0));
    const hours = Math.floor(safe / 3600);
    const minutes = Math.floor((safe % 3600) / 60);
    const seconds = safe % 60;
    return [hours, minutes, seconds].map(value => String(value).padStart(2, "0")).join(":");
  }

  const countdownTime = (target, now) => formatTimer(Math.ceil((target - now) / 1000));
  function countdown(target, now, label) {
    return `<div class="countdown"><span>${label}</span>
      <strong dir="ltr" data-countdown-target="${target}">${countdownTime(target, now)}</strong></div>`;
  }

  function formatSessionDuration(totalSeconds) {
    const seconds = Math.max(0, Math.round(Number(totalSeconds) || 0));
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const rest = seconds % 60;
    return [hours ? `${hours} hr` : "", minutes ? `${minutes} min` : "", rest || (!hours && !minutes) ? `${rest} sec` : ""].filter(Boolean).join(" ");
  }

  function currentChargingCard(user) {
    const booking = activeChargingBooking(user.id);
    if (!booking) return "";
    const station = getStation(booking.stationId);
    const charger = getCharger(station, booking.chargerId);
    const now = Date.now();
    const elapsed = (now - +new Date(booking.startedAt)) / 1000;
    const remaining = Math.ceil((bookingEnd(booking) - now) / 1000);
    return `<section class="current-session-card" aria-labelledby="current-session-title">
      <div class="session-card-head"><div><span class="session-live"><i></i> Charging now</span><h3 id="current-session-title">Current charging session</h3><p data-user-content>${escapeHtml(station?.name || "Deleted station")} · ${escapeHtml(charger?.code || "Charger")}</p></div><button type="button" class="btn btn-danger" data-action="end-charging" data-id="${escapeHtml(booking.id)}">End charging</button></div>
      <div class="session-timers"><div><span>Elapsed charging time</span><strong id="charging-elapsed" dir="ltr">${formatTimer(elapsed)}</strong></div><div><span>Time remaining in booking</span><strong id="charging-remaining" dir="ltr">${formatTimer(remaining)}</strong></div><div><span>Booking ends</span><strong>${formatTime(new Date(bookingEnd(booking)))}</strong></div></div>
    </section>`;
  }

  function driverBookingCard(booking) {
    const station = getStation(booking.stationId);
    const charger = getCharger(station, booking.chargerId);
    const date = new Date(booking.start);
    const now = Date.now();
    const future = bookingCanCancel(booking, now);
    const id = escapeHtml(booking.id);
    const unitPrice = Number(booking.unitPrice ?? charger?.price ?? 0);
    const estimatedCost = Number(booking.estimatedCost ?? booking.cost ?? 0);
    const canStart = bookingCanStart(booking) && !activeChargingBooking(booking.userId);
    const costBlock = booking.invoice
      ? `<span>Final total</span><strong>${formatMoney(booking.invoice.total)}</strong>`
      : bookingIsLive(booking) ? `<span>Estimated cost</span><strong>${formatMoney(estimatedCost)}</strong>` : "";
    const action = future
      ? `<button type="button" class="btn btn-danger btn-sm" data-action="cancel-booking" data-id="${id}">Cancel</button>`
      : canStart ? `<button type="button" class="btn btn-primary btn-sm" data-action="start-charging" data-id="${id}">${icon("bolt")} Start charging</button>`
      : booking.invoice ? act("view-invoice", "View invoice", `data-id="${id}"`) : "";
    const directions = station ? mapsLink(station) : "";
    return `<article class="booking-card">
      <div class="booking-date-block"><div><strong>${new Intl.DateTimeFormat("en-GB",{day:"numeric"}).format(date)}</strong><span>${new Intl.DateTimeFormat("en-GB",{month:"long"}).format(date)}</span></div></div>
      <div class="booking-info"><h3>${escapeHtml(station?.name || "Deleted station")}</h3><p>${escapeHtml(station?.address || "Address unavailable")}</p>
        <div class="booking-chips">
          <span class="chip">${icon("clock")} ${formatTime(booking.start)}</span>
          <span class="chip">${icon("charger")} ${escapeHtml(charger?.code || "—")} · ${booking.powerKw ?? charger?.power ?? 0} kW</span>
          <span class="chip">${booking.duration} min</span><span class="chip">${formatMoney(unitPrice)} / kWh</span>
          ${booking.vehicleLabel ? `<span class="chip" data-user-content>${escapeHtml(booking.vehicleLabel)}</span>` : ""}
        </div>
        ${future ? countdown(+date, now, "Starts in") : ""}
      </div>
      <div class="booking-side">${statusBadge(booking.status)}${costBlock}
        ${directions || action ? `<div class="booking-card-actions">${directions}${action}</div>` : ""}
      </div>
    </article>`;
  }

  function renderAdminBookings() {
    if (!db.bookings.length) {
      return `${pageHead("Manage Bookings", "Bookings created by drivers will appear here automatically.")}${emptyState("calendar", "No bookings yet", "The system is ready. Only bookings actually created by Driver accounts will be listed.")}`;
    }
    return `${pageHead("Manage Bookings", `${db.bookings.length} bookings in the system.`)}
      <div class="filter-bar"><div class="search-box">${icon("search")}<input id="booking-search" placeholder="Search by user, station, or booking ID..." /></div><select id="booking-status"><option value="">All statuses</option>${["confirmed","completed","cancelled","pending"].map(s=>`<option value="${s}">${statusLabel(s)}</option>`).join("")}</select></div>
      <div class="table-wrap"><table class="data-table"><thead><tr><th>Booking ID</th><th>User</th><th>Station / Charger</th><th>Date & time</th><th>Cost</th><th>Status</th><th>Action</th></tr></thead><tbody id="bookings-body">${db.bookings.slice().sort((a,b)=>new Date(b.start)-new Date(a.start)).map(adminBookingTableRow).join("")}</tbody></table></div>
      <div id="bookings-empty" hidden>${emptyState("search", "No matching bookings", "Try adjusting the search or status filter.")}</div>`;
  }

  function adminBookingTableRow(booking) {
    const user = getUser(booking.userId); const station = getStation(booking.stationId); const charger = getCharger(station,booking.chargerId);
    const search = `${booking.id} ${user?.name||""} ${user?.email||""} ${station?.name||""} ${charger?.code||""}`.toLowerCase();
    return `<tr data-search="${escapeHtml(search)}" data-status="${booking.status}"><td><strong>#${booking.id.slice(-7).toUpperCase()}</strong></td><td><div class="cell-title"><span class="avatar" style="width:34px;height:34px;border-radius:10px;font-size:10px">${escapeHtml(initials(user?.name))}</span><div><strong>${escapeHtml(user?.name||"Deleted user")}</strong><span>${escapeHtml(user?.email||"")}</span></div></div></td><td><strong>${escapeHtml(station?.name||"Deleted station")}</strong><br><span style="color:var(--muted);font-size:10px">${escapeHtml(charger?.code||"—")}</span></td><td>${formatDate(booking.start)}<br><span style="color:var(--muted);font-size:10px">${formatTime(booking.start)}</span></td><td>${formatMoney(booking.cost)}</td><td>${statusBadge(booking.status)}</td><td><button class="table-action" title="Change status" data-action="manage-booking" data-id="${booking.id}">${icon("edit")}</button></td></tr>`;
  }

  function renderUsers() {
    const drivers = db.users.filter(isDriverProfile);
    return `${pageHead("Manage Users", `${drivers.length} registered Driver accounts.`)}
      <div class="filter-bar"><div class="search-box">${icon("search")}<input id="user-search" placeholder="Search by name, email, or vehicle..." /></div><select id="user-status"><option value="">All statuses</option><option value="active">Active</option><option value="suspended">Suspended</option></select></div>
      <div class="table-wrap"><table class="data-table"><thead><tr><th>User</th><th>Phone</th><th>Vehicle</th><th>Bookings</th><th>Joined</th><th>Status</th><th>Actions</th></tr></thead><tbody id="users-body">${drivers.map(userRow).join("")}</tbody></table></div>
      <div id="users-empty" hidden>${emptyState("search", "No results found", "Try a different search term.")}</div>`;
  }

  function userRow(user) {
    const count = db.bookings.filter(b=>b.userId===user.id).length;
    const search = `${user.name} ${user.email} ${user.vehicle||""} ${user.plate||""}`.toLowerCase();
    return `<tr data-search="${escapeHtml(search)}" data-status="${user.status}"><td><div class="cell-title"><span class="avatar" style="width:36px;height:36px;border-radius:10px;font-size:10px">${escapeHtml(initials(user.name))}</span><div><strong>${escapeHtml(user.name)}</strong><span>${escapeHtml(user.email)}</span></div></div></td><td>${escapeHtml(user.phone||"—")}</td><td>${escapeHtml(user.vehicle||"—")}<br><span style="color:var(--muted);font-size:10px">${escapeHtml(user.plate||"")}</span></td><td>${count}</td><td>${formatDate(user.createdAt)}</td><td>${statusBadge(user.status)}</td><td><div class="table-actions"><button class="table-action" title="${user.status==="active"?"Suspend":"Activate"}" data-action="toggle-user" data-id="${user.id}">${icon(user.status==="active"?"lock":"check")}</button></div></td></tr>`;
  }

  function renderAdminAccess() {
    const grants = db.adminRoles.map(({ id, grantedAt, source, emailVerified }) => {
      const user = getUser(id);
      const status = source === "owner-created" && !emailVerified
        ? '<span class="badge warning">Waiting for first verified sign-in</span>' : statusBadge("active");
      return `<div class="list-row"><span class="small-icon">${icon("shield")}</span><div class="list-main">
        <strong data-user-content>${escapeHtml(user?.name || id)}</strong><span dir="ltr" data-user-content>${escapeHtml(user?.email || "")}</span>
      </div>${status}<time>${formatDate(grantedAt)}</time>${act("revoke-admin", "Revoke admin access", `data-id="${escapeHtml(id)}"`)}</div>`;
    }).join("");
    const invitations = [...db.adminInvites].sort((a, b) => b.createdAt - a.createdAt).map(invite => {
      const status = invite.status === "pending" && invite.expiresAt <= Date.now() ? "expired" : invite.status;
      const cancel = invite.status === "pending" ? act("cancel-admin-invite", "Cancel invitation", `data-id="${invite.id}"`) : "";
      const label = status === "accepted" ? '<span class="badge success">Accepted</span>' : statusBadge(status);
      return `<div class="list-row"><span class="small-icon">${icon("mail")}</span><div class="list-main"><strong dir="ltr" data-user-content>${escapeHtml(invite.email)}</strong><span>${formatDate(invite.expiresAt)} · ${formatTime(invite.expiresAt)}</span></div>${label}${cancel}</div>`;
    }).join("");
    return `${pageHead("Manage admins", "Create admin accounts and manage their access.")}
      <section class="panel"><div class="panel-head"><h3>Add admin</h3><p>Firebase sends a verification email to the new admin.</p></div>
        <form id="admin-create-form" class="form-grid">
          <div class="field"><label>Full name</label><input name="name" autocomplete="off" minlength="3" maxlength="100" required></div>
          <div class="field"><label>Email address</label><input name="email" type="email" maxlength="254" placeholder="name@example.com" autocomplete="off" required></div>
          <div class="field span-2"><label>Password</label><div class="password-wrap"><input name="password" type="password" dir="ltr" autocomplete="new-password" minlength="8" maxlength="128" required>${passwordToggle()}</div><span class="field-hint">At least 8 characters with one letter and one number.</span></div>
          <div class="field span-2"><button class="btn btn-primary" type="submit">${icon("plus")} Create admin and send verification</button></div>
        </form>
      </section>
      <section class="panel" style="margin-top:16px"><div class="panel-head"><h3>Administrators</h3></div>${grants || emptyCompact("No additional administrators yet.")}</section>
      ${invitations ? `<section class="panel" style="margin-top:16px"><div class="panel-head"><h3>Previous invitations</h3></div>${invitations}</section>` : ""}`;
  }

  async function adminAccessAction(action, id) {
    if (action === "revoke-admin") {
      if (!db.adminRoles.some(role => role.id === id)) return;
      confirmDialog("Revoke admin access", "Remove this account's access to the admin dashboard?", async () => {
        await revokeAdmin(id);
        notify("Admin access revoked");
      });
      return;
    }
    const invite = db.adminInvites.find(invite => invite.id === id && invite.status === "pending");
    if (!invite) return;
    confirmDialog("Cancel invitation", "Cancel this admin invitation?", async () => {
      await cancelAdminInvite(id);
      notify("Admin invitation cancelled");
    });
  }

  async function useAdminInvitation(user, invite) {
    try {
      if (normalizeEmail(user.email) !== invite.email) throw new Error("Wrong invitation account");
      await ensureProfile(user);
      await acceptAdminInvite(user, invite.id);
      location.hash = "dashboard";
      notify("Admin invitation accepted");
    } catch (error) {
      notify(error.code === "chargespot/already-admin" ? "This account already has admin access." : "This invitation is unavailable.", "error");
    }
    await selectAccount(user);
  }

  function renderReports() { return reportsPage(); }
  function stationRevenueRows(bookings) {
    const rows = db.stations.map(s=>({name:s.name,value:bookings.filter(b=>b.stationId===s.id&&b.status==="completed").reduce((n,b)=>n+Number(b.cost||0),0)}));
    const max = Math.max(1,...rows.map(r=>r.value));
    return rows.map(r=>`<div><div class="progress-row-head"><span>${escapeHtml(r.name)}</span><span>${formatMoney(r.value)}</span></div><div class="progress-track"><div class="progress-fill" style="width:${Math.round(r.value/max*100)}%"></div></div></div>`).join("");
  }

  function renderProfile(user) {
    const mine = db.bookings.filter(b=>b.userId===user.id);
    const isAdmin = user.role === "admin";
    return `${pageHead(isAdmin ? "Account Settings" : "My Profile", "Update your account information.")}
      <section class="profile-grid"><article class="profile-card profile-summary"><div class="profile-avatar">${escapeHtml(initials(user.name))}</div><h3>${escapeHtml(user.name)}</h3><p>${isAdmin ? "Administrator" : "Driver account"}</p>${statusBadge(user.status)}<div class="profile-facts"><div class="profile-fact"><span>Email</span><strong>${escapeHtml(user.email)}</strong></div>${!isAdmin?`<div class="profile-fact"><span>Bookings</span><strong>${mine.length}</strong></div><div class="profile-fact"><span>Completed sessions</span><strong>${mine.filter(b=>b.status==="completed").length}</strong></div>`:""}<div class="profile-fact"><span>Member since</span><strong>${formatDate(user.createdAt)}</strong></div></div></article>
      <article class="profile-card"><div class="panel-head"><div><h3>Basic information</h3><p>Changes appear immediately throughout the system</p></div></div><form id="profile-form" class="form-grid"><div class="field"><label>Full name</label><input name="name" required value="${escapeHtml(user.name)}" /></div><div class="field"><label>Phone number</label><input name="phone" ${isAdmin ? "" : "required"} value="${escapeHtml(user.phone||"")}" /></div><div class="field span-2"><label>Email address</label><input name="email" type="email" value="${escapeHtml(user.email)}" disabled /></div><div class="span-2"><button class="btn btn-primary" type="submit">${icon("check")} Save changes</button></div></form><div class="demo-note">${icon("info")}<div>Use the password reset link on the sign-in page to change your password.</div></div></article></section>`;
  }

  function emptyState(iconName, title, text) { return `<div class="empty-state"><span class="empty-icon">${icon(iconName)}</span><h3>${title}</h3><p>${text}</p></div>`; }
  function emptyCompact(text) { return `<div class="empty-state" style="padding:25px"><p>${text}</p></div>`; }

  let modalOpener = null;
  function openModal(content, wide = false) {
    if (!$("#modal-root").firstElementChild) modalOpener = document.activeElement;
    $("#modal-root").innerHTML = `<div class="modal-backdrop"><section class="modal ${wide ? "wide" : ""}" role="dialog" aria-modal="true" aria-labelledby="modal-title" tabindex="-1">${content}</section></div>`;
    localize($("#modal-root"));
    const modal = $(".modal");
    modal.focus({ preventScroll: true });
  }
  function closeModal() {
    $("#modal-root").innerHTML = "";
    if (modalOpener?.isConnected) modalOpener.focus({ preventScroll: true });
    modalOpener = null;
  }
  const modalHead = (title) => `<header class="modal-head"><h3 id="modal-title">${title}</h3><button class="icon-btn" type="button" data-action="close-modal" aria-label="Close">${icon("close")}</button></header>`;

  function stationDetails(id) {
    const s = getStation(id); if (!s) return;
    const stationId = escapeHtml(s.id);
    const available = s.chargers.filter(chargerIsAvailable).length;
    const canBook = currentUser()?.role === "driver" && stationIsActive(s) && s.chargers.some(chargerIsOperational);
    openModal(`${modalHead(escapeHtml(s.name))}<div class="modal-body" id="station-details-content" data-station="${stationId}"><div class="station-title"><div><span class="eyebrow">${escapeHtml(s.city)}</span><p class="station-address">${escapeHtml(s.address)}</p></div>${statusBadge(stationStatus(s))}</div><div class="page-actions">${mapsLink(s)}</div><div class="booking-meta" style="margin:16px 0"><div><span>Opening hours</span><strong>${escapeHtml(s.openHours)}</strong></div><div><span>Availability</span><strong>${available} of ${s.chargers.length}</strong></div><div style="grid-column:1/-1"><span>Amenities</span><strong>${escapeHtml(s.amenities)}</strong></div></div><div class="panel-head"><h3>Chargers</h3></div><div class="charger-list">${s.chargers.map(c=>`<div class="charger-item"><span class="small-icon">${icon("charger")}</span><div class="list-main"><strong>${escapeHtml(c.code)} · ${escapeHtml(c.type)}</strong><p>${c.power} kW · ${formatMoney(c.price)} per kWh</p></div>${statusBadge(chargerStatus(c))}</div>`).join("")}</div>${stationExtras(s)}</div><footer class="modal-foot"><button class="btn btn-secondary" type="button" data-action="close-modal">Close</button>${canBook ? `<button class="btn btn-primary" type="button" data-action="open-booking" data-id="${stationId}">Reserve a charger</button>` : ""}</footer>`, true);
  }

  function openBooking(id, chargerId) { bookingDialog(id, chargerId); }
  function hasConflict(chargerId, start, duration, excludeId = null) {
    const from = +new Date(start);
    const to = from + Number(duration) * 60000;
    return db.slots.some(lock => lock.bookingId !== excludeId && lock.chargerId === chargerId &&
      windowOverlap(from, to, lock.slot * SLOT_MS, (lock.slot + 1) * SLOT_MS)) ||
      db.bookings.some(booking => booking.id !== excludeId && booking.chargerId === chargerId && bookingBlocksSlot(booking) &&
        windowOverlap(from, to, bookingStart(booking), bookingEnd(booking)));
  }

  function stationForm(station = null) {
    openModal(`${modalHead(station ? "Edit station" : "Add station")}
      <form id="station-form">
        <div class="modal-body">
          <input type="hidden" name="id" value="${escapeHtml(station?.id || "")}">
          <div class="form-grid">
            <div class="field span-2"><label>Station name</label><input name="name" required maxlength="120" value="${escapeHtml(station?.name || "")}" placeholder="A clear location name"></div>
            <div class="field"><label>City</label><input name="city" required maxlength="80" value="${escapeHtml(station?.city || "")}"></div>
            <div class="field"><label>Status</label><select name="status"><option value="active" ${station?.status !== "inactive" ? "selected" : ""}>Active</option><option value="inactive" ${station?.status === "inactive" ? "selected" : ""}>Inactive</option></select></div>
            <div class="field span-2"><label>Address</label><input name="address" required maxlength="240" value="${escapeHtml(station?.address || "")}"></div>
            <div class="field"><label>Opening hours</label><input name="openHours" required maxlength="100" value="${escapeHtml(station?.openHours || "Open 24 hours")}"></div>
            <div class="field"><label>Amenities</label><input name="amenities" maxlength="400" value="${escapeHtml(station?.amenities || "")}" placeholder="Cafe, Wi-Fi..."></div>
            <div class="field"><label>Latitude</label><input name="lat" type="number" min="-90" max="90" step="any" value="${station?.lat ?? ""}"></div>
            <div class="field"><label>Longitude</label><input name="lng" type="number" min="-180" max="180" step="any" value="${station?.lng ?? ""}"></div>
          </div>
        </div>
        <footer class="modal-foot">${act("close-modal", "Cancel")}<button class="btn btn-primary" type="submit">${station ? "Save changes" : "Add station"}</button></footer>
      </form>`);
  }

  function manageChargers(stationId) {
    const station = getStation(stationId);
    if (!station) return;
    const id = escapeHtml(station.id);
    const rows = station.chargers.map(charger => {
      const status = chargerStatus(charger);
      const inService = chargerIsOperational(charger);
      const scheduled = !inService && hasOpenMaintenance(charger.id);
      const target = `data-station="${id}" data-id="${escapeHtml(charger.id)}"`;
      return `<div class="charger-item">
        <span class="small-icon">${icon("charger")}</span>
        <div class="list-main"><strong data-user-content>${escapeHtml(charger.code)} · ${escapeHtml(charger.type)}</strong>
          <p>${charger.power} kW · ${formatMoney(charger.price)} / kWh</p></div>
        ${statusBadge(status === "available" ? "active" : status)}
        <button class="btn btn-secondary btn-sm" type="button" data-action="toggle-charger-maintenance" ${target} data-status="${inService ? "broken" : "available"}" ${scheduled ? 'disabled title="Finish or cancel the scheduled maintenance first."' : ""}>${inService ? "Send to maintenance" : "Out of maintenance"}</button>
        <div class="charger-actions">
          <button class="table-action" type="button" title="Edit charger" aria-label="Edit charger" data-action="edit-charger" ${target}>${icon("edit")}</button>
          <button class="table-action danger" type="button" title="Delete charger" aria-label="Delete charger" data-action="delete-charger" ${target}>${icon("trash")}</button>
        </div>
      </div>`;
    }).join("");
    openModal(`${modalHead(`${escapeHtml(station.name)} chargers`)}
      <div class="modal-body" id="manage-chargers-content" data-station="${id}">
        <div class="row-between" style="margin-bottom:15px"><p style="color:var(--muted);margin:0">${station.chargers.length} registered chargers</p>
          <button class="btn btn-primary btn-sm" type="button" data-action="add-charger" data-id="${id}">${icon("plus")} Add charger</button></div>
        <div class="charger-list">${rows || emptyCompact("No chargers at this station")}</div>
      </div>
      <footer class="modal-foot"><button class="btn btn-secondary" type="button" data-action="close-modal">Close</button></footer>`, true);
  }

  function refreshChargerDialog() {
    const body = $("#manage-chargers-content, #station-details-content");
    if (!body || $("#review-form :focus", body)) return;
    const station = getStation(body.dataset.station);
    const managing = body.id === "manage-chargers-content";
    if (!station || (managing && currentUser()?.role !== "admin")) return closeModal();
    const { action, id } = document.activeElement?.dataset || {};
    const scroll = body.scrollTop;
    if (managing) manageChargers(station.id);
    else stationDetails(station.id);
    $(`#${body.id}`).scrollTop = scroll;
    $$("#modal-root [data-action]").find(button => button.dataset.action === action && button.dataset.id === id)
      ?.focus({ preventScroll: true });
  }

  function chargerForm(stationId, charger = null) {
    const connectorOptions = connectors.map(type => `<option value="${type}" ${charger?.type === type ? "selected" : ""}>${type}</option>`).join("");
    openModal(`${modalHead(charger ? "Edit charger" : "Add charger")}
      <form id="charger-form">
        <div class="modal-body">
          <input name="stationId" type="hidden" value="${escapeHtml(stationId)}">
          <input name="id" type="hidden" value="${escapeHtml(charger?.id || "")}">
          <div class="form-grid">
            <div class="field"><label>Charger code</label><input name="code" required value="${escapeHtml(charger?.code || "")}" placeholder="CS-A01"></div>
            <div class="field"><label>Connector type</label><select name="type">${connectorOptions}</select></div>
            <div class="field"><label>Power (kW)</label><input name="power" type="number" min="1" required value="${charger?.power ?? ""}"></div>
            <div class="field"><label>Price / kWh</label><input name="price" type="number" min="0" step="any" required value="${charger?.price ?? ""}"></div>
          </div>
        </div>
        <footer class="modal-foot"><button class="btn btn-secondary" type="button" data-action="close-modal">Cancel</button><button class="btn btn-primary" type="submit">Save changes</button></footer>
      </form>`);
  }

  function manageBooking(id) {
    const b = db.bookings.find(x=>x.id===id); if(!b) return;
    if (b.status === "charging" || b.invoice) return;
    openModal(`${modalHead("Update booking status")}<form id="booking-status-form"><div class="modal-body"><input type="hidden" name="id" value="${id}"/><div class="field"><label>Status</label><select name="status">${["confirmed","pending","completed","cancelled"].map(s=>`<option value="${s}" ${b.status===s?"selected":""}>${statusLabel(s)}</option>`).join("")}</select></div><div class="demo-note">${icon("info")}<div>Status changes appear immediately in the Driver dashboard and reports.</div></div></div><footer class="modal-foot"><button class="btn btn-secondary" type="button" data-action="close-modal">Cancel</button><button class="btn btn-primary" type="submit">Save status</button></footer></form>`);
  }

  function confirmDialog(title, text, onConfirm) {
    openModal(`${modalHead(title)}<div class="modal-body"><div class="confirm-icon">${icon("trash")}</div><p class="confirm-copy">${escapeHtml(text)}</p></div><footer class="modal-foot"><button class="btn btn-secondary" type="button" data-action="close-modal">Go back</button><button class="btn btn-danger" type="button" id="confirm-action">Confirm</button></footer>`);
    $("#confirm-action").addEventListener("click", () => runAction(async () => {
      if (await onConfirm() !== false) { closeModal(); render(); }
    }));
  }

  function applyTableFilter(inputId, selectId, rowSelector, emptyId) {
    const query = ($(inputId)?.value||"").trim().toLowerCase(); const status = $(selectId)?.value||""; let visible=0;
    $$(rowSelector).forEach(row=>{ const show=(!query||row.dataset.search.includes(query))&&(!status||row.dataset.status===status); row.hidden=!show; if(show)visible++; });
    const empty=$(emptyId); if(empty) empty.hidden=visible!==0;
  }

  function render(scroll = false) {
    destroyStreetMap();
    lastBookingClock = Date.now();
    applyPreferences();
    let route = getRoute();
    if (route === "contact") {
      history.replaceState(history.state, "", "#home");
      route = "home";
    }
    const publicRoutes = ["home", "about", "how", "privacy", "terms"];
    const authRoutes = ["login", "signup", "forgot"];
    if (publicRoutes.includes(route)) {
      $("#app").innerHTML = ["privacy", "terms"].includes(route) ? legalPage(route) : landingPage(route);
    } else if (route === "admin-invite") {
      $("#app").innerHTML = renderAdminInvite();
    } else if (connecting || accountProblem || (account && !account.emailVerified)) {
      $("#app").innerHTML = accountStatusPage();
    } else if (!session) {
      if (!authRoutes.includes(route)) { location.hash = "login"; return; }
      const auth = route === "signup" ? renderSignup() : route === "forgot" ? renderForgot() : renderLogin();
      $("#app").innerHTML = auth;
    } else if (authRoutes.includes(route) || route === "verify") {
      location.hash = "dashboard";
      return;
    } else {
      $("#app").innerHTML = dashboardShell(route);
      if (route === "dashboard" && currentUser().role === "driver") filterStations();
      for (const [search, status, rows, empty] of tableFilters) {
        if ($(search)) applyTableFilter(search, status, rows, empty);
      }
    }
    const app = $("#app");
    localize(app);
    const currentPage = app.firstElementChild;
    if (currentPage && route !== lastRenderedRoute) {
      if (lastRenderedRoute === undefined) playSiteIntro(currentPage);
      else currentPage.classList.add("route-entry");
      lastRenderedRoute = route;
    }
    refreshChargerDialog();
    startChargingTicker();
    if (scroll) window.scrollTo(0, 0);
  }

  const motionEnabled = () => !window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;

  function playSiteIntro(firstPage) {
    if (!motionEnabled()) return;
    const intro = $("#site-intro");
    firstPage.classList.add("site-opening");
    if (intro) intro.hidden = false;
    const finish = () => {
      if (intro) intro.hidden = true;
      firstPage.classList.remove("site-opening");
      document.removeEventListener("pointerdown", finish, true);
      document.removeEventListener("keydown", finish, true);
    };
    document.addEventListener("pointerdown", finish, true);
    document.addEventListener("keydown", finish, true);
    setTimeout(finish, 1_160);
  }

  function setMobileMenu(open) {
    const shell = $(".app-shell");
    const button = $(".mobile-menu");
    if (!shell || !button) return;
    ui.menuOpen = open;
    shell.classList.toggle("menu-open", open);
    button.setAttribute("aria-expanded", String(open));
    button.setAttribute("aria-label", translate(open ? "Close menu" : "Open menu"));
    if (open) ($(".sidebar .nav-item.active") || $(".sidebar .nav-item"))?.focus();
    else button.focus();
  }


  async function handleFormSubmit(form) {
    const formId=form.getAttribute("id");
    const data=Object.fromEntries(new FormData(form));
    if (await submitFeature(form, data)) return;
    if (["login-form", "signup-form", "forgot-form", "admin-invite-auth-form"].includes(formId)) {
      await submitAuth(form, data);
    } else if (formId === "admin-create-form" && isOwnerAccount(account) && currentUser()?.role === "admin") {
      await submitManagedAdmin(form, data);
    } else if(formId==="booking-form") {
      await saveBooking(data);
    } else if (formId === "station-form") {
      if (!["active", "inactive"].includes(data.status)) return;
      const existing = getStation(data.id);
      if (data.id && !existing) return notify("The selected station could not be found.", "error");
      const values = { name: data.name.trim(), city: data.city.trim(), address: data.address.trim(), status: data.status,
        openHours: data.openHours.trim(), amenities: data.amenities.trim(),
        lat: data.lat === "" ? null : Number(data.lat), lng: data.lng === "" ? null : Number(data.lng) };
      if (!values.name || !values.city || !values.address || !values.openHours) return notify("Complete the required station fields.", "error");
      if ((values.lat === null) !== (values.lng === null)) return notify("Enter both coordinates or leave both blank.", "error");
      const message = existing ? "Station updated" : "Station added";
      if (existing) Object.assign(existing, values);
      else db.stations.push({ id: uid("st"), ...values, chargers: [], createdAt: nowIso() });
      await saveAdmin(message, values.name);
      closeModal();
      render();
      notify(message);
    } else if(formId==="charger-form") {
      const station=getStation(data.stationId);
      if(!station) return notify("The selected station could not be found. Reopen the charger list and try again.","error");
      const chargerIndex=station.chargers.findIndex((charger)=>charger.id===data.id);
      const existing=chargerIndex>=0?station.chargers[chargerIndex]:null;
      if (data.id && !existing) return notify("This charger no longer exists.", "error");
      const values={code:data.code.trim(),type:data.type,power:Number(data.power),price:Number(data.price)};
      if(!values.code) return notify("Enter a charger code.","error");
      if(!Number.isFinite(values.power)||values.power<1) return notify("Power must be at least 1 kW.","error");
      if(!Number.isFinite(values.price)||values.price<0) return notify("Enter a valid price per kWh.","error");
      if(station.chargers.some(c=>c.code.toLowerCase()===values.code.toLowerCase()&&c.id!==data.id)) return notify("This charger code is already used at the station","error");
      if (existing) Object.assign(existing, values);
      else station.chargers.push({ id:uid("ch"), ...values, status:"available" });
      await saveAdmin(existing ? "Charger updated" : "Charger added", values.code);
      closeModal();
      render();
      manageChargers(station.id);
      notify(existing ? "Charger updated" : "Charger added");
    } else if(formId==="booking-status-form") {
      await updateBookingStatus(data);
    } else if(formId==="profile-form") {
      const user=currentUser();
      const phone=normalizePhone(data.phone);
      if (!user) return;
      if(user.role==="driver" && !isValidPhone(phone)) return notify("Mobile number must contain exactly 9 digits and start with 5.","error");
      if (user) await saveProfile(user, data);
    }
  }

  async function submitAuth(form, data) {
    clearFormError(form);
    const invite = form.id === "admin-invite-auth-form" ? adminInviteFromRoute() : null;
    if (form.id === "admin-invite-auth-form" && !invite) return;
    const email = invite?.email || normalizeEmail(data.email);
    if (form.id === "forgot-form") {
      try { await sendReset(email, document.documentElement.lang); }
      catch (error) { if (error.code !== "auth/user-not-found") return authFormError(form, error); }
      notify("If this email has an account, a password reset link will be sent.");
      return;
    }
    const registering = form.id === "signup-form" || (invite && !invite.signingIn);
    const details = registering ? { name: data.name.trim() } : null;
    if (details) {
      if (details.name.length < 3) return showFormError(form, "name", "Enter your full name.");
      if (!isStrongPassword(data.password)) return showFormError(form, "password", "Use at least 8 characters with one letter and one number.");
      if (!invite) {
        Object.assign(details, { phone: normalizePhone(data.phone), vehicle: data.vehicle.trim(), plate: data.plate.trim().toUpperCase() });
        if (!isValidPhone(details.phone)) return showFormError(form, "phone", "Enter exactly 9 digits starting with 5.");
        if (!details.vehicle) return showFormError(form, "vehicle", "Enter a vehicle model and plate.");
        if (!details.plate) return showFormError(form, "plate", "Enter a vehicle model and plate.");
      }
    }
    directAuthAction = true;
    try {
      const user = registering ? await registerAccount(email, data.password) : await signInAccount(email, data.password, data.remember === "on");
      if (details) {
        try { await ensureProfile(user, details); }
        catch (error) {
          console.error("ChargeSpot profile setup", error);
          notify("Account created. If your profile is incomplete, finish it after verification.", "error");
        }
        try { await sendVerification(document.documentElement.lang); notify("Verification email sent"); }
        catch (error) { notify(authErrorText(error), "error"); }
      }
      if (invite && user.emailVerified) await useAdminInvitation(user, invite);
      else {
        if (!invite) location.hash = user.emailVerified ? "dashboard" : "verify";
        await selectAccount(user);
      }
    } catch (error) { authFormError(form, error); }
    finally { directAuthAction = false; }
  }

  async function submitManagedAdmin(form, data) {
    clearFormError(form);
    const name = data.name.trim();
    const email = normalizeEmail(data.email);
    if (name.length < 3) return showFormError(form, "name", "Enter your full name.");
    if (!isStrongPassword(data.password)) return showFormError(form, "password", "Use at least 8 characters with one letter and one number.");
    try {
      const { verificationSent } = await createManagedAdmin({ name, email, password: data.password, language: document.documentElement.lang });
      form.reset();
      if (verificationSent) notify("Admin account created and verification email sent.");
      else notify("Admin account created. The admin can resend verification from the sign-in page.", "error");
    } catch (error) {
      form.elements.password.value = "";
      if (error.code === "chargespot/admin-creation-incomplete") {
        return notify("Check Firebase Authentication and the admin list before trying this email again.", "error");
      }
      if (error.code?.startsWith("auth/")) return authFormError(form, error);
      throw error;
    }
  }

  function authErrorText(error) {
    return ({
      "auth/invalid-credential": "The email or password is incorrect.",
      "auth/wrong-password": "The email or password is incorrect.",
      "auth/user-not-found": "The email or password is incorrect.",
      "auth/email-already-in-use": "An account already exists with this email address.",
      "auth/user-disabled": "This account is suspended. Contact an administrator.",
      "auth/invalid-email": "Enter a valid email address.",
      "auth/weak-password": "Use at least 8 characters with one letter and one number.",
      "auth/too-many-requests": "Too many requests. Wait a moment and try again.",
      "auth/network-request-failed": "Check your internet connection and try again."
    })[error.code] || "Firebase Authentication could not complete the request.";
  }

  function authFormError(form, error) {
    const field = ["auth/invalid-credential", "auth/wrong-password", "auth/weak-password"].includes(error.code) ? "password" : "email";
    if (form.isConnected) showFormError(form, field, authErrorText(error));
    else notify(authErrorText(error), "error");
  }

  function submitFormDirectly(form) {
    if(!form) return notify("This form is unavailable. Close the window and try again.","error");
    if(!form.checkValidity()) {
      form.reportValidity();
      return;
    }
    return runAction(() => handleFormSubmit(form));
  }

  document.addEventListener("submit", (event) => {
    event.preventDefault();
    submitFormDirectly(event.target);
  });

  document.addEventListener("click", (event) => {
    const accountMenu = $(".account-menu[open]");
    if (accountMenu && !accountMenu.contains(event.target)) accountMenu.open = false;
    if(event.target.classList?.contains("modal-backdrop")){closeModal();return;}
    const routeBtn=event.target.closest("[data-route]"); if(routeBtn){event.preventDefault();closeModal();routeTo(routeBtn.dataset.route);return;}
    const btn=event.target.closest("[data-action]"); if(!btn)return; const action=btn.dataset.action;
    if (btn.disabled) return;
    event.preventDefault();
    runAction(() => handleButton(action, btn));
  });

  async function handleButton(action, btn) {
    if (await handleFeatureAction(action, btn)) return;
    if (adminActions.has(action) && currentUser()?.role !== "admin") return;
    if (action === "toggle-password") {
      const input = btn.closest(".password-wrap").querySelector("input");
      const reveal = input.type === "password";
      input.type = reveal ? "text" : "password";
      btn.setAttribute("aria-label", translate(reveal ? "Hide password" : "Show password"));
      return;
    }
    if(action==="toggle-menu"){setMobileMenu(!ui.menuOpen);return;}
    if (action === "logout") {
      const invite = getRoute() === "admin-invite";
      await signOutAccount();
      ui.position = null; ui.stationFilters = {}; ui.stationView = "map"; streetMapView = null;
      if (!invite) routeTo("home");
      notify("Signed out successfully"); return;
    }
    if (action === "resend-verification" && account && !account.emailVerified) {
      try { await sendVerification(document.documentElement.lang); notify("Verification email sent"); }
      catch (error) { notify(authErrorText(error), "error"); }
      return;
    }
    if (["check-verification", "reload-account"].includes(action)) {
      try {
        const updated = await refreshAccount();
        if (action === "check-verification" && updated && !updated.emailVerified) return notify("Your email is still awaiting verification.", "error");
        const invite = adminInviteFromRoute();
        if (updated?.emailVerified && invite) {
          await useAdminInvitation(updated, invite);
          return;
        }
        if (updated?.emailVerified) location.hash = "dashboard";
        await selectAccount(updated);
      } catch (error) { notify(authErrorText(error), "error"); }
      return;
    }
    if (action === "accept-admin-invite") {
      const invite = adminInviteFromRoute();
      if (account?.emailVerified && invite) await useAdminInvitation(account, invite);
      return;
    }
    if (["cancel-admin-invite", "revoke-admin"].includes(action)) {
      if (isOwnerAccount(account) && currentUser()?.role === "admin") await adminAccessAction(action, btn.dataset.id);
      return;
    }
    if(action==="notifications"){openNotifications();return;}
    if(action==="close-modal"){closeModal();return;}
    if(action==="station-details"){stationDetails(btn.dataset.id);return;}
    if(action==="open-booking"){openBooking(btn.dataset.id,btn.dataset.charger);return;}
    if(action==="booking-tab"){switchBookingTab(btn.dataset.tab);return;}
    if(action==="cancel-booking"){cancelBooking(btn.dataset.id);return;}
    if(action==="add-station"){stationForm();return;}
    if (action === "edit-station") {
      const station = getStation(btn.dataset.id);
      if (station) stationForm(station);
      return;
    }
    if (action === "delete-station") {
      const station = getStation(btn.dataset.id);
      if (!station) return;
      if (db.bookings.some(booking => booking.stationId === station.id && bookingIsLive(booking))) {
        return notify("A station with an active or upcoming booking cannot be deleted.", "error");
      }
      confirmDialog("Delete station", `Delete station ${station.name} (${station.address}) and all its chargers?`, async () => {
        if (await deleteStation(station.id, currentUser().name)) notify("Station deleted");
      });
      return;
    }
    if(action==="manage-chargers"){manageChargers(btn.dataset.id);return;}
    if(action==="add-charger"){chargerForm(btn.dataset.id);return;}
    if(action==="edit-charger"){
      const station = getStation(btn.dataset.station);
      const charger = getCharger(station, btn.dataset.id);
      if (charger) chargerForm(station.id, charger);
      return;
    }
    if(action==="delete-charger"){
      const station = getStation(btn.dataset.station);
      const charger = getCharger(station, btn.dataset.id);
      if (!charger) return;
      if (db.bookings.some(booking => booking.chargerId === charger.id && bookingIsLive(booking))) {
        return notify("A charger with an upcoming booking cannot be deleted", "error");
      }
      confirmDialog("Delete charger", `Delete charger ${charger.code}?`, async () => {
        station.chargers = station.chargers.filter(item => item.id !== charger.id);
        for (const task of db.maintenance.filter(task => task.chargerId === charger.id)) {
          task.chargerCode ??= charger.code;
          if (maintenanceIsOpen(task)) task.cancelled = true;
        }
        await saveAdmin("Charger deleted", charger.code);
        notify("Charger deleted");
      });
      return;
    }
    if(action==="manage-booking"){manageBooking(btn.dataset.id);return;}
    if (action === "toggle-user") {
      const user = getUser(btn.dataset.id);
      if (!isDriverProfile(user)) return;
      user.status = user.status === "active" ? "suspended" : "active";
      const message = user.status === "active" ? "User activated" : "User suspended";
      await saveAdmin(message, user.name);
      render(); notify(message); return;
    }
    if(action==="export-report"){exportReport();return;}
  }

  document.addEventListener("keydown", (event) => {
    const modal = $(".modal");
    if (!modal) {
      if (event.key === "Escape") {
        const account = $(".account-menu[open]");
        if (account) {
          account.open = false;
          $("summary", account)?.focus();
        } else if (ui.menuOpen) setMobileMenu(false);
      }
      return;
    }
    if (event.key === "Escape") { event.preventDefault(); closeModal(); return; }
    if (event.key !== "Tab") return;
    const focusable = [...modal.querySelectorAll('a[href], button:not(:disabled), input:not([type=hidden], :disabled), select:not(:disabled), textarea:not(:disabled)')];
    const first = focusable[0];
    const last = focusable.at(-1);
    if (!first) return;
    if (event.shiftKey && (document.activeElement === first || document.activeElement === modal)) {
      event.preventDefault(); last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault(); first.focus();
    }
  });

  document.addEventListener("input", (event) => {
    clearFormError(event.target.closest("form"));
    if (event.target.id === "station-price") updateStationFilters(event.target);
    if(event.target.id==="admin-station-search")applyTableFilter("#admin-station-search","#admin-station-status","#admin-stations-body tr","#admin-stations-empty");
    if(event.target.id==="booking-search")applyTableFilter("#booking-search","#booking-status","#bookings-body tr","#bookings-empty");
    if(event.target.id==="user-search")applyTableFilter("#user-search","#user-status","#users-body tr","#users-empty");
    if (event.target.id === "booking-date" || event.target.id === "booking-time") refreshBookingOptions();
    if (event.target.closest("#maintenance-form")) refreshMaintenanceForm();
  });
  document.addEventListener("change", (event) => {
    if (event.target.id === "overview-period") {
      const days = Number(event.target.value);
      if ([7,14,30].includes(days) && $("#overview-chart")) {
        ui.chartDays = days;
        $("#overview-chart").innerHTML = overviewChart();
        localize($("#overview-chart"));
      }
    }
    if (event.target.id.startsWith("station-") && event.target.matches("select")) updateStationFilters(event.target);
    if (event.target.closest("#booking-form")) refreshBookingOptions();
    if (event.target.closest("#maintenance-form")) refreshMaintenanceForm();
    if (event.target.matches('#report-form [name="period"]')) {
      if (event.target.value === "custom") {
        ui.report = { period:"custom", ...reportRange() };
        event.target.form.elements.from.focus();
      } else {
        ui.report = { period:event.target.value };
        render();
      }
    }
    if(event.target.id==="admin-station-status")applyTableFilter("#admin-station-search","#admin-station-status","#admin-stations-body tr","#admin-stations-empty");
    if(event.target.id==="booking-status")applyTableFilter("#booking-search","#booking-status","#bookings-body tr","#bookings-empty");
    if(event.target.id==="user-status")applyTableFilter("#user-search","#user-status","#users-body tr","#users-empty");
  });

  function exportReport() {
    const header=["booking_id","user","station","charger","start","duration_minutes","status","cost_sar"];
    const rows=reportBookings().map(b=>{const u=getUser(b.userId);const s=getStation(b.stationId);const c=getCharger(s,b.chargerId);return [b.id,u?.name||"",s?.name||"",c?.code||"",b.start,b.duration,b.status,b.cost];});
    const csv="\uFEFF"+[header,...rows].map(row=>row.map(v=>`"${csvValue(v).replaceAll('"','""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], {type:"text/csv;charset=utf-8"});
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const { from, to } = reportRange();
    link.href = url;
    link.download = `chargespot-report-${from || "start"}-to-${to || "end"}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    notify("Report exported as CSV");
  }

  const adminActions = new Set(["add-station","edit-station","delete-station","manage-chargers","add-charger","edit-charger","delete-charger","manage-booking","toggle-user","export-report"]);
  const tableFilters = [
    ["#admin-station-search", "#admin-station-status", "#admin-stations-body tr", "#admin-stations-empty"],
    ["#booking-search", "#booking-status", "#bookings-body tr", "#bookings-empty"],
    ["#user-search", "#user-status", "#users-body tr", "#users-empty"]
  ];
  const connectors = ["CCS2", "Type 2", "CHAdeMO"];
  const photoCar = "assets/charging-hero.jpg";
  const pref = (key) => {
    try { return localStorage.getItem(`chargespot_${key}`); }
    catch { return null; }
  };
  const translate = (text) => document.documentElement.lang === "ar" ? (window.ChargeSpotArabic?.(text) ?? text) : text;
  const act = (action, label, options = "") => `<button type="button" class="btn btn-secondary btn-sm" data-action="${action}" ${options}>${label}</button>`;
  const routeLink = (route, label, classes = "") => `<a class="${classes}" href="#${route}" data-route="${route}">${label}</a>`;
  const localDay = (date = new Date()) => {
    const shifted = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
    return shifted.toISOString().slice(0, 10);
  };
  const localClock = date => [date.getHours(), date.getMinutes()].map(value => String(value).padStart(2, "0")).join(":");

  function localize(root) {
    if (!root) return;
    if (document.documentElement.lang === "ar") {
      root.querySelectorAll("option:not([value])").forEach(option => { option.value = option.textContent; });
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        const original = node.nodeValue.trim();
        if (original && !node.parentElement.closest("textarea, [data-user-content]")) {
          node.nodeValue = node.nodeValue.replace(original, translate(original));
        }
      }
      root.querySelectorAll("[placeholder], [title], [aria-label], [alt]").forEach(el => {
        for (const key of ["placeholder", "title", "aria-label", "alt"]) {
          if (el.hasAttribute(key)) el.setAttribute(key, translate(el.getAttribute(key)));
        }
      });
    }
    root.querySelectorAll("input:not([type=hidden], [type=radio], [type=checkbox]), select, textarea").forEach((control, index) => {
      const label = control.closest(".field")?.querySelector(":scope > label");
      if (label && !label.htmlFor) {
        control.id ||= `field-${root.id}-${index}`;
        label.htmlFor = control.id;
      }
    });
  }

  function applyPreferences() {
    const html = document.documentElement;
    html.lang = pref("language") === "ar" ? "ar" : "en";
    html.dir = html.lang === "ar" ? "rtl" : "ltr";
    html.dataset.theme = pref("theme") === "light" ? "light" : "dark";
  }

  function languagePicker() {
    const active = document.documentElement.lang;
    return `<div class="language-switch" role="group" aria-label="Change language" dir="ltr">${[["ar","العربية"],["en","English"]].map(([code,label])=>`
      <button type="button" data-action="language" data-lang="${code}" lang="${code}" aria-pressed="${active===code}">${label}</button>`).join("")}</div>`;
  }

  function publicNav(route) {
    const links = [["home","Home"],["about","About"]];
    return `<header class="public-nav neon-public"><div class="public-inner">
      ${routeLink("home",brand(),"brand-link")}
      <nav aria-label="Main navigation">${links.map(([key,label])=>`<a class="${route === key ? "active" : ""}" href="#${key}" data-route="${key}" ${route === key ? 'aria-current="page"' : ""}>${label}</a>`).join("")}</nav>
      <div class="public-actions">${languagePicker()}<span class="nav-divider" aria-hidden="true"></span>${session ? routeLink("dashboard","Dashboard","btn btn-primary") : `${routeLink("login","Log in","btn btn-secondary")}${routeLink("signup","Create account","btn btn-primary")}`}</div>
    </div></header>`;
  }

  function publicFooter() {
    return `<footer class="public-footer neon-footer"><div class="public-inner">${routeLink("home",brand(),"brand-link")}
      <span class="copyright">© ${new Date().getFullYear()} ChargeSpot. <span>All rights reserved.</span></span>
      <nav aria-label="Footer">${routeLink("privacy","Privacy Policy")}${routeLink("terms","Terms of Service")}</nav>
    </div></footer>`;
  }

  function homeSections() {
    const sts = session ? db.stations : initialStations(), rows = sts.flatMap(s => s.chargers);
    const stats = [[sts.length,"Stations"],[rows.length,"Chargers"],[new Set(sts.map(s => s.city)).size,"Cities"],[Math.max(0,...rows.map(c => Number(c.power))),"Max power (kW)"]];
    const steps = [["Create an account","Sign up as a driver and add your vehicle.","0% 50%"],["Find a station","Use the map to find a station and pick a connector.","50% 50%"],["Book and charge","Choose a time, confirm, and arrive to a reserved charger.","100% 50%"]];
    const go = currentUser()?.role === "admin" ? "stations" : session ? "dashboard" : "signup";
    const featured = sts.filter(stationIsActive).slice(0, 3).map(s => {
      const av = s.chargers.filter(chargerIsAvailable).length, p = Math.min(...s.chargers.map(c => Number(c.price))), mx = Math.max(...s.chargers.map(c => Number(c.power)));
      return `<article class="fs-card rv"><div class="station-cover" style="--station-frame:${photoFrames.get(s.id) || "50% 50%"}"><span class="cover-badge ${session && !av ? "off" : ""}">${session ? (av ? "Available" : "Unavailable") : "Station preview"}</span></div>
        <div class="fs-body"><h3 data-user-content>${escapeHtml(s.name)}</h3><span class="fs-city" data-user-content>${icon("pin")} ${escapeHtml(s.city)}</span>
        <dl class="result-metrics"><div><dt>Chargers</dt><dd>${session ? `${av}/` : ""}${s.chargers.length}</dd></div><div><dt>Max power</dt><dd>${mx} kW</dd></div><div><dt>SAR / kWh</dt><dd>${Number.isFinite(p) ? p.toFixed(2) : "—"}</dd></div></dl>
        <a class="btn btn-primary" href="#${go}" data-route="${go}">Book now</a></div></article>`;
    }).join("");
    return `<section class="home-sec"><div class="home-stats">${stats.map(([n,l]) => `<article class="rv"><strong data-count="${n}">${n}</strong><span>${l}</span></article>`).join("")}</div></section>
      <section class="home-sec"><div class="sec-head rv"><span class="eyebrow">How it works</span><h2>Pick a station and book in seconds</h2></div>
        <div class="home-steps">${steps.map(([t,d,f],i) => `<article class="rv"><div class="station-cover" style="--station-frame:${f}"><b>${i + 1}</b></div><h3>${t}</h3><p>${d}</p></article>`).join("")}</div></section>
      <section class="home-sec"><div class="sec-head rv"><span class="eyebrow">Featured stations</span><h2>Ready when you are</h2></div><div class="home-featured">${featured}</div>
        <p class="sec-more rv">${routeLink(go, "View all stations", "btn btn-secondary")}</p></section>
      <section class="home-sec"><div class="info-cta rv"><div><h2>Ready to charge smarter?</h2><p>Create a driver account and book your first slot in minutes.</p></div><div class="page-actions">${session ? routeLink("dashboard","Dashboard","btn btn-primary") : `${routeLink("signup","Create account","btn btn-primary")}${routeLink("login","Log in","btn btn-secondary")}`}</div></div></section>`;
  }

  function landingPage(route) {
    if (route === "about" || route === "how") return publicInfoPage(route);
    const features = [
      ["charger","Manage Stations","Add, update, and monitor charging stations and chargers."],
      ["calendar","Booking & Scheduling","Allow drivers to reserve charging slots and manage their bookings."],
      ["chart","Reports & Monitoring","Track station usage and view key performance reports."]
    ];
    return `<div class="neon-landing">${publicNav(route)}<main class="landing">
      <section class="hero">
        <figure class="hero-image" aria-hidden="true"><img src="${photoCar}" alt="" fetchpriority="high"></figure>
        <div class="hero-copy"><span class="eyebrow">${authTag}</span><h1>Manage EV Charging<br><em>Stations Efficiently</em></h1>
        <p>ChargeSpot is a smart platform for managing EV charging stations, handling reservations, and monitoring station performance.</p>
        <div class="page-actions">${session ? routeLink("dashboard","Dashboard","btn btn-primary") : `${routeLink("signup","Create account","btn btn-primary")}${routeLink("login","Log in","btn btn-secondary")}`}</div></div>
      </section>
      <section class="feature-grid neon-features" aria-label="ChargeSpot services">${features.map(([mark,title,description])=>`
        <article><span class="feature-icon">${icon(mark)}</span><div><h2>${title}</h2><p>${description}</p></div></article>`).join("")}</section>${homeSections()}
    </main>${publicFooter()}</div>`;
  }

  function publicInfoPage(route) {
    const act = session ? routeLink("dashboard","Dashboard","btn btn-primary") : `${routeLink("signup","Create account","btn btn-primary")}${routeLink("login","Log in","btn btn-secondary")}`;
    const cta = `<section class="info-cta"><div><h2>Ready to charge smarter?</h2><p>Create a driver account and book your first slot in minutes.</p></div><div class="page-actions">${act}</div></section>`;
    const stats = [["2","User roles"],["3","Steps to book"],["100%","Runs in your browser"]];
    const steps = [["Create an account","Sign up as a driver and add your vehicle."],["Find a station","Use the map to find a station and pick a connector."],["Book and charge","Choose a time, confirm, and arrive to a reserved charger."]];
    const who = [["Drivers","user",["Find stations near you","Reserve a slot in seconds","Track upcoming and past bookings"]],["Station operators","charger",["Manage stations and chargers","Review every booking","Monitor usage and revenue"]]];
    return `${publicNav(route)}<main class="info-page">
      <header class="info-hero"><div><span class="eyebrow">About</span><h1>Smarter charging<br><em>for everyone</em></h1><p>ChargeSpot connects drivers with charging stations and gives operators tools to manage reservations.</p></div><figure class="info-photo"><img src="assets/charging-hero.jpg" alt=""></figure></header>
      <section class="about-stats">${stats.map(([n,l]) => `<article><strong>${n}</strong><span>${l}</span></article>`).join("")}</section>
      <section class="info-block"><h2>How it works</h2><div class="steps">${steps.map(([t,d],i) => `<article><b>${i + 1}</b><h3>${t}</h3><p>${d}</p></article>`).join("")}</div></section>
      <section class="info-block"><h2>Built for</h2><div class="who">${who.map(([t,ic,b]) => `<article><span class="feature-icon">${icon(ic)}</span><h3>${t}</h3><ul>${b.map(x => `<li>${x}</li>`).join("")}</ul></article>`).join("")}</div></section>${cta}
    </main>${publicFooter()}`;
  }
  function legalPage(route) {
    const privacy = route === "privacy";
    const copy = privacy ? [
      "Account details, vehicles and reservations are stored in Firebase. Language and theme are saved in this browser.",
      "Location is requested when you choose Use my location. The position is kept in memory for distance calculations.",
      "Google Maps opens only when you follow its link.",
      "To request deletion of your account or stored records, contact the project owner."
    ] : [
      "ChargeSpot is a demonstration. Reservations do not control physical chargers.",
      "Displayed prices are estimates. Confirm pricing and access with the charging operator.",
      "Use a unique password and keep access to your account email."
    ];
    return `${publicNav()}<main class="legal-page"><h1>${privacy ? "Privacy policy" : "Terms of service"}</h1>${copy.map(p=>`<p>${p}</p>`).join("")}${routeLink("home", "Back to home", "btn btn-secondary")}</main>${publicFooter()}`;
  }

  function storageError(error) {
    console.error("ChargeSpot storage error", error);
    db = structuredClone(savedData);
    if (error.code === "chargespot/slot-taken") {
      notify("This time overlaps another reservation or maintenance.", "error");
    } else if (error.code === "chargespot/stale") {
      notify("This record changed. Refresh and try again.", "error");
    } else if (error.code === "chargespot/maintenance-scheduled") {
      notify("Finish or cancel the scheduled maintenance first.", "error");
    } else if (error.code === "chargespot/station-has-bookings") {
      notify("A station with an active or upcoming booking cannot be deleted.", "error");
    } else {
      notify("Could not save changes to Firestore. Check access and your connection.", "error");
    }
  }

  function pushNotice(userId, title, detail) {
    db.notifications.unshift({ id: uid("note"), userId, title, detail, at: nowIso(), read: false });
  }

  async function saveAdmin(action, detail) {
    const admin = currentUser();
    if (admin?.role !== "admin") throw new Error("Administrator required");
    db.activity.unshift({ id: uid("log"), action, detail, actor: admin.name, at: nowIso() });
    await save();
  }

  function alertAffectedDrivers(station, charger, status) {
    const impacted = new Set(db.bookings.filter(b => b.chargerId === charger.id && bookingIsLive(b)).map(b => b.userId));
    for (const id of impacted) pushNotice(id, "Charger status changed", `${station.name} · ${charger.code} · ${statusLabel(status)}`);
    if (status === "broken") {
      for (const admin of db.users.filter(u => u.role === "admin")) {
        pushNotice(admin.id, "Charger out of service", `${station.name} · ${charger.code}`);
      }
    }
  }

  function unreadCount(user) {
    return db.notifications.filter(n => n.userId === user.id && !n.read).length;
  }

  function notificationContent(user) {
    const notices = db.notifications.filter(n => n.userId === user.id);
    const broken = user.role === "admin" ? db.stations.flatMap(s =>
      s.chargers.filter(c=>c.status === "broken").map(c=>`${s.name} · ${c.code}`)
    ) : [];
    const faults = broken.map(detail=>`<div class="list-row">${statusBadge("broken")}<span>${escapeHtml(detail)}</span></div>`).join("");
    const items = notices.map(n=>`<div class="list-row"><div class="list-main"><strong>${escapeHtml(n.title)}</strong><span>${escapeHtml(n.detail)} · ${formatDate(n.at)}</span></div>${n.read ? "" : `<span class="badge info">Unread</span>`}</div>`).join("");
    return faults + (items || (!faults ? emptyCompact("No new notifications") : ""));
  }

  function notificationPage(user) {
    const action = unreadCount(user) ? act("read-notices","Mark all as read") : "";
    return `${pageHead("Notifications","Booking and charger updates.",action)}<article class="panel">${notificationContent(user)}</article>`;
  }

  function openNotifications() {
    const user = currentUser();
    if (!user) return;
    openModal(`${modalHead("Notifications")}<div class="modal-body">${notificationContent(user)}</div><footer class="modal-foot">${unreadCount(user) ? act("read-notices","Mark all as read") : ""}${act("close-modal","Close")}</footer>`, true);
  }

  function activityPage() {
    return `${pageHead("Activity Log", "Administrative changes recorded in Firestore.")}
      <article class="panel">${db.activity.length ? db.activity.map(entry=>`<div class="list-row">
      <span class="small-icon">${icon("clock")}</span><div class="list-main"><strong>${escapeHtml(entry.action)}</strong><span>${escapeHtml(entry.detail)} · ${escapeHtml(entry.actor)}</span></div><time>${formatDate(entry.at)} · ${formatTime(entry.at)}</time></div>`).join("") : emptyCompact("No administrative activity yet.")}</article>`;
  }

  function stationDirectory() {
    const activeStations = db.stations.filter(stationIsActive);
    const filters = ui.stationFilters;
    const select = (id, label, mark, items) => `<div class="quick-select station-filter">${icon(mark)}<select id="station-${id}" aria-label="${label}">${items.map(([value,text]) => `<option value="${escapeHtml(value)}" ${value === (filters[id] || "") ? "selected" : ""}>${escapeHtml(text)}</option>`).join("")}</select></div>`;
    const mapSelected = ui.stationView === "map";
    return `<section class="driver-stations" id="driver-station-directory" aria-labelledby="driver-station-heading">
      <div class="station-directory-head">
        <h2 class="workspace-heading" id="driver-station-heading">${icon("bolt")} Charging Stations</h2>
        <div class="station-view-switch" role="group" aria-label="Station view">
          <button type="button" data-action="station-view" data-view="list" aria-pressed="${!mapSelected}" aria-controls="station-list-panel">${icon("grid")} List</button>
          <button type="button" data-action="station-view" data-view="map" aria-pressed="${mapSelected}" aria-controls="station-map">${icon("pin")} Map</button>
        </div>
      </div>
      <div id="location-status" class="location-status" role="status"></div>
      <section class="directory-toolbar panel">
        <div class="station-filter-row">
          ${select("city", "City", "pin", [["","All cities"],...[...new Set(activeStations.map(s=>s.city))].map(city=>[city,city])])}
          ${select("connector", "Connector type", "charger", [["","All Charger Types"],...connectors.map(c=>[c,c])])}
          ${select("power", "Minimum power", "bolt", [["","All Power"],["22","22+ kW"],["50","50+ kW"],["100","100+ kW"],["150","150+ kW"]])}
          ${act("locate", icon("pin") + " Use my location")}
        </div>
        <div class="directory-filter-tools">
          <details id="station-filters" ${ui.filtersOpen ? "open" : ""}>
            <summary><span>Filters</span> <span id="active-filter-count" class="filter-count" hidden></span>${icon("chevron")}</summary>
            <div class="directory-filters">
              <div class="field"><label>Maximum SAR / kWh</label><input id="station-price" type="number" inputmode="decimal" min="0" step="any" value="${escapeHtml(filters.price || "")}" placeholder="Any price"></div>
              ${select("availability", "Availability", "bolt", [["","All availability"],["available","Available now"]])}
            </div>
          </details>
          ${act("reset-station-filters", "Clear filters", 'id="station-clear-filters" hidden')}
        </div>
      </section>
      <section id="station-map" class="panel map-panel" ${mapSelected ? "" : "hidden"}></section>
      <div id="station-list-panel" class="directory-results" ${mapSelected ? "hidden" : ""}>
          <div class="directory-results-heading"><h3>Stations</h3></div>
          <section class="stations-grid" id="stations-grid"></section>
          <div id="stations-empty" hidden>${emptyState("search","No results found","Try a different search term or filter.")}</div>
      </div>
    </section>`;
  }

  function updateStationView() {
    const mapSelected = ui.stationView === "map";
    $("#station-map").hidden = !mapSelected;
    $("#station-list-panel").hidden = mapSelected;
    $$("#driver-station-directory [data-view]").forEach(control => {
      control.setAttribute("aria-pressed", String(control.dataset.view === ui.stationView));
    });
    if (mapSelected) {
      mountStreetMap(filteredStations());
      setTimeout(() => streetMap?.invalidateSize(), 0);
    }
  }


  function updateStationFilters(field) {
    if (field.id === "station-city") {
      destroyStreetMap(false);
      streetMapView = null;
    }
    ui.stationFilters[field.id.slice(8)] = field.value;
    filterStations();
  }

  function coordinates(station) {
    if (!station || station.lat == null || station.lng == null || station.lat === "" || station.lng === "") return null;
    const lat = Number(station.lat);
    const lng = Number(station.lng);
    return Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? { lat, lng } : null;
  }

  function distanceTo(station) {
    const point = coordinates(station);
    if (!point || !ui.position) return Infinity;
    const rad = n => n * Math.PI / 180;
    const { lat, lng } = ui.position;
    const a = Math.sin(rad(point.lat - lat) / 2) ** 2 + Math.cos(rad(lat)) * Math.cos(rad(point.lat)) * Math.sin(rad(point.lng - lng) / 2) ** 2;
    return 12742 * Math.asin(Math.sqrt(Math.min(1, a)));
  }

  function distanceLabel(station) {
    const distance = distanceTo(station);
    return Number.isFinite(distance) ? `${new Intl.NumberFormat(document.documentElement.lang, { maximumFractionDigits: 1 }).format(distance)} km` : "";
  }

  function mapsLink(station) {
    const pos = coordinates(station);
    const query = pos ? `${pos.lat},${pos.lng}` : `${station.name} ${station.address} ${station.city}`;
    return `<a class="btn btn-secondary btn-sm" href="https://www.google.com/maps/search/?api=1&amp;query=${encodeURIComponent(query)}" target="_blank" rel="noopener noreferrer">Google Maps</a>`;
  }

  function matchesStationCharger(charger) {
    const f = ui.stationFilters;
    return (!f.connector || charger.type === f.connector) &&
      (!f.power || Number(charger.power) >= Number(f.power)) &&
      (!f.price || Number(charger.price) <= Number(f.price)) &&
      (f.availability !== "available" || chargerIsAvailable(charger));
  }

  function filteredStations() {
    const f = ui.stationFilters;
    const stations = db.stations.filter(station => {
      if (!stationIsActive(station) || (f.city && station.city !== f.city)) return false;
      if (!f.connector && !f.power && !f.price && f.availability !== "available") return true;
      return station.chargers.some(matchesStationCharger);
    });
    return ui.position ? stations.sort((a,b)=>distanceTo(a)-distanceTo(b) || a.name.localeCompare(b.name)) : stations;
  }

  function stationMap(stations) {
    const mapped = stations.map(station => ({ station, point: coordinates(station) })).filter(entry => entry.point);
    const legend = mapped.map(({ station }, index) =>
      act("station-details", `<b>${index + 1}</b> ${escapeHtml(station.name)}`, `data-id="${escapeHtml(station.id)}"`)
    ).join("");
    const message = stations.length ? "No matching stations have coordinates." : "No results found";
    return `<div class="panel-head"><div><h3>Station map</h3><p>Explore streets and select a charging station.</p></div></div>
      <div class="street-map-shell">
        <div id="street-map" class="street-map" role="application" aria-label="Interactive street map of charging stations"></div>
        <div id="street-map-message" class="street-map-message" role="status">Loading street map…</div>
      </div>
      ${legend ? `<div class="map-legend">${legend}</div>` : `<p class="map-note">${message}</p>`}
      <small class="map-note">Map data © OpenStreetMap contributors. Internet connection required.</small>`;
  }

  function destroyStreetMap(preserveView = true) {
    if (!streetMap) return;
    if (preserveView) {
      const center = streetMap.getCenter();
      streetMapView = { center: [center.lat, center.lng], zoom: streetMap.getZoom() };
    }
    streetMap.remove();
    streetMap = null;
  }

  function mountStreetMap(stations) {
    const host = $("#street-map");
    if (!host || ui.stationView !== "map" || streetMap) return;
    const message = $("#street-map-message");
    if (!window.L) {
      if (message) message.textContent = translate("Street map could not load. Check your internet connection and open this project through Live Server.");
      return;
    }
    const mapped = stations.map(station => ({ station, point: coordinates(station) })).filter(entry => entry.point);
    const cityPoint = ui.stationFilters.city && mapped[0]?.point;
    const center = streetMapView?.center || (cityPoint ? [cityPoint.lat, cityPoint.lng] : [24.7136, 46.6753]);
    const zoom = streetMapView?.zoom || (cityPoint ? 12 : 11);
    streetMap = window.L.map(host, { scrollWheelZoom: false }).setView(center, zoom);
    let tileErrors = 0;
    window.L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap contributors</a>'
    }).on("tileload", () => { if (message) message.hidden = true; })
      .on("tileerror", () => {
        if (++tileErrors >= 3 && message) message.textContent = translate("Street tiles could not load. Connect to the internet and use Live Server.");
      }).addTo(streetMap);
    mapped.forEach(({ station, point }, index) => {
      const marker = window.L.marker([point.lat, point.lng], {
        icon: window.L.divIcon({
          className: "street-map-marker",
          html: `<span aria-hidden="true"><b>${index + 1}</b></span>`,
          iconSize: [34, 42],
          iconAnchor: [17, 42]
        }),
        title: station.name,
        alt: station.name
      }).addTo(streetMap);
      marker.bindTooltip(escapeHtml(station.name), { direction: "top", offset: [0, -35] });
      marker.on("click", () => stationDetails(station.id));
    });
    if (ui.position) {
      window.L.circleMarker([ui.position.lat, ui.position.lng], {
        radius: 8, color: "#fff", weight: 2, fillColor: "#389dff", fillOpacity: 1
      }).addTo(streetMap).bindTooltip(translate("Your location"));
    }
    setTimeout(() => streetMap?.invalidateSize(), 0);
  }

  function filterStations() {
    if (!$("#stations-grid")) return;
    const stations = filteredStations();
    $("#stations-grid").innerHTML = stations.map(driverStationCard).join("");
    const map = $("#station-map");
    destroyStreetMap();
    map.innerHTML = stationMap(stations);
    mountStreetMap(stations);
    $("#stations-empty").hidden = Boolean(stations.length);
    const selected = Object.values(ui.stationFilters).filter(Boolean).length;
    const clear = $("#station-clear-filters");
    if (clear) clear.hidden = selected === 0;
    const filterCount = $("#active-filter-count");
    if (filterCount) {
      filterCount.hidden = selected === 0;
      filterCount.textContent = new Intl.NumberFormat(document.documentElement.lang).format(selected);
    }
    $("#location-status").textContent = ui.position ? translate("Sorted by distance. Nearest matching station:") + " " +
      (stations.find(s=>Number.isFinite(distanceTo(s)))?.name || "—") : "";
    localize($("#stations-grid"));
    localize($("#station-map"));
  }

  function locateDriver(button) {
    if (!navigator.geolocation) return notify("Location is unavailable in this browser.", "error");
    button.disabled = true;
    const state = $("#location-status");
    state.textContent = translate("Getting your location…");
    navigator.geolocation.getCurrentPosition(({coords})=>{
      if (!button.isConnected) return;
      ui.position = { lat:coords.latitude, lng:coords.longitude };
      button.disabled = false;
      filterStations();
    }, ()=>{
      if (!button.isConnected) return;
      button.disabled = false;
      state.textContent = translate("Location unavailable. Check browser permissions and try again.");
    }, { maximumAge: 60000, timeout: 12000 });
  }

  function stationExtras(station) {
    const reviews = db.reviews.filter(r=>r.stationId === station.id);
    const mine = reviews.find(r=>r.userId === currentUser()?.id);
    const average = reviews.length ? (reviews.reduce((n,r)=>n+Number(r.score),0)/reviews.length).toFixed(1) : null;
    return `<section class="station-review"><div class="panel-head"><h3>Station reviews</h3>${average ? `<strong>★ ${average} / 5 · ${reviews.length}</strong>` : ""}</div>
      ${reviews.length ? reviews.map(r=>`<div class="list-row"><div class="list-main"><strong data-user-content>${escapeHtml(r.authorName || "Driver")}</strong><span data-user-content>${escapeHtml(r.comment)}</span></div><strong>★ ${r.score}/5</strong></div>`).join("") : emptyCompact("No reviews yet.")}
      ${currentUser()?.role === "driver" && !hasChargedAt(currentUser().id, station.id) ? `<p class="field-hint review-locked">Reviews unlock after you complete a charging session at this station.</p>` : ""}
      ${currentUser()?.role === "driver" && hasChargedAt(currentUser().id, station.id) ? `<form id="review-form"><input type="hidden" name="stationId" value="${escapeHtml(station.id)}"><div class="field"><label>Rating</label><select name="score">${[5,4,3,2,1].map(n=>`<option value="${n}" ${mine?.score===n?"selected":""}>${n} / 5</option>`).join("")}</select></div><div class="field"><label>Comment</label><textarea name="comment" maxlength="600">${escapeHtml(mine?.comment || "")}</textarea></div><button class="btn btn-secondary" type="submit">Save review</button></form>` : ""}</section>`;
  }

  function garage(user) {
    return `${pageHead("My Vehicles", "Add and manage the cars you use for charging.", act("vehicle-edit","Add vehicle"))}<section class="panel garage">
      ${user.vehicles.length ? user.vehicles.map(v=>`<div class="list-row"><span class="small-icon">${icon("car")}</span><div class="list-main"><strong data-user-content>${escapeHtml(v.model)}</strong><span data-user-content>${escapeHtml(v.plate)}</span></div>
      <div class="page-actions">${v.id===user.primaryVehicleId ? '<span class="badge success">Primary vehicle</span>' : act("vehicle-primary","Set as primary",`data-id="${escapeHtml(v.id)}"`)}${act("vehicle-edit","Edit",`data-id="${escapeHtml(v.id)}"`)}${act("vehicle-delete","Remove",`data-id="${escapeHtml(v.id)}"`)}</div></div>`).join("") : emptyCompact("No vehicles added yet.")}</section>`;
  }

  function vehicleForm(id) {
    const vehicle = currentUser().vehicles.find(v=>v.id===id);
    openModal(`${modalHead(vehicle ? "Edit vehicle" : "Add vehicle")}<form id="vehicle-form"><div class="modal-body">
      <input type="hidden" name="id" value="${escapeHtml(vehicle?.id || "")}">
      <div class="field"><label>Vehicle model</label><input name="model" maxlength="80" value="${escapeHtml(vehicle?.model || "")}" required></div>
      <div class="field"><label>License plate</label><input name="plate" maxlength="24" value="${escapeHtml(vehicle?.plate || "")}" required></div>
      </div><footer class="modal-foot">${act("close-modal","Cancel")}<button type="submit" class="btn btn-primary">Save vehicle</button></footer></form>`);
  }

  function primaryVehicle(user, id) {
    const vehicle = user.vehicles.find(v=>v.id===id) || user.vehicles[0];
    user.primaryVehicleId = vehicle?.id || "";
    user.vehicle = vehicle?.model || "";
    user.plate = vehicle?.plate || "";
  }

  async function saveProfile(user, data) {
    if (!data.name.trim()) return notify("Enter your full name.", "error");
    user.name = data.name.trim();
    user.phone = user.role === "driver" ? normalizePhone(data.phone) : data.phone.trim();
    await save();
    render();
    notify("Profile changes saved");
  }

  const windowOverlap = (leftStart, leftEnd, rightStart, rightEnd) => leftStart < rightEnd && leftEnd > rightStart;

  function maintenanceConflict(chargerId, start, end, exclude) {
    return db.maintenance.some(task=>task.id !== exclude && task.chargerId === chargerId && !task.cancelled &&
      windowOverlap(+new Date(start), +new Date(end), +new Date(task.start), +new Date(task.finishedAt || task.end)));
  }

  function bookingConflict(chargerId, start, duration, exclude) {
    return hasConflict(chargerId,start,duration,exclude) ||
      maintenanceConflict(chargerId,start,new Date(+new Date(start) + duration*60000));
  }

  function bookingCost(charger, duration) {
    return Number((Number(charger.power) * Number(duration) / 60 * Number(charger.price)).toFixed(2));
  }

  async function startCharging(bookingId) {
    const user = currentUser();
    const booking = db.bookings.find(item => item.id === bookingId && item.userId === user?.id);
    if (user?.role !== "driver" || !booking || !bookingCanStart(booking)) {
      return notify("Charging can only start during the reserved time.", "error");
    }
    if (activeChargingBooking(user.id)) return notify("Another charging session is already active.", "error");
    const station = getStation(booking.stationId);
    const charger = getCharger(station, booking.chargerId);
    if (!charger) return notify("This charger no longer exists.", "error");
    if (!stationIsActive(station) || charger.status === "broken") return notify("This charger is out of service.", "error");
    const now = Date.now();
    if (maintenanceConflict(charger.id, now, now + 1)) return notify("This charger is under maintenance.", "error");
    const startedAt = nowIso();
    booking.status = "charging";
    booking.startedAt = startedAt;
    booking.powerKw = Number(booking.powerKw ?? charger.power);
    booking.unitPrice = Number(booking.unitPrice ?? charger.price);
    await save();
    render();
    notify("Charging session started");
  }

  function finalizeChargingSession(booking, endedAt) {
    const station = getStation(booking.stationId);
    const charger = getCharger(station, booking.chargerId);
    const startedMs = +new Date(booking.startedAt);
    const finishedMs = Math.max(startedMs, Math.min(endedAt, bookingEnd(booking)));
    const durationSeconds = (finishedMs - startedMs) / 1000;
    const powerKw = Number(booking.powerKw ?? charger?.power ?? 0);
    const unitPrice = Number(booking.unitPrice ?? charger?.price ?? 0);
    const energyKwh = powerKw * durationSeconds / 3600;
    const total = Number((energyKwh * unitPrice).toFixed(2));
    booking.status = "completed";
    booking.endedAt = new Date(finishedMs).toISOString();
    booking.cost = total;
    booking.invoice = {
      issuedAt: nowIso(),
      startedAt: new Date(startedMs).toISOString(),
      endedAt: booking.endedAt,
      durationSeconds,
      powerKw,
      energyKwh,
      unitPrice,
      total
    };
  }

  async function settleBooking(booking, now) {
    const end = bookingEnd(booking);
    if (booking.status === "charging") {
      finalizeChargingSession(booking, end);
      await save();
      if (booking.userId === currentUser()?.id) {
        ui.bookingTab = "past";
        render();
        if (!$("#modal-root").firstElementChild) openInvoice(booking.id);
        return;
      }
    } else if (bookingIsReserved(booking) && end <= now) {
      booking.status = "expired";
      booking.endedAt = new Date(end).toISOString();
      booking.cost = 0;
      await save();
    }
    render();
  }

  function openInvoice(bookingId) {
    const booking = db.bookings.find(item => item.id === bookingId && item.userId === currentUser()?.id);
    if (!booking?.invoice) return notify("No invoice was issued for this booking.", "error");
    const station = getStation(booking.stationId);
    const charger = getCharger(station, booking.chargerId);
    const invoice = booking.invoice;
    openModal(`${modalHead("Charging invoice")}<div class="modal-body invoice-sheet">
      <div class="invoice-heading"><span>${icon("bolt")}</span><div><strong>ChargeSpot</strong><small><span>Invoice</span> #${escapeHtml(booking.id.slice(-7).toUpperCase())}</small></div></div>
      <div class="invoice-location"><strong data-user-content>${escapeHtml(station?.name || "Deleted station")}</strong><span>${escapeHtml(charger?.code || "Charger")} · ${invoice.powerKw} kW</span></div>
      <dl class="invoice-lines"><div><dt>Charging duration</dt><dd>${formatSessionDuration(invoice.durationSeconds)}</dd></div><div><dt>Energy delivered</dt><dd>${Number(invoice.energyKwh).toLocaleString(document.documentElement.lang === "ar" ? "ar-SA" : "en", {maximumFractionDigits:3})} kWh</dd></div><div><dt>Unit price</dt><dd>${formatMoney(invoice.unitPrice)} / kWh</dd></div><div class="invoice-total"><dt>Final total</dt><dd>${formatMoney(invoice.total)}</dd></div></dl>
      <p class="invoice-period">${formatDate(invoice.startedAt)} · ${formatTime(invoice.startedAt)} – ${formatTime(invoice.endedAt)}</p>
    </div><footer class="modal-foot"><button class="btn btn-primary" type="button" data-action="close-modal">Close</button></footer>`);
  }

  async function endCharging(bookingId) {
    const booking = db.bookings.find(item => item.id === bookingId && item.userId === currentUser()?.id && item.status === "charging");
    if (!booking) return notify("No active charging session was found.", "error");
    finalizeChargingSession(booking, Date.now());
    await save();
    ui.bookingTab = "past";
    render();
    openInvoice(booking.id);
    notify("Charging session ended");
  }

  function updateChargingTimers() {
    const now = Date.now();
    const crossed = time => lastBookingClock < time && time <= now;
    const user = currentUser();
    const dueBooking = user && db.bookings.find(booking => bookingBlocksSlot(booking) && bookingEnd(booking) <= now);
    const dueMaintenance = user?.role === "admin" && db.maintenance.find(task => maintenanceIsOpen(task) && +new Date(task.end) <= now);
    if (dueBooking || dueMaintenance) {
      runAction(() => dueBooking ? settleBooking(dueBooking, now) : completeMaintenance(dueMaintenance.id));
    } else if (Math.floor(lastBookingClock / SLOT_MS) !== Math.floor(now / SLOT_MS) || maintenanceClockNeedsRender(now, crossed)) {
      render();
      return;
    }
    lastBookingClock = now;
    for (const timer of $$("[data-countdown-target]")) {
      timer.textContent = countdownTime(Number(timer.dataset.countdownTarget), now);
    }
    const booking = activeChargingBooking();
    if (!booking) return;
    const elapsed = $("#charging-elapsed");
    const remaining = $("#charging-remaining");
    if (elapsed) elapsed.textContent = formatTimer((now - +new Date(booking.startedAt)) / 1000);
    if (remaining) remaining.textContent = formatTimer(Math.ceil((bookingEnd(booking) - now) / 1000));
  }

  function startChargingTicker() {
    clearInterval(chargingTicker);
    chargingTicker = setInterval(updateChargingTimers, 1000);
  }

  const bookingDurations = [30, 60, 90, 120];

  function readBookingStart(day, time) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time)) return null;
    const start = new Date(`${day}T${time}:00`);
    return Number.isFinite(+start) && localDay(start) === day && localClock(start) === time ? start : null;
  }

  function bookingTimeError(station, charger, start, duration) {
    if (!stationIsActive(station) || !chargerIsOperational(charger)) return "The charger or booking is no longer available.";
    if (!start) return "Choose a valid date and start time.";
    if (+start % SLOT_MS !== 0) return "Choose a start time on a 15-minute boundary.";
    if (+start <= Date.now()) return "Choose a time in the future";
    if (!bookingDurations.includes(duration)) return "Choose a booking duration.";
    if (bookingConflict(charger.id, start, duration)) return "This time overlaps another reservation or maintenance.";
    return "";
  }

  function bookingDialog(stationId, chargerId = "") {
    const user = currentUser();
    const station = getStation(stationId);
    if (user?.role !== "driver" || !stationIsActive(station)) return notify("This station is unavailable.", "error");
    const bookable = station.chargers.filter(chargerIsOperational);
    if (!bookable.length) return notify("No chargers are currently available at this station", "error");
    const date = futureQuarterHour();
    const filters = ui.stationFilters;
    const preferred = bookable.find(c=>c.id===chargerId) || bookable.find(c=>
      (!filters.connector || c.type===filters.connector) && Number(c.power)>=Number(filters.power || 0) &&
      (!filters.price || Number(c.price)<=Number(filters.price)));
    const selected = preferred || bookable[0];
    const vehicleId = user.primaryVehicleId;
    const vehicleOptions = [["","No vehicle selected"],...user.vehicles.map(v=>[v.id,`${v.model} · ${v.plate}`])];
    openModal(`${modalHead("Reserve a charging time")}
      <form id="booking-form">
        <div class="modal-body booking-body">
          <input type="hidden" name="stationId" value="${escapeHtml(station.id)}">
          <div class="booking-station">
            <span class="booking-station-icon" aria-hidden="true">${icon("pin")}</span>
            <div data-user-content><strong>${escapeHtml(station.name)}</strong>
              <span>${escapeHtml([station.city, station.address].filter(Boolean).join(" · "))}</span></div>
          </div>
          <div class="book-layout">
            <fieldset class="booking-chargers">
              <legend>Select a charger</legend>
              <div class="charger-list">${bookable.map(charger => `<label class="charger-item charger-choice">
                <input type="radio" name="chargerId" value="${escapeHtml(charger.id)}" ${charger.id === selected.id ? "checked" : ""} required>
                <span class="small-icon" aria-hidden="true">${icon("charger")}</span>
                <span class="list-main"><strong data-user-content>${escapeHtml(charger.code)} · ${escapeHtml(charger.type)}</strong>
                  <span>${charger.power} kW · ${formatMoney(charger.price)} / kWh</span></span>
                <span class="choice-check" aria-hidden="true">${icon("check")}</span>
              </label>`).join("")}</div>
            </fieldset>
            <section class="booking-details" aria-labelledby="booking-details-heading">
              <h4 id="booking-details-heading">Charging appointment</h4>
              <div class="booking-time-grid">
                <div class="field"><label for="booking-date">Date</label><input id="booking-date" name="date" type="date" required min="${localDay()}" value="${localDay(date)}" aria-describedby="slot-feedback"></div>
                <div class="field"><label for="booking-time">Start time</label><input id="booking-time" name="time" type="time" step="900" required value="${localClock(date)}" aria-describedby="slot-feedback"></div>
                <div class="field"><label for="booking-duration">Duration</label><select id="booking-duration" name="duration">${bookingDurations.map(minutes => `<option value="${minutes}" ${minutes === 60 ? "selected" : ""}>${minutes} minutes</option>`).join("")}</select></div>
                <div class="field"><label for="booking-vehicle">Vehicle</label><select id="booking-vehicle" name="vehicleId">${vehicleOptions.map(([id, name]) => `<option value="${escapeHtml(id)}" ${vehicleId === id ? "selected" : ""}>${escapeHtml(name)}</option>`).join("")}</select></div>
              </div>
              <p class="booking-end"><span>Booking ends</span><strong id="booking-end-time">—</strong></p>
              <p class="field-hint">Reservations start every 15 minutes.</p><p id="slot-feedback" class="field-hint" role="status"></p>
              <div class="booking-estimate" aria-live="polite">
                <div><span>Unit price</span><strong id="estimated-unit-price">—</strong></div>
                <div class="booking-estimate-total"><span>Estimated cost for the full booking</span><strong id="estimated-cost">—</strong></div>
                <small>Final total is based on the actual charging time.</small>
              </div>
            </section>
          </div>
        </div>
        <footer class="modal-foot booking-footer">${act("close-modal","Cancel")}<button type="submit" class="btn btn-primary">Confirm booking</button></footer>
      </form>`, true);
    refreshBookingOptions();
  }

  function refreshBookingOptions() {
    const form = $("#booking-form");
    if (!form) return;
    const data = Object.fromEntries(new FormData(form));
    const station = getStation(data.stationId);
    const charger = getCharger(station, data.chargerId);
    const duration = Number(data.duration);
    const start = readBookingStart(data.date, data.time);
    const error = bookingTimeError(station, charger, start, duration);
    const end = start && bookingDurations.includes(duration) ? new Date(+start + duration * 60_000) : null;
    const endLabel = end ? (localDay(end) === data.date ? formatTime(end) : `${formatDate(end, { year: false })} · ${formatTime(end)}`) : "—";
    const fields = {
      "#estimated-cost": charger && bookingDurations.includes(duration) ? formatMoney(bookingCost(charger, duration)) : "—",
      "#estimated-unit-price": charger ? `${formatMoney(charger.price)} / kWh` : "—",
      "#booking-end-time": endLabel,
      "#slot-feedback": error ? translate(error) : ""
    };
    for (const [selector, value] of Object.entries(fields)) {
      const element = $(selector, form);
      if (element.textContent !== value) element.textContent = value;
    }
    $('button[type="submit"]', form).disabled = Boolean(error);
  }

  async function saveBooking(data) {
    const user = currentUser();
    const station = getStation(data.stationId);
    const charger = getCharger(station,data.chargerId);
    if (user?.role !== "driver") {
      return notify("The charger or booking is no longer available.", "error");
    }
    const start = readBookingStart(data.date, data.time);
    const duration = Number(data.duration);
    const error = bookingTimeError(station, charger, start, duration);
    if (error) {
      refreshBookingOptions();
      return notify(error, "error");
    }
    const vehicle = user.vehicles.find(v=>v.id===data.vehicleId);
    const estimatedCost = bookingCost(charger,duration);
    const values = { start:start.toISOString(), chargerId:charger.id, duration, cost:estimatedCost, estimatedCost,
      powerKw:Number(charger.power), unitPrice:Number(charger.price),
      vehicleId:vehicle?.id || "", vehicleLabel:vehicle ? `${vehicle.model} · ${vehicle.plate}` : "" };
    db.bookings.push({ ...values, id:uid("bk"), userId:user.id, stationId:station.id, createdAt:nowIso(), status:"confirmed" });
    const title = "Booking confirmed";
    pushNotice(user.id,title,`${station.name} · ${formatDate(start)} · ${formatTime(start)}`);
    await save();
    closeModal();
    ui.bookingTab = "upcoming";
    routeTo("bookings");
    showBookingSuccess();
    notify(title);
  }

  function showBookingSuccess() {
    const layer = $("#booking-success-layer");
    if (!layer) return;
    const mark = document.createElement("span");
    mark.className = "booking-success-mark";
    mark.innerHTML = icon("check");
    layer.replaceChildren(mark);
    setTimeout(() => mark.remove(), 900);
  }

  function cancelBooking(id) {
    const booking = db.bookings.find(b=>b.id===id && b.userId===currentUser()?.id && bookingCanCancel(b));
    if (!booking) return;
    confirmDialog("Cancel booking","Cancel this booking? The time will become available to other drivers.",async () => {
      const current = db.bookings.find(b=>b.id===id && b.userId===currentUser()?.id && bookingCanCancel(b));
      if (!current) return false;
      current.status = "cancelled";
      pushNotice(current.userId,"Booking cancelled",getStation(current.stationId)?.name || "");
      await save();
      notify("Booking cancelled");
    });
  }

  async function updateBookingStatus(data) {
    const booking = db.bookings.find(b=>b.id===data.id);
    if (!booking || booking.status === "charging" || booking.invoice || !["confirmed","pending","completed","cancelled"].includes(data.status)) return;
    if (data.status === booking.status) { closeModal(); return; }
    const persist = async () => {
      const record = db.bookings.find(b=>b.id===data.id);
      if (!record || record.status === "charging" || record.invoice) return false;
      if (bookingBlocksSlot(data) && !bookingBlocksSlot(record)) {
        const station = getStation(record.stationId);
        if (bookingStart(record) <= Date.now() || !stationIsActive(station) || !chargerIsOperational(getCharger(station, record.chargerId)) ||
            bookingConflict(record.chargerId,record.start,record.duration,record.id)) {
          notify("Cannot reopen this booking because the charger is unavailable.", "error");
          return false;
        }
      }
      record.status = data.status;
      if (bookingBlocksSlot(record)) delete record.endedAt;
      pushNotice(record.userId,"Booking status updated",statusLabel(record.status));
      await saveAdmin("Booking status updated", `${record.id} · ${record.status}`);
      notify("Booking status updated");
      return true;
    };
    if (data.status === "cancelled") confirmDialog("Cancel booking", "Cancel this reservation for the driver?", persist);
    else if (await persist()) { closeModal(); render(); }
  }

  function maintenanceIsOpen(task) { return !task.cancelled && !task.finishedAt; }
  const maintenanceCanCancel = (task, now = Date.now()) => maintenanceIsOpen(task) && +new Date(task.start) > now;

  function hasOpenMaintenance(chargerId, now = Date.now()) {
    return db.maintenance.some(task => task.chargerId === chargerId &&
      maintenanceIsOpen(task) && +new Date(task.end) > now);
  }

  async function setChargerMaintenance(stationId, chargerId, status, message = "Charger status changed") {
    const station = getStation(stationId);
    const charger = getCharger(station, chargerId);
    if (!charger || charger.status === status || !["available", "broken"].includes(status)) return render();
    if (status === "available" && hasOpenMaintenance(charger.id)) {
      render();
      return notify("Finish or cancel the scheduled maintenance first.", "error");
    }
    charger.status = status;
    if (status === "broken") charger.faultId = uid("fault");
    else delete charger.faultId;
    alertAffectedDrivers(station, charger, status);
    await saveAdmin(message, `${station.name} · ${charger.code} · ${statusLabel(status)}`);
    render();
    notify(message);
  }

  async function cancelFaultReport(stationId, chargerId, faultId) {
    const charger = getCharger(getStation(stationId), chargerId);
    if (charger?.status !== "broken" || charger.faultId !== faultId) {
      return notify("This fault report is no longer open.", "error");
    }
    await setChargerMaintenance(stationId, chargerId, "available", "Fault report cancelled");
  }

  function finishMaintenanceTask(task, finishedAt) {
    task.finishedAt = new Date(finishedAt).toISOString();
    const charger = getCharger(getStation(task.stationId), task.chargerId);
    task.chargerCode ??= charger?.code;
    if (charger?.status === "broken" && task.faultId && charger.faultId === task.faultId) {
      charger.status = "available";
      delete charger.faultId;
    }
  }

  function maintenanceClockNeedsRender(now, crossed) {
    const visible = getRoute() === "maintenance" && currentUser()?.role === "admin";
    return db.maintenance.some(task => maintenanceIsOpen(task) &&
      (+new Date(task.end) <= now || (visible && crossed(+new Date(task.start)))));
  }

  function maintenanceRow(task, now) {
    const station = getStation(task.stationId);
    const charger = getCharger(station, task.chargerId);
    const finished = Boolean(task.finishedAt);
    const start = +new Date(task.start);
    const running = !finished && start <= now;
    const target = running ? +new Date(task.end) : start;
    const end = task.finishedAt || task.end;
    const id = `data-id="${escapeHtml(task.id)}"`;
    return `<div class="maintenance-row">
      <div class="maintenance-row-main"><span class="small-icon" aria-hidden="true">${icon("settings")}</span><div class="list-main">
        <strong data-user-content>${escapeHtml(station?.name || "Deleted station")} · ${escapeHtml(task.chargerCode || charger?.code || "Charger")}</strong>
        <span>${formatDate(task.start)} · ${formatTime(task.start)} – ${formatDate(end)} · ${formatTime(end)}</span>
        ${task.note ? `<span data-user-content>${escapeHtml(task.note)}</span>` : ""}
      </div></div>
      ${finished ? `<span class="badge success">Service completed</span>` : `
        ${countdown(target, now, running ? "Time remaining" : "Starts in")}
        <div class="maintenance-actions">
          ${running
            ? `<button class="btn btn-primary btn-sm" type="button" data-action="finish-maintenance" ${id}>Finish maintenance</button>`
            : act("cancel-maintenance","Cancel schedule",id)}
        </div>`}
    </div>`;
  }

  function maintenancePage() {
    const now = Date.now();
    const schedule = db.maintenance.filter(maintenanceIsOpen).sort((a,b) => a.start.localeCompare(b.start));
    const done = db.maintenance.filter(task => task.finishedAt && !task.cancelled).sort((a,b) => b.finishedAt.localeCompare(a.finishedAt));
    const faults = db.stations.flatMap(station => station.chargers
      .filter(charger => charger.status === "broken" && charger.faultId && !hasOpenMaintenance(charger.id, now))
      .map(charger => {
        const attrs = `data-station="${escapeHtml(station.id)}" data-id="${escapeHtml(charger.id)}"`;
        return `<div class="maintenance-row">
          <div class="maintenance-row-main"><span class="small-icon" aria-hidden="true">${icon("charger")}</span><div class="list-main">
            <strong data-user-content>${escapeHtml(charger.code)}</strong><span data-user-content>${escapeHtml(station.name)}</span>
          </div></div>
          <div class="maintenance-actions">
            ${act("cancel-fault-report", "Cancel fault report", `${attrs} data-fault-id="${escapeHtml(charger.faultId)}"`)}
            <button class="btn btn-primary btn-sm" type="button" data-action="schedule-maintenance" ${attrs}>Schedule maintenance</button>
          </div></div>`;
      })).join("");
    return `<div class="page-head"><div><h2>Maintenance</h2></div></div>
      <div class="maintenance-panels">
        <section class="panel maintenance-panel" id="maintenance-faults"><div class="panel-head"><h3>Fault reports</h3></div>
          ${faults || emptyCompact("No unscheduled fault reports.")}</section>
        <section class="panel maintenance-panel" id="maintenance-schedule"><div class="panel-head"><h3>Service schedule</h3></div>
          ${schedule.map(task => maintenanceRow(task, now)).join("") || emptyCompact("No maintenance windows scheduled.")}</section>
        <section class="panel maintenance-panel" id="maintenance-completed"><div class="panel-head"><h3>Completed maintenance</h3></div>
          ${done.map(task => maintenanceRow(task, now)).join("") || emptyCompact("No completed maintenance yet.")}</section>
      </div>`;
  }

  function futureQuarterHour() {
    const quarterHour = 15 * 60_000;
    return new Date(Math.ceil((Date.now() + 5 * 60_000) / quarterHour) * quarterHour);
  }

  function maintenanceTimeFields(prefix, title, value) {
    return `<fieldset class="maintenance-time-card">
      <legend>${title}</legend>
      <div class="booking-time-grid">
        <div class="field"><label for="maintenance-${prefix}-date">Date</label><input type="date" id="maintenance-${prefix}-date" name="${prefix}Date" value="${localDay(value)}" min="${localDay()}" required aria-describedby="maintenance-feedback"></div>
        <div class="field"><label for="maintenance-${prefix}-time">Time</label><input type="time" step="60" id="maintenance-${prefix}-time" name="${prefix}Time" value="${localClock(value)}" required aria-describedby="maintenance-feedback"></div>
      </div>
    </fieldset>`;
  }

  function maintenanceForm(stationId, chargerId) {
    const station = getStation(stationId);
    const charger = getCharger(station, chargerId);
    const faultError = maintenanceFaultError(charger, charger?.faultId);
    if (faultError) return notify(faultError, "error");
    const start = futureQuarterHour();
    const end = new Date(+start + 60 * 60_000);
    openModal(`${modalHead("Schedule maintenance")}<form id="maintenance-form">
      <div class="modal-body maintenance-form-body">
        <input type="hidden" name="stationId" value="${escapeHtml(station.id)}">
        <input type="hidden" name="charger" value="${escapeHtml(charger.id)}">
        <input type="hidden" name="faultId" value="${escapeHtml(charger.faultId)}">
        <div class="booking-station">
          <span class="booking-station-icon" aria-hidden="true">${icon("charger")}</span>
          <div data-user-content><strong>${escapeHtml(charger.code)}</strong><span>${escapeHtml(station.name)}</span></div>
        </div>
        <div class="maintenance-time-layout">
          ${maintenanceTimeFields("start","Maintenance start",start)}
          ${maintenanceTimeFields("end","Maintenance end",end)}
        </div>
        <div class="maintenance-duration">
          <div class="maintenance-actions"><span>Quick duration</span>
            ${act("maintenance-duration","30 minutes",'data-minutes="30"')}
            ${act("maintenance-duration","60 minutes",'data-minutes="60"')}
            ${act("maintenance-duration","120 minutes",'data-minutes="120"')}
          </div>
          <strong id="maintenance-duration-value" dir="ltr">—</strong>
        </div>
        <p id="maintenance-feedback" class="field-hint" role="status"></p>
        <div class="field"><label for="maintenance-note">Service notes</label><textarea id="maintenance-note" name="note" maxlength="600" rows="2"></textarea></div>
      </div>
      <footer class="modal-foot booking-footer">${act("close-modal","Cancel")}<button class="btn btn-primary" type="submit">Save schedule</button></footer>
    </form>`, true);
    refreshMaintenanceForm();
  }

  function maintenanceFaultError(charger, faultId) {
    if (charger?.status !== "broken" || !faultId || charger.faultId !== faultId) return "Schedule maintenance from an open fault report.";
    if (hasOpenMaintenance(charger.id)) return "This charger already has a maintenance appointment.";
    return "";
  }

  function maintenanceWindowError(charger, faultId, start, end) {
    const faultError = maintenanceFaultError(charger, faultId);
    if (faultError) return faultError;
    if (!start || !end || +start <= Date.now() || +end <= +start) return "Choose a future start and an end after it.";
    if (maintenanceConflict(charger.id,start,end) || hasConflict(charger.id,start,(end-start)/60_000)) {
      return "This window overlaps a booking or scheduled maintenance.";
    }
    return "";
  }

  function refreshMaintenanceForm() {
    const form = $("#maintenance-form");
    if (!form) return;
    const data = Object.fromEntries(new FormData(form));
    const station = getStation(data.stationId);
    const start = readBookingStart(data.startDate, data.startTime);
    const end = readBookingStart(data.endDate, data.endTime);
    const error = maintenanceWindowError(getCharger(station, data.charger), data.faultId, start, end);
    const feedback = $("#maintenance-feedback", form);
    const message = error ? translate(error) : "";
    if (feedback.textContent !== message) feedback.textContent = message;
    $("#maintenance-duration-value", form).textContent = start && end && end > start ? formatTimer((end - start) / 1000) : "—";
    $('button[type="submit"]', form).disabled = Boolean(error);
  }

  function applyMaintenanceDuration(minutes) {
    const form = $("#maintenance-form");
    if (!form || ![30, 60, 120].includes(minutes)) return;
    const start = readBookingStart(form.elements.startDate.value, form.elements.startTime.value);
    if (!start) return notify("Choose a valid date and start time.", "error");
    const end = new Date(+start + minutes * 60_000);
    form.elements.endDate.value = localDay(end);
    form.elements.endTime.value = localClock(end);
    refreshMaintenanceForm();
  }

  async function saveMaintenance(data) {
    const station = getStation(data.stationId);
    const charger = getCharger(station, data.charger);
    const start = readBookingStart(data.startDate, data.startTime);
    const end = readBookingStart(data.endDate, data.endTime);
    const error = maintenanceWindowError(charger, data.faultId, start, end);
    if (error) { refreshMaintenanceForm(); return notify(error, "error"); }
    db.maintenance.push({ id:charger.faultId, stationId:station.id, chargerId:charger.id, chargerCode:charger.code,
      faultId:charger.faultId, start:start.toISOString(), end:end.toISOString(), note:(data.note || "").trim() });
    await saveAdmin("Maintenance scheduled",`${station.name} · ${charger.code}`);
    closeModal(); render(); notify("Maintenance scheduled");
  }

  async function completeMaintenance(taskId) {
    const now = Date.now();
    const task = db.maintenance.find(item => item.id === taskId && maintenanceIsOpen(item));
    if (!task || !(+new Date(task.start) <= now)) return render();
    finishMaintenanceTask(task, Math.min(now, +new Date(task.end)));
    await saveAdmin("Service completed", getCharger(getStation(task.stationId), task.chargerId)?.code || "");
    render(); notify("Service completed");
  }

  function cancelMaintenance(taskId) {
    if (!db.maintenance.some(task => task.id === taskId && maintenanceCanCancel(task))) return render();
    confirmDialog("Cancel schedule", "Cancel this scheduled maintenance?", async () => {
      const task = db.maintenance.find(item => item.id === taskId && maintenanceCanCancel(item));
      if (!task) {
        closeModal();
        render();
        notify("A maintenance appointment can only be cancelled before it starts.", "error");
        return false;
      }
      task.cancelled = true;
      const charger = getCharger(getStation(task.stationId), task.chargerId);
      if (charger?.status === "broken" && charger.faultId === task.faultId && task.id === task.faultId) {
        charger.faultId = uid("fault");
      }
      await saveAdmin("Maintenance cancelled", charger?.code || "");
      notify("Maintenance cancelled");
    });
  }

  function reportRange() {
    const {period, from, to} = ui.report;
    if (period === "custom") return { from, to };
    const now = new Date();
    if (period === "day") return { from:localDay(now), to:localDay(now) };
    const month = period === "year" ? 0 : now.getMonth();
    return { from:localDay(new Date(now.getFullYear(),month,1)), to:localDay(now) };
  }

  function reportBookings() {
    const {from,to} = reportRange();
    return db.bookings.filter(b=>{
      const day = localDay(new Date(b.start));
      return (!from || day >= from) && (!to || day <= to);
    });
  }

  function reportsPage() {
    const {from,to} = reportRange();
    const rows = reportBookings();
    const completed = rows.filter(b=>b.status === "completed");
    const cost = completed.reduce((sum,b)=>sum+Number(b.cost || 0),0);
    const counts = ["confirmed","pending","completed","cancelled"].map(status=>[status,rows.filter(b=>b.status===status).length]);
    const maximum = Math.max(1,...counts.map(([,value])=>value));
    const periodOptions = [["day","Daily"],["month","Monthly"],["year","Yearly"],["custom","Custom range"]];
    return `${pageHead("Reports & Analytics", "Booking totals use the scheduled session date.",act("export-report","Export CSV"))}
      <form class="panel report-controls" id="report-form">
      <div class="field"><label>Period</label><select name="period">${periodOptions.map(([v,t])=>`<option value="${v}" ${ui.report.period===v?"selected":""}>${t}</option>`).join("")}</select></div>
      <div class="field"><label>From</label><input type="date" name="from" value="${from || ""}" required></div><div class="field"><label>To</label><input type="date" name="to" value="${to || ""}" required></div>
      <button type="submit" class="btn btn-primary">Apply range</button></form>
      <section class="stats-grid">${statCard("Bookings",rows.length,"calendar")}${statCard("Completed sessions",completed.length,"check")}${statCard("Recorded revenue",formatMoney(cost),"money")}${statCard("Average session value",formatMoney(completed.length?cost/completed.length:0),"chart")}</section>
      <section class="report-grid"><article class="panel"><div class="panel-head"><h3>Bookings by status</h3></div>
      ${rows.length ? counts.map(([status,value])=>`<div class="report-bar"><div class="progress-row-head"><span>${statusLabel(status)}</span><strong>${value}</strong></div><div class="progress-track"><div class="progress-fill" style="width:${100*value/maximum}%"></div></div></div>`).join("") : emptyCompact("No bookings in this period.")}</article>
      <article class="panel"><div class="panel-head"><h3>Revenue by station</h3></div>${completed.length ? stationRevenueRows(completed) : emptyCompact("No completed bookings in this period.")}</article></section>
      <article class="panel report-network"><div class="panel-head"><h3>Network availability</h3><p>Current charger status</p></div><div class="progress-list">${db.stations.filter(stationIsActive).map(s=>progressRow(s.name,Math.round(s.chargers.filter(chargerIsAvailable).length/Math.max(s.chargers.length,1)*100))).join("") || emptyCompact("No active stations.")}</div></article>`;
  }

  function csvValue(value) {
    const text = String(value ?? "");
    return typeof value !== "number" && /^[\s]*[=+\-@]/.test(text) ? "'" + text : text;
  }

  async function submitFeature(form, data) {
    const user = currentUser();
    const formId = form.getAttribute("id");
    switch (formId) {
      case "report-form":
        if (user?.role !== "admin") return true;
        if (!data.from || !data.to || data.from > data.to) {
          notify("Choose an end date on or after the start date.", "error");
          return true;
        }
        ui.report = { period:"custom", from:data.from, to:data.to };
        render();
        return true;
      case "maintenance-form":
        if (user?.role === "admin") await saveMaintenance(data);
        return true;
      case "vehicle-form": {
        if (user?.role !== "driver") return true;
        const model = data.model.trim();
        const plate = data.plate.trim().toUpperCase();
        if (!model || !plate) { notify("Enter a vehicle model and plate.", "error"); return true; }
        if (user.vehicles.some(v=>v.id!==data.id && v.plate.toUpperCase()===plate)) {
          notify("This plate is already in your garage.", "error"); return true;
        }
        const vehicle = user.vehicles.find(v=>v.id===data.id);
        if (data.id && !vehicle) return true;
        if (vehicle) Object.assign(vehicle,{model,plate});
        else user.vehicles.push({id:uid("ev"),model,plate});
        primaryVehicle(user,user.primaryVehicleId);
        await save(); closeModal(); render(); notify("Vehicle saved");
        return true;
      }
      case "review-form": {
        const station = getStation(data.stationId);
        const score = Number(data.score);
        if (user?.role !== "driver" || !stationIsActive(station) || ![1,2,3,4,5].includes(score)) return true;
        if (!hasChargedAt(user.id, station.id)) { notify("You can review a station after charging there.", "error"); return true; }
      const record = { stationId:station.id, userId:user.id, authorName:user.name, score, comment:data.comment.trim(), at:nowIso() };
        const old = db.reviews.find(r=>r.stationId===station.id && r.userId===user.id);
        if (old) Object.assign(old,record); else db.reviews.push(record);
        await save(); stationDetails(station.id); notify("Review saved");
        return true;
      }
    }
    const adminForms = ["station-form","charger-form","booking-status-form"];
    return adminForms.includes(formId) && user?.role !== "admin";
  }

  async function handleFeatureAction(action, button) {
    const user = currentUser();
    const {id,station} = button.dataset;
    switch (action) {
      case "language":
      case "theme": {
        const language = action === "language";
        const next = language ? (button.dataset.lang || (document.documentElement.lang === "ar" ? "en" : "ar")) :
          (document.documentElement.dataset.theme === "dark" ? "light" : "dark");
        localStorage.setItem(`chargespot_${action}`,next);
        render();
        $(language ? `[data-lang="${next}"]` : ".account-menu summary")?.focus();
        return true;
      }
      case "station-view": {
        const view = button.dataset.view;
        if (!["list", "map"].includes(view) || view === ui.stationView || !$("#driver-station-directory")) return true;
        ui.stationView = view;
        updateStationView();
        return true;
      }
      case "reset-station-filters":
        if (!$("#driver-station-directory")) return true;
        destroyStreetMap(false);
        ui.stationFilters = {};
        streetMapView = null;
        for (const control of $$("#driver-station-directory select, #station-price")) control.value = "";
        filterStations();
        $("#station-city")?.focus();
        return true;
      case "locate": locateDriver(button); return true;
      case "read-notices":
        for (const item of db.notifications) if (item.userId===user?.id) item.read=true;
        await save(); render();
        if (getRoute() !== "notifications") openNotifications();
        return true;
      case "start-charging": await startCharging(id); return true;
      case "end-charging": await endCharging(id); return true;
      case "view-invoice": openInvoice(id); return true;
      case "vehicle-edit":
      case "vehicle-primary":
      case "vehicle-delete":
        if (user?.role !== "driver") return true;
        if (action === "vehicle-edit") vehicleForm(id);
        else if (action === "vehicle-primary") { primaryVehicle(user,id); await save(); render(); notify("Primary vehicle updated"); }
        else confirmDialog("Remove vehicle","Remove this vehicle from your garage? Existing bookings are preserved.",async () => {
          user.vehicles = user.vehicles.filter(v=>v.id!==id);
          primaryVehicle(user,user.primaryVehicleId);
          await save(); notify("Vehicle removed");
        });
        return true;
      case "schedule-maintenance":
        if (user?.role === "admin") maintenanceForm(station,id);
        return true;
      case "cancel-fault-report":
        if (user?.role === "admin") await cancelFaultReport(station, id, button.dataset.faultId);
        return true;
      case "maintenance-duration":
        if (user?.role === "admin") applyMaintenanceDuration(Number(button.dataset.minutes));
        return true;
      case "toggle-charger-maintenance":
        if (user?.role === "admin") await setChargerMaintenance(station, id, button.dataset.status);
        return true;
      case "finish-maintenance":
        if (user?.role === "admin") await completeMaintenance(id);
        return true;
      case "cancel-maintenance":
        if (user?.role === "admin") cancelMaintenance(id);
        return true;
    }
    return false;
  }

  document.addEventListener("toggle", event => {
    if (event.target.id === "station-filters") ui.filtersOpen = event.target.open;
  }, true);

  window.addEventListener("hashchange", () => { ui.menuOpen = false; closeModal(); render(true); });
  document.addEventListener("error", event => {
    if (event.target.matches?.(".landing img")) {
      event.target.hidden = true;
      event.target.closest("figure")?.classList.add("missing-image");
    }
  }, true);
  render();
  observeAccount(user => { if (!directAuthAction) selectAccount(user); });
})();
