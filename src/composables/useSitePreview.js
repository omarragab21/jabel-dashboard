// «معاينة الموقع»: the address of the live website, set in Settings > Site preview and stored in the
// settings API as `site_preview_url`. The top bar button opens it in a new tab.
import { ref } from 'vue';
import { settingsService } from '../services/settingsService';
import { useAdminAccess } from './useAdminAccess';

export const SITE_PREVIEW_KEY = 'site_preview_url';

const previewUrl = ref('');
let loaded = null;

/** A usable http(s) address, or '' ("example.com" becomes "https://example.com"). */
export const normalizePreviewUrl = (raw) => {
  const text = String(raw ?? '').trim();
  if (!text) return '';
  const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(text) ? text : `https://${text}`;
  try {
    const url = new URL(withScheme);
    if (!['http:', 'https:'].includes(url.protocol) || !url.hostname.includes('.') && url.hostname !== 'localhost') return '';
    return url.href;
  } catch {
    return '';
  }
};

const load = async () => {
  const { can } = useAdminAccess();
  try {
    const rows = can('/admin/settings')
      ? await settingsService.getAdminSettings()
      : await settingsService.getSettings();
    const list = Array.isArray(rows) ? rows : (Array.isArray(rows?.data) ? rows.data : []);
    const found = list.find((row) => row?.key === SITE_PREVIEW_KEY)?.value ?? rows?.[SITE_PREVIEW_KEY];
    previewUrl.value = normalizePreviewUrl(found);
  } catch (error) {
    const status = error?.response?.status;
    if (status !== 401 && status !== 403) loaded = null; // retry transient failures only, never loop on 401/403
    // Without the settings the button sends the admin to the preview settings page.
  }
};

export function useSitePreview() {
  if (!loaded) loaded = load();
  return {
    previewUrl,
    // Called after the settings are saved, so the top bar uses the new address right away.
    setPreviewUrl: (raw) => { previewUrl.value = normalizePreviewUrl(raw); },
  };
}
