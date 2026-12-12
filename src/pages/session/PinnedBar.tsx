import { render, type ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useState } from 'preact/hooks';
import { keyboardInset } from '../../ui/components/motion';

/**
 * Phase 123-b (focus view, Premium): the bar pinned above the tab bar and the soft keyboard. It is drawn in its own node on `.sf-shell`,
 * outside `.sf-page`, because a page that slides (transform) would carry a fixed child with it. The node is filled by hand: importing
 * `preact/compat` for `createPortal` would change how every input in the app behaves.
 * While it shows, `data-fx-bar` and `--fxbar-h` on the root make room for it (page padding, toasts, the "i" button).
 */
export function PinnedBar({ children }: { children: ComponentChildren }) {
  const [node] = useState(() => document.createElement('div'));

  useLayoutEffect(() => {
    const root = document.documentElement;
    (document.querySelector('.sf-shell') ?? document.body).appendChild(node);
    return () => {
      render(null, node);
      node.remove();
      delete root.dataset.fxBar;
      root.style.removeProperty('--fxbar-h');
    };
  }, []);

  // Every render: the children close over the current draft.
  useLayoutEffect(() => {
    render(<div class="sf-fxbar" data-hook="pinned-bar">{children}</div>, node);
    const root = document.documentElement;
    root.dataset.fxBar = 'on';
    // Measured, not assumed: a long "Log set" label wraps and makes the bar taller.
    const h = (node.firstElementChild as HTMLElement | null)?.offsetHeight ?? 0;
    if (h > 0) root.style.setProperty('--fxbar-h', `${h}px`);
  });

  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const update = () => node.style.setProperty('--bar-kb', `${keyboardInset(window.innerHeight, vv)}px`);
    update();
    vv.addEventListener('resize', update);
    vv.addEventListener('scroll', update);
    return () => {
      vv.removeEventListener('resize', update);
      vv.removeEventListener('scroll', update);
    };
  }, []);

  return null;
}
