import { createContext, useContext } from 'react';
import type { NewTx, TxType } from './types';

export type Tab = 'home' | 'tx' | 'summary' | 'budget' | 'more';
export type Route =
  | { name: 'add'; id?: number; preset?: Partial<NewTx>; wishId?: string; type?: TxType }
  | { name: 'accounts' }
  | { name: 'owed'; mode?: 'owed' | 'iowe' }
  | { name: 'statement' }
  | { name: 'goals' }
  | { name: 'loans' }
  | { name: 'tags'; tag?: string }
  | { name: 'investments' }
  | { name: 'categories' }
  | { name: 'recurring' }
  | { name: 'data' }
  | { name: 'settings' };
export interface Nav {
  push: (r: Route) => void;
  pop: () => void;
  tab: Tab;
  setTab: (t: Tab) => void;
}
export const NavCtx = createContext<Nav | null>(null);
export const useNav = (): Nav => {
  const n = useContext(NavCtx);
  if (!n) throw new Error('Nav missing');
  return n;
};
