import { createContext, useContext } from 'react';

/**
 * The window body's content inset, board px (T12 fix wave F7, e2e 19 of 21 frame/prompt runs: the site's name, photo and
 * bars sat flush against the window's left edge). `MomentLayout` provides `MOMENT_WINDOW_INSET` to its context slot, so a
 * `BrowserWindow` or plain `AppWindow` there pads its body by itself (the approved mockups' ~12 px); everywhere else the
 * default, 0, leaves both windows' markup exactly as before (fixture `windows-pre-t12.json`). The body still clips at
 * the window's edge: content that runs out of the inset (bars past the bottom) is cut there, never drawn over it.
 */
export const MOMENT_WINDOW_INSET = 12;
export const WindowInset = createContext(0);
/** The inset the window this is called from sits in: `MomentLayout`'s context slot, else 0. */
export const useWindowInset = (): number => useContext(WindowInset);

/**
 * The padding a card or window body puts around its content, board px: `FocusCard` provides `FOCUS_PADDING`, a window
 * body the inset it applies (12 under MomentLayout, 0 elsewhere). `Bleed` reads it to run full-width content edge to edge.
 */
export const BleedInset = createContext(0);
/** The padding of the card or window this is called from (see `BleedInset`). */
export const useBleedInset = (): number => useContext(BleedInset);
