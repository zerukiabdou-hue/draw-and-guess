export const store = {
  get: (s, k) => { try { return s().getItem(k); } catch { return null; } },
  set: (s, k, v) => { try { v == null ? s().removeItem(k) : s().setItem(k, v); } catch { /* private mode */ } }
};
export const session = () => sessionStorage;
export const local = () => localStorage;
export const invite = () => new URLSearchParams(location.search).get('room')?.toUpperCase() ?? '';
