'use client';

import { useEffect, useEffectEvent, useState } from 'react';

const QUESTION = 'You have unsaved changes. Leave without saving?';

/**
 * Asks before leaving a form with unsaved changes: closing or reloading the tab (the
 * browser's own prompt) and clicking a link (a confirm). `snapshot` returns the form's
 * values; the first one is the saved state, so key the editor to remount it after a save.
 * It's compared only when leaving, so it can be a whole object. The browser's back button
 * isn't covered: Next.js has no hook for blocking it.
 */
export function useUnsavedChanges(snapshot: () => unknown) {
  const [saved] = useState(() => JSON.stringify(snapshot()));
  const dirty = useEffectEvent(() => JSON.stringify(snapshot()) !== saved);

  useEffect(() => {
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      if (dirty()) event.preventDefault();
    };
    // Capture on the document runs before Next's Link handler (on React's root), so a
    // "Stay" can stop the navigation before it starts.
    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = (event.target as Element | null)?.closest?.('a[href]');
      // Links inside a rich-text editor are content being edited, not navigation.
      if (!link || link.getAttribute('target') === '_blank' || link.hasAttribute('download') || link.closest('[contenteditable="true"]')) return;
      if (dirty() && !window.confirm(QUESTION)) {
        event.preventDefault();
        event.stopPropagation();
      }
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    document.addEventListener('click', onClick, true);
    return () => {
      window.removeEventListener('beforeunload', onBeforeUnload);
      document.removeEventListener('click', onClick, true);
    };
  }, []);
}
