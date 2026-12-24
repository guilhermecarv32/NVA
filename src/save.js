const KEY = "nva-session";

export function getSession() {
  try {
    return JSON.parse(localStorage.getItem(KEY) || "null");
  } catch {
    return null;
  }
}

export function setSession(session) {
  if (!session) localStorage.removeItem(KEY);
  else localStorage.setItem(KEY, JSON.stringify(session));
}

function slotKey(userId) {
  return `nva-slots-${userId}`;
}

export function loadSlots(userId) {
  try {
    return JSON.parse(localStorage.getItem(slotKey(userId)) || "null") || [null, null, null];
  } catch {
    return [null, null, null];
  }
}

export function saveSlots(userId, slots) {
  localStorage.setItem(slotKey(userId), JSON.stringify(slots));
}

export async function api(path, options = {}) {
  const session = getSession();
  const headers = { "Content-Type": "application/json", ...(options.headers || {}) };
  if (session?.token) headers.Authorization = `Bearer ${session.token}`;
  const res = await fetch(path, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || "error");
    err.code = data.error;
    throw err;
  }
  return data;
}

export async function syncSlots(userId, slots) {
  if (!navigator.onLine) return;
  try {
    await api("/api/saves", { method: "PUT", body: JSON.stringify({ slots }) });
  } catch {
    /* offline queue stays local */
  }
}

export async function pullSlots(userId) {
  if (!navigator.onLine) return loadSlots(userId);
  try {
    const data = await api("/api/saves");
    const remote = data.slots || [null, null, null];
    const local = loadSlots(userId);
    const merged = [0, 1, 2].map((i) => {
      const a = local[i];
      const b = remote[i];
      if (!a) return b;
      if (!b) return a;
      return (a.updatedAt || 0) >= (b.updatedAt || 0) ? a : b;
    });
    saveSlots(userId, merged);
    return merged;
  } catch {
    return loadSlots(userId);
  }
}
