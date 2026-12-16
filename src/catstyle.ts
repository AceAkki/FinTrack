// Icon + colour for each category and account kind. Unknown (user-made) categories get a stable colour
// from the palette and an icon by type, so every row still has a recognisable badge.
import type { TxType } from './types';

export type IconName = string; // MaterialCommunityIcons glyph name

export const PALETTE = ['#4B5BF6', '#12B886', '#F04867', '#F59F00', '#8A4DF5', '#15AABF', '#FD7E14', '#E64980', '#40C057', '#228BE6', '#7950F2', '#FAB005', '#0CA678', '#FA5252', '#5C7CFA', '#BE4BDB'];

const CATS: Record<string, { icon: IconName; color: string }> = {
  // expenses
  Utilities: { icon: 'lightning-bolt', color: '#F59F00' },
  Housing: { icon: 'home-variant', color: '#4B5BF6' },
  Groceries: { icon: 'cart', color: '#12B886' },
  Household: { icon: 'sofa', color: '#15AABF' },
  Education: { icon: 'school', color: '#228BE6' },
  Transport: { icon: 'car', color: '#5C7CFA' },
  Dining_Out: { icon: 'silverware-fork-knife', color: '#FD7E14' },
  Fast_Food: { icon: 'food', color: '#FA5252' },
  Entertainment: { icon: 'movie-open', color: '#BE4BDB' },
  Insurance: { icon: 'shield-check', color: '#0CA678' },
  Health: { icon: 'heart-pulse', color: '#F04867' },
  Lifestyle: { icon: 'spa', color: '#E64980' },
  Family_Kids: { icon: 'account-child', color: '#FAB005' },
  Pets: { icon: 'paw', color: '#FD7E14' },
  Religious_Spiritual: { icon: 'candle', color: '#F59F00' },
  Travel_Vacation: { icon: 'airplane', color: '#15AABF' },
  Shopping: { icon: 'shopping', color: '#E64980' },
  Loans_Debt: { icon: 'bank-transfer-out', color: '#FA5252' },
  Taxes_Fees: { icon: 'file-document-outline', color: '#868E96' },
  Gifts: { icon: 'gift', color: '#BE4BDB' },
  Celebrations: { icon: 'party-popper', color: '#7950F2' },
  Donations: { icon: 'hand-heart', color: '#F04867' },
  Miscellaneous: { icon: 'dots-horizontal-circle', color: '#868E96' },
  // income
  Salary: { icon: 'briefcase', color: '#12B886' },
  Business_Freelance: { icon: 'laptop', color: '#0CA678' },
  Interest_Dividends: { icon: 'percent', color: '#40C057' },
  Rental_Income: { icon: 'home-city', color: '#15AABF' },
  Gifts_Received: { icon: 'gift-open', color: '#BE4BDB' },
  Refunds_Cashback: { icon: 'cash-refund', color: '#228BE6' },
  Other_Income: { icon: 'cash-plus', color: '#40C057' },
  // investments
  Savings_Funds: { icon: 'piggy-bank', color: '#8A4DF5' },
  Mutual_Funds: { icon: 'chart-pie', color: '#7950F2' },
  Stocks_ETF: { icon: 'chart-line', color: '#4B5BF6' },
  Fixed_Deposits_Bonds: { icon: 'safe', color: '#5C7CFA' },
  Retirement: { icon: 'umbrella-beach', color: '#15AABF' },
  Gold_Silver: { icon: 'gold', color: '#FAB005' },
  Insurance_Plans: { icon: 'shield-star', color: '#20C997' },
  Real_Estate: { icon: 'office-building', color: '#FD7E14' },
  Crypto_Other: { icon: 'bitcoin', color: '#F59F00' },
  // transfers
  Transfers: { icon: 'swap-horizontal', color: '#868E96' },
};

const TYPE_ICON: Record<TxType, IconName> = { Expense: 'tag', Income: 'cash-plus', Investment: 'chart-line', Transfer: 'swap-horizontal' };

function hash(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

export function catStyle(name: string, type?: TxType | '?'): { icon: IconName; color: string } {
  const k = CATS[name] ?? CATS[name.replace(/ /g, '_')];
  if (k) return k;
  return { icon: type && type !== '?' ? TYPE_ICON[type] : 'tag', color: PALETTE[hash(name) % PALETTE.length] };
}

/** Category names come from the Excel workbook with underscores (Dining_Out); show them with spaces. */
export const label = (name: string) => name.replace(/_/g, ' ');

export const KIND_STYLE: Record<string, { icon: IconName; grad: [string, string] }> = {
  Bank: { icon: 'bank', grad: ['#1971C2', '#22B8CF'] },
  Cash: { icon: 'cash', grad: ['#0CA678', '#38D9A9'] },
  Wallet: { icon: 'wallet', grad: ['#F76707', '#FAB005'] },
  'Credit Card': { icon: 'credit-card', grad: ['#25262B', '#5C5F66'] },
  Other: { icon: 'safe-square-outline', grad: ['#495057', '#868E96'] },
};
export const kindStyle = (kind: string) => KIND_STYLE[kind] ?? KIND_STYLE.Other;
