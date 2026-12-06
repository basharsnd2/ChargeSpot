import { initializeApp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";
import {
  getAuth, onAuthStateChanged, setPersistence, browserLocalPersistence, browserSessionPersistence,
  createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut, sendEmailVerification,
  sendPasswordResetEmail, reload, updateProfile
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";
import {
  getFirestore, collection, doc, query, where, onSnapshot, runTransaction
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyBTzuO9zQEEeSkYv1-YyRKhu09aa9zEl9M",
  authDomain: "chargespot12.firebaseapp.com",
  projectId: "chargespot12",
  storageBucket: "chargespot12.firebasestorage.app",
  messagingSenderId: "350168163417",
  appId: "1:350168163417:web:a15b0d00b3c4258c5b3d48"
};

const firebase = initializeApp(firebaseConfig);
const auth = getAuth(firebase);
const firestore = getFirestore(firebase);
export const SLOT_MS = 15 * 60 * 1000;
export const ADMIN_UID = "D3AdaaE5Uaci1mVeojXnza61KO43";
export const isAdminAccount = user => user?.uid === ADMIN_UID;
export const emptyData = () => ({ users: [], stations: [], bookings: [], maintenance: [], reviews: [], notifications: [], activity: [], slots: [] });
const ref = (name, id) => doc(firestore, name, id);
const iso = millis => new Date(millis).toISOString();
const startOf = record => record.startSlot * SLOT_MS;
const endOf = record => startOf(record) + record.duration * 60000;
const slotId = (chargerId, slot) => `${chargerId}_${slot}`;
const holdsSlots = record => record && ["confirmed", "pending", "charging"].includes(record.status);

function bookingFromCloud(id, record) {
  const { startSlot, createdAt, startedAt, endedAt, ...booking } = record;
  const { duration, powerKw, unitPrice } = booking;
  const estimatedCost = Number((powerKw * duration / 60 * unitPrice).toFixed(2));
  const result = { id, ...booking, start: iso(startSlot * SLOT_MS), createdAt: iso(createdAt), estimatedCost, cost: holdsSlots(booking) ? estimatedCost : 0 };
  if (startedAt) result.startedAt = iso(startedAt);
  if (endedAt) result.endedAt = iso(endedAt);
  if (booking.status === "completed" && startedAt && endedAt) {
    const durationSeconds = (endedAt - startedAt) / 1000;
    const energyKwh = powerKw * durationSeconds / 3600;
    const total = Number((energyKwh * unitPrice).toFixed(2));
    result.cost = total;
    result.invoice = { issuedAt: result.endedAt, startedAt: result.startedAt, endedAt: result.endedAt, durationSeconds, powerKw, energyKwh, unitPrice, total };
  }
  return result;
}

function bookingToCloud(b) {
  return { userId: b.userId, stationId: b.stationId, chargerId: b.chargerId, startSlot: +new Date(b.start) / SLOT_MS,
    duration: b.duration, createdAt: +new Date(b.createdAt), startedAt: b.startedAt ? +new Date(b.startedAt) : 0,
    endedAt: b.endedAt ? +new Date(b.endedAt) : 0, powerKw: b.powerKw, unitPrice: b.unitPrice,
    status: b.status, vehicleId: b.vehicleId, vehicleLabel: b.vehicleLabel };
}

function records(data) {
  const docs = new Map();
  const add = (group, id, value) => docs.set(`${group}/${id}`, { group, id, value });
  data.users.forEach(user => {
    const { id, role, vehicles, vehicle, plate, ...profile } = user;
    add("users", id, profile);
    vehicles.forEach(({ id: vehicleId, ...details }) => add("vehicles", vehicleId, { ...details, userId: id }));
  });
  data.stations.forEach(({ id, chargers, ...station }) => {
    add("stations", id, station);
    chargers.forEach(({ id: chargerId, ...charger }) => add("chargers", chargerId, { ...charger, stationId: id }));
  });
  data.bookings.forEach(booking => add("bookings", booking.id, bookingToCloud(booking)));
  data.reviews.forEach(({ id, ...review }) => add("reviews", `${review.stationId}_${review.userId}`, review));
  for (const group of ["maintenance", "notifications", "activity"]) {
    data[group].forEach(({ id, ...record }) => add(group, id, record));
  }
  return docs;
}

function assemble(groups) {
  const data = emptyData();
  for (const name of ["maintenance", "reviews", "notifications", "activity", "slots"]) {
    data[name] = (groups[name] || []).map(row => ({ ...row }));
  }
  data.activity.sort((a, b) => b.at.localeCompare(a.at));
  data.notifications.sort((a, b) => b.at.localeCompare(a.at));
  data.bookings = groups.bookings.map(({ id, ...record }) => bookingFromCloud(id, record));
  data.stations = groups.stations.map(station => ({ ...station,
    chargers: groups.chargers.filter(charger => charger.stationId === station.id).map(({ stationId, ...charger }) => charger) }));
  data.users = groups.users.map(user => {
    const vehicles = groups.vehicles.filter(vehicle => vehicle.userId === user.id).map(({ userId, ...vehicle }) => vehicle);
    const primary = vehicles.find(vehicle => vehicle.id === user.primaryVehicleId);
    return { ...user, role: user.id === ADMIN_UID ? "admin" : "driver", vehicles, vehicle: primary?.model || "", plate: primary?.plate || "" };
  });
  return data;
}

export function watchData(user, onData, onError) {
  const admin = isAdminAccount(user);
  const scoped = name => query(collection(firestore, name), where("userId", "==", user.uid));
  const profile = admin ? collection(firestore, "users") : ref("users", user.uid);
  const shared = ["stations", "chargers", "reviews"];
  const groups = {};
  const subscriptions = [
    ["users", profile],
    ...shared.map(name => [name, collection(firestore, name)]),
    ...["vehicles", "bookings"].map(name => [name, admin ? collection(firestore, name) : scoped(name)]),
    ["notifications", scoped("notifications")],
    ["slots", query(collection(firestore, "slots"), where("slot", ">=", Math.floor(Date.now() / SLOT_MS)))],
    ...(admin ? [["maintenance", collection(firestore, "maintenance")], ["activity", collection(firestore, "activity")]] : [])
  ];
  const disposers = subscriptions.map(([name, reference]) => onSnapshot(reference, { includeMetadataChanges: true }, snapshot => {
    if (snapshot.metadata.hasPendingWrites) return;
    const rows = name === "users" && !admin ? (snapshot.exists() ? [snapshot] : []) : snapshot.docs;
    groups[name] = rows.map(row => ({ ...row.data(), id: row.id }));
    if (Object.keys(groups).length === subscriptions.length) onData(assemble(groups));
  }, onError));
  return () => disposers.forEach(dispose => dispose());
}

function ordered(value) {
  if (!value || typeof value !== "object") return value;
  return Object.fromEntries(Object.keys(value).sort().map(key => [key, ordered(value[key])]));
}
const equal = (a, b) => JSON.stringify(ordered(a)) === JSON.stringify(ordered(b));
const conflict = code => Object.assign(new Error(code), { code });

function slotChanges(changes) {
  const locks = [];
  for (const { group, id, before, after } of changes) {
    if (group !== "bookings" || Boolean(holdsSlots(before)) === Boolean(holdsSlots(after))) continue;
    const record = after || before;
    for (let slot = record.startSlot; slot < record.startSlot + record.duration / 15; slot++) {
      locks.push({ target: ref("slots", slotId(record.chargerId, slot)), create: holdsSlots(after), record: { bookingId: id, chargerId: record.chargerId, slot } });
    }
  }
  return locks;
}

export async function persistData(previous, next) {
  const before = records(previous);
  const after = records(next);
  const keys = new Set([...before.keys(), ...after.keys()]);
  const changes = [...keys].flatMap(key => {
    const old = before.get(key);
    const current = after.get(key);
    if (equal(old?.value, current?.value)) return [];
    const { group, id } = current || old;
    return [{ group, id, target: ref(group, id), before: old?.value, after: current?.value }];
  });
  if (!changes.length) return;
  const locks = slotChanges(changes);
  const reviewProofs = changes.filter(({ group, before, after }) => group === "bookings" && before?.status === "charging" && after?.status === "completed");
  await runTransaction(firestore, async tx => {
    const seen = await Promise.all([...changes.map(change => tx.get(change.target)), ...locks.map(lock => tx.get(lock.target))]);
    for (const [index, change] of changes.entries()) {
      if (!equal(seen[index].data(), change.before)) throw conflict("chargespot/stale");
    }
    for (const [index, lock] of locks.entries()) {
      const existing = seen[changes.length + index].data();
      if (lock.create && existing) throw conflict("chargespot/slot-taken");
      if (!lock.create && existing?.bookingId !== lock.record.bookingId) throw conflict("chargespot/stale");
    }
    for (const change of changes) {
      if (change.after) tx.set(change.target, change.after);
      else tx.delete(change.target);
    }
    for (const lock of locks) {
      if (lock.create) tx.set(lock.target, lock.record);
      else tx.delete(lock.target);
    }
    for (const { id, after: booking } of reviewProofs) {
      tx.set(ref("reviewProofs", `${booking.stationId}_${booking.userId}`), { userId: booking.userId, stationId: booking.stationId, bookingId: id });
    }
  });
}

export async function seedStations(stations, actor) {
  const entries = [...records({ ...emptyData(), stations }).values()];
  const event = ref("activity", `log_${crypto.randomUUID()}`);
  return runTransaction(firestore, async tx => {
    const targets = entries.map(entry => ref(entry.group, entry.id));
    const existing = await Promise.all(targets.map(target => tx.get(target)));
    let added = 0;
    entries.forEach(({ value }, index) => {
      if (!existing[index].exists()) { tx.set(targets[index], value); added++; }
    });
    if (added) tx.set(event, { action: "Initial station data added", detail: String(added), actor, at: iso(Date.now()) });
    return added;
  });
}

export const observeAccount = callback => onAuthStateChanged(auth, callback);
export const signedInAccount = () => auth.currentUser;
export async function refreshAccount() {
  const user = auth.currentUser;
  if (!user) return null;
  await reload(user);
  await user.getIdToken(true);
  return user;
}
export function sendVerification(language) {
  auth.languageCode = language;
  return sendEmailVerification(auth.currentUser);
}
export function sendReset(email, language) {
  auth.languageCode = language;
  return sendPasswordResetEmail(auth, email);
}
export const signOutAccount = () => signOut(auth);
export async function signInAccount(email, password, remember) {
  await setPersistence(auth, remember ? browserLocalPersistence : browserSessionPersistence);
  return (await signInWithEmailAndPassword(auth, email, password)).user;
}
export async function registerAccount(email, password) {
  await setPersistence(auth, browserSessionPersistence);
  return (await createUserWithEmailAndPassword(auth, email, password)).user;
}

export async function ensureProfile(user, details) {
  const profile = ref("users", user.uid);
  const value = await runTransaction(firestore, async tx => {
    const existing = await tx.get(profile);
    if (existing.exists()) return existing.data();
    const name = details?.name || user.displayName || (isAdminAccount(user) ? "System Administrator" : "Driver");
    const vehicleId = details ? `ev_${crypto.randomUUID()}` : "";
    const record = { name, email: user.email, phone: details?.phone || "", status: "active",
      primaryVehicleId: vehicleId, createdAt: iso(Date.now()) };
    tx.set(profile, record);
    if (details) tx.set(ref("vehicles", vehicleId), { userId: user.uid, model: details.vehicle, plate: details.plate });
    return record;
  });
  if (details && user.displayName !== details.name) await updateProfile(user, { displayName: details.name });
  return value;
}
