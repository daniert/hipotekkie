import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type View = 'tabs' | 'all';

/** Layout preference: sections in tabs (less scrolling) or everything on one page. */
export const useViewStore = create<{ view: View; setView: (view: View) => void }>()(
  persist(set => ({ view: 'tabs', setView: view => set({ view }) }), { name: 'hipotekkie-view' }),
);
