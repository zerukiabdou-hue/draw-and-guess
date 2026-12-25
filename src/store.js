export const store = {
  get: (s, k) => { try { return s().getItem(k); } catch { return null; } },
  set: (s, k, v) => { try { v == null ? s().removeItem(k) : s().setItem(k, v); } catch { /* private mode */ } }
};
export const session = () => sessionStorage;
export const local = () => localStorage;
// random id of this browser, used so a kicked player stays out of that room
export const clientId = () => {
  let id = store.get(local, 'cid');
  if (!id) { id = Math.random().toString(36).slice(2) + Date.now().toString(36); store.set(local, 'cid', id); }
  return id;
};
export const invite = () => new URLSearchParams(location.search).get('room')?.toUpperCase() ?? '';
