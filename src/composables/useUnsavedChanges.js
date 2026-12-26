import { onActivated, onBeforeUnmount, onDeactivated, onMounted } from 'vue';
import { onBeforeRouteLeave } from 'vue-router';
import { createLeaveGuard } from '../domain/unsavedChanges';
import { hasValidAdminSession } from '../utils/adminSecurity';
import { useAdminText } from './useAdminText';
import { useDialog } from './useDialog';

// The guard of the page on screen (cached pages behind it have none).
let current = null;

/** For the top bar's refresh and language buttons, which rebuild the page on screen: false = stay as it is. */
export const confirmDiscardChanges = async () => (current ? current.canLeave() : true);

/**
 * Asks before a page with unsaved edits is left, by a link or Back (app dialog) or by a reload / closed tab (the
 * browser's own question). `dirty` and `saving` are refs, `discard` puts the saved values back.
 */
export function useUnsavedChanges({ dirty, saving, discard, notify }) {
  const { tx } = useAdminText();
  const dialog = useDialog();
  const guard = createLeaveGuard({
    isDirty: () => dirty.value,
    isSaving: () => saving.value,
    hasSession: () => hasValidAdminSession(),
    confirm: () => dialog.confirm(
      tx('لديك تعديلات لم تُحفظ. هل تريد تجاهلها والخروج؟', 'You have unsaved changes. Discard them and leave?'),
      { title: tx('تجاهل التعديلات', 'Discard changes'), confirmText: tx('تجاهل والخروج', 'Discard'), cancelText: tx('متابعة التعديل', 'Keep editing') },
    ),
    discard,
    onSaving: () => notify(tx('جارٍ الحفظ. انتظر لحظة ثم حاول مرة أخرى.', 'Saving. Wait a moment, then try again.'), 'error'),
  });

  const start = () => {
    current = guard;
    window.addEventListener('beforeunload', guard.onBeforeUnload);
  };
  const stop = () => {
    if (current === guard) current = null;
    window.removeEventListener('beforeunload', guard.onBeforeUnload);
  };
  onBeforeRouteLeave(() => guard.canLeave());
  onMounted(start);
  onActivated(start);
  onDeactivated(stop);
  onBeforeUnmount(stop);
}
