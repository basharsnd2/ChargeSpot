import { initializeApp, deleteApp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";
import {
  getAuth, initializeAuth, inMemoryPersistence, onAuthStateChanged, setPersistence, browserLocalPersistence, browserSessionPersistence,
  createUserWithEmailAndPassword, deleteUser, signInWithEmailAndPassword, signOut, sendEmailVerification,
  sendPasswordResetEmail, reload, updateProfile
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";
import {
  getFirestore, collection, doc, query, where, onSnapshot, onSnapshotsInSync, runTransaction,
  getDocFromServer, getDocsFromServer, updateDoc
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
export const OWNER_UID = "D3AdaaE5Uaci1mVeojXnza61KO43";
export const isOwnerAccount = user => user?.uid === OWNER_UID;
export const emptyData = () => ({ users: [], stations: [], bookings: [], maintenance: [], reviews: [], notifications: [], activity: [], slots: [], adminRoles: [], adminInvites: [] });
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

function assemble(groups, admin) {
  const data = emptyData();
  for (const name of ["maintenance", "reviews", "notifications", "activity", "slots", "adminRoles", "adminInvites"]) {
    data[name] = (groups[name] || []).map(row => ({ ...row }));
  }
  data.activity.sort((a, b) => b.at.localeCompare(a.at));
  data.notifications.sort((a, b) => b.at.localeCompare(a.at));
  data.bookings = groups.bookings.map(({ id, ...record }) => bookingFromCloud(id, record));
  const adminIds = new Set([OWNER_UID, ...data.adminRoles.map(role => role.id)]);
  data.stations = groups.stations.map(station => ({ ...station,
    chargers: groups.chargers.filter(charger => charger.stationId === station.id).map(({ stationId, ...charger }) => charger) }));
  data.users = groups.users.map(user => {
    const vehicles = groups.vehicles.filter(vehicle => vehicle.userId === user.id).map(({ userId, ...vehicle }) => vehicle);
    const primary = vehicles.find(vehicle => vehicle.id === user.primaryVehicleId);
    return { ...user, role: admin && adminIds.has(user.id) ? "admin" : "driver", vehicles, vehicle: primary?.model || "", plate: primary?.plate || "" };
  });
  return data;
}

export function watchAdminRole(user, onRole, onError) {
  if (isOwnerAccount(user)) {
    onRole(true);
    return () => {};
  }
  let markingVerified = false;
  const target = ref("adminRoles", user.uid);
  return onSnapshot(target, { includeMetadataChanges: true }, snapshot => {
    if (snapshot.metadata.fromCache || snapshot.metadata.hasPendingWrites) return;
    const grant = snapshot.data();
    onRole(snapshot.exists());
    if (grant?.source === "owner-created" && grant.emailVerified === false && user.emailVerified && !markingVerified) {
      markingVerified = true;
      updateDoc(target, { emailVerified: true }).catch(() => { markingVerified = false; });
    }
  }, onError);
}

export function watchData(user, admin, onData, onError) {
  const scoped = name => query(collection(firestore, name), where("userId", "==", user.uid));
  const profile = admin ? collection(firestore, "users") : ref("users", user.uid);
  const shared = ["stations", "chargers", "reviews"];
  const groups = {};
  let changed = false;
  const subscriptions = [
    ["users", profile],
    ...shared.map(name => [name, collection(firestore, name)]),
    ...["vehicles", "bookings"].map(name => [name, admin ? collection(firestore, name) : scoped(name)]),
    ["notifications", scoped("notifications")],
    ["slots", query(collection(firestore, "slots"), where("slot", ">=", Math.floor(Date.now() / SLOT_MS)))],
    ...(admin ? ["maintenance", "activity", "adminRoles"].map(name => [name, collection(firestore, name)]) : []),
    ...(isOwnerAccount(user) ? [["adminInvites", collection(firestore, "adminInvites")]] : [])
  ];
  const disposers = subscriptions.map(([name, reference]) => onSnapshot(reference, { includeMetadataChanges: true }, snapshot => {
    if (snapshot.metadata.fromCache || snapshot.metadata.hasPendingWrites) return;
    const rows = name === "users" && !admin ? (snapshot.exists() ? [snapshot] : []) : snapshot.docs;
    groups[name] = rows.map(row => ({ ...row.data(), id: row.id }));
    changed = true;
  }, onError));
  disposers.push(onSnapshotsInSync(firestore, () => {
    if (!changed || Object.keys(groups).length !== subscriptions.length) return;
    changed = false;
    onData(assemble(groups, admin));
  }));
  return () => disposers.forEach(dispose => dispose());
}

function ordered(value) {
  if (!value || typeof value !== "object") return value;
  return Object.fromEntries(Object.keys(value).sort().map(key => [key, ordered(value[key])]));
}
const equal = (a, b) => JSON.stringify(ordered(a)) === JSON.stringify(ordered(b));
const conflict = code => Object.assign(new Error(code), { code });

async function saveManagedAdmin(user, name) {
  const profile = ref("users", user.uid);
  const role = ref("adminRoles", user.uid);
  await runTransaction(firestore, async tx => {
    const [existingProfile, existingGrant] = await Promise.all([tx.get(profile), tx.get(role)]);
    if (existingProfile.exists() || existingGrant.exists()) throw conflict("chargespot/stale");
    const now = Date.now();
    tx.set(profile, { name, email: user.email, phone: "", status: "active", primaryVehicleId: "", accountType: "admin", createdAt: iso(now) });
    tx.set(role, { source: "owner-created", grantedAt: now, emailVerified: false });
  });
}

export async function createManagedAdmin({ name, email, password, language }) {
  if (!isOwnerAccount(auth.currentUser) || !auth.currentUser.emailVerified) throw conflict("chargespot/owner-required");
  const separateApp = initializeApp(firebaseConfig, `admin-registration-${crypto.randomUUID()}`);
  try {
    const registrationAuth = initializeAuth(separateApp, { persistence: inMemoryPersistence });
    registrationAuth.languageCode = language;
    const { user } = await createUserWithEmailAndPassword(registrationAuth, email, password);
    try {
      await updateProfile(user, { displayName: name });
      await saveManagedAdmin(user, name);
    } catch (error) {
      // Check the server before deleting the new account if the grant transaction had an ambiguous outcome.
      const grant = await getDocFromServer(ref("adminRoles", user.uid))
        .catch(() => { throw conflict("chargespot/admin-creation-incomplete"); });
      if (grant.data()?.source !== "owner-created") {
        if (grant.exists()) throw conflict("chargespot/admin-creation-incomplete");
        await deleteUser(user).catch(() => { throw conflict("chargespot/admin-creation-incomplete"); });
        throw error;
      }
    }
    try {
      await sendEmailVerification(user);
      return { verificationSent: true };
    } catch {
      return { verificationSent: false };
    }
  } finally {
    await deleteApp(separateApp);
  }
}

export async function cancelAdminInvite(id) {
  await runTransaction(firestore, async tx => {
    const target = ref("adminInvites", id);
    const current = await tx.get(target);
    if (current.data()?.status !== "pending") throw conflict("chargespot/stale");
    tx.update(target, { status: "cancelled" });
  });
}

export async function revokeAdmin(uid) {
  await runTransaction(firestore, async tx => {
    const target = ref("adminRoles", uid);
    const grant = await tx.get(target);
    if (!grant.exists()) return;
    if (grant.data().source === "owner-created") {
      const profile = await tx.get(ref("users", uid));
      if (profile.exists() && profile.data().accountType !== "admin") tx.update(profile.ref, { accountType: "admin" });
    }
    tx.delete(target);
  });
}

export async function acceptAdminInvite(user, inviteId) {
  const invitation = ref("adminInvites", inviteId);
  const role = ref("adminRoles", user.uid);
  await runTransaction(firestore, async tx => {
    const [invite, grant] = await Promise.all([tx.get(invitation), tx.get(role)]);
    const record = invite.data();
    if (record?.status === "accepted" && record.acceptedBy === user.uid && grant.data()?.inviteId === inviteId) return;
    if (!record || record.status !== "pending" || record.expiresAt <= Date.now()) throw conflict("chargespot/invite-unavailable");
    if (grant.exists() || isOwnerAccount(user)) throw conflict("chargespot/already-admin");
    tx.update(invitation, { status: "accepted", acceptedBy: user.uid });
    tx.set(role, { inviteId, grantedAt: Date.now() });
  });
}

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
  // New appointments use the fault ID as their document ID so a concurrent schedule conflicts with restoring service.
  const scheduleChecks = changes.filter(({ group, before, after }) => group === "chargers" &&
    before?.status === "broken" && before.faultId && after?.status === "available" &&
    !changes.some(change => change.group === "maintenance" && change.after?.faultId === before.faultId && change.after.finishedAt))
    .map(change => ref("maintenance", change.before.faultId));
  await runTransaction(firestore, async tx => {
    const [seen, scheduled] = await Promise.all([
      Promise.all([...changes.map(change => tx.get(change.target)), ...locks.map(lock => tx.get(lock.target))]),
      Promise.all(scheduleChecks.map(target => tx.get(target)))
    ]);
    if (scheduled.some(snapshot => {
      const task = snapshot.data();
      return task && !task.cancelled && !task.finishedAt && +new Date(task.end) > Date.now();
    })) throw conflict("chargespot/maintenance-scheduled");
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

export async function deleteStation(stationId, actor) {
  const target = ref("stations", stationId);
  const station = await runTransaction(firestore, async tx => {
    const snapshot = await tx.get(target);
    if (!snapshot.exists()) return null;
    const current = snapshot.data();
    if (current.status === "deleting") return current;
    const deleting = { status: "deleting", previousStatus: current.status, deletionToken: crypto.randomUUID() };
    tx.update(target, deleting);
    return { ...current, ...deleting };
  });
  if (!station) return false;

  const related = name => getDocsFromServer(query(collection(firestore, name), where("stationId", "==", stationId)));
  try {
    const bookings = await related("bookings");
    const now = Date.now();
    if (bookings.docs.some(snapshot => {
      const booking = snapshot.data();
      return holdsSlots(booking) && endOf(booking) > now;
    })) throw conflict("chargespot/station-has-bookings");

    const [chargers, maintenance] = await Promise.all([related("chargers"), related("maintenance")]);
    const openTasks = maintenance.docs.filter(snapshot => !snapshot.data().cancelled && !snapshot.data().finishedAt);
    const event = ref("activity", `log_${crypto.randomUUID()}`);
    return await runTransaction(firestore, async tx => {
      const [current, ...tasks] = await Promise.all([tx.get(target), ...openTasks.map(task => tx.get(task.ref))]);
      if (!current.exists()) return false;
      if (current.data().deletionToken !== station.deletionToken) throw conflict("chargespot/stale");
      for (const task of tasks) {
        if (task.exists() && !task.data().cancelled && !task.data().finishedAt) tx.update(task.ref, { cancelled: true });
      }
      for (const charger of chargers.docs) tx.delete(charger.ref);
      tx.delete(target);
      tx.set(event, { action: "Station deleted", detail: station.name, actor, at: iso(Date.now()) });
      return true;
    });
  } catch (error) {
    // Restore the old status only if this deletion attempt still owns the station.
    try {
      await runTransaction(firestore, async tx => {
        const current = (await tx.get(target)).data();
        if (current?.deletionToken !== station.deletionToken) return;
        const { deletionToken, previousStatus, ...rest } = current;
        tx.set(target, { ...rest, status: previousStatus });
      });
    } catch (restoreError) {
      console.error("ChargeSpot could not restore the station status", restoreError);
    }
    throw error;
  }
}

export const observeAccount = callback => onAuthStateChanged(auth, callback);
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
    const name = details?.name || user.displayName || (isOwnerAccount(user) ? "System Administrator" : "Driver");
    const vehicleId = details?.vehicle && details.plate ? `ev_${crypto.randomUUID()}` : "";
    const record = { name, email: user.email, phone: details?.phone || "", status: "active",
      primaryVehicleId: vehicleId, createdAt: iso(Date.now()) };
    tx.set(profile, record);
    if (vehicleId) tx.set(ref("vehicles", vehicleId), { userId: user.uid, model: details.vehicle, plate: details.plate });
    return record;
  });
  if (details && user.displayName !== details.name) await updateProfile(user, { displayName: details.name });
  return value;
}
