import { ref, readonly } from 'vue';
import api from '../config/axios';
import { NO_ACCESS, normalizeAccess, canOpenPath, canViewPath, canWrite, filterMenu, firstAllowedPath } from '../domain/admins/access.js';

// The signed-in administrator's access, loaded once per login from GET /v1/dashboard/permissions and kept in memory.
// It decides what the sidebar and the router SHOW; the API still checks every request on its own.

const access = ref({ ...NO_ACCESS, permissions: [] });
let loadedFor = null; // the token the access above belongs to
let inFlight = null;

const currentToken = () => {
  try { return String(localStorage.getItem('token') ?? '').trim(); } catch { return ''; }
};

const storedRole = () => {
  try {
    const stored = JSON.parse(localStorage.getItem('admin') || '{}') || {};
    return String((stored.user || stored.admin || stored).role ?? '').toLowerCase();
  } catch {
    return '';
  }
};

/** Forget the loaded access (logout, expired session). The next navigation loads it again. */
export const resetAdminAccess = () => {
  access.value = { ...NO_ACCESS, permissions: [] };
  loadedFor = null;
  inFlight = null;
};

// When the permissions call fails for a reason other than a rejected session (network, 5xx), keep the dashboard
// usable for a super admin (the API still refuses what they may not do) and keep everyone else out of the modules.
const fallbackAccess = () => ({ role: storedRole(), isSuperAdmin: storedRole() === 'super_admin', permissions: [], loaded: false });

/** Loads (once per token) and returns the access of the signed-in administrator. */
export async function ensureAdminAccess({ force = false } = {}) {
  const token = currentToken();
  if (!token) {
    resetAdminAccess();
    return access.value;
  }
  if (!force && loadedFor === token && access.value.loaded) return access.value;
  if (inFlight && loadedFor === token) return inFlight;
  loadedFor = token;
  inFlight = (async () => {
    try {
      const response = await api.get('/v1/dashboard/permissions');
      access.value = normalizeAccess(response.data);
    } catch (error) {
      if (currentToken() !== token) return access.value; // signed out / switched while loading
      if (error?.response?.status === 401) resetAdminAccess();
      else {
        access.value = fallbackAccess();
        loadedFor = null; // try again on the next navigation
      }
    } finally {
      inFlight = null;
    }
    return access.value;
  })();
  return inFlight;
}

export const useAdminAccess = () => ({
  access: readonly(access),
  can: (path) => canOpenPath(access.value, path),
  canView: (path) => canViewPath(access.value, path),
  canWrite: () => canWrite(access.value),
  menu: (items) => filterMenu(items, access.value),
  home: () => firstAllowedPath(access.value),
});

// Dev only (like window.__appRouter): lets a browser check reload the access after changing what the API answers.
if (import.meta.env?.DEV && typeof window !== 'undefined') window.__adminAccess = { reset: resetAdminAccess, ensure: ensureAdminAccess };
