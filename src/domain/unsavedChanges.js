// The rule for leaving a page with edits that were not saved (used by composables/useUnsavedChanges.js).

/**
 * @param {object} page
 * @param {() => boolean} page.isDirty     something on the page was not saved
 * @param {() => boolean} page.isSaving    a save is running
 * @param {() => boolean} page.hasSession  false after signing out or an expired session: the sign-in page must open
 * @param {() => Promise<boolean>} page.confirm  asks; true = drop the edits and leave
 * @param {() => void} page.discard        puts the saved values back (pages stay cached, so the edits would still be there)
 * @param {() => void} page.onSaving       tells the admin to wait for the running save
 */
export const createLeaveGuard = ({ isDirty, isSaving, hasSession, confirm, discard, onSaving }) => {
  let asking = null; // a second try (Back pressed twice) waits for the same answer
  const ask = () => {
    asking ||= Promise.resolve(confirm()).then((leave) => {
      if (leave) discard();
      return leave;
    }).finally(() => { asking = null; });
    return asking;
  };
  return {
    /** For onBeforeRouteLeave: false keeps the admin on the page. */
    async canLeave() {
      if (!hasSession()) return true;
      if (isSaving()) { onSaving(); return false; }
      if (!isDirty()) return true;
      return Boolean(await ask());
    },
    /** For the window's beforeunload (reload, close the tab): the browser shows its own question. */
    onBeforeUnload(event) {
      if (!hasSession() || !(isDirty() || isSaving())) return;
      event.preventDefault();
      event.returnValue = '';
    },
  };
};
