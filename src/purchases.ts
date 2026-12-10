import { Platform } from 'react-native';
import { showPaywallModal } from './PaywallHost';
export const ENTITLEMENT = 'pro';
export type Plan = { id: 'weekly' | 'monthly' | 'annual' | 'lifetime'; title: string; price: string; per: string; trial: boolean; pkg?: unknown };
// Display fallback only (used when the store cannot be reached, e.g. web preview). Real prices come from the App Store via RevenueCat.
export const FALLBACK: Plan[] = [
  { id: 'weekly', title: 'Weekly', price: '$2.99', per: '/week', trial: true },
  { id: 'monthly', title: 'Monthly', price: '$5.99', per: '/month', trial: true },
  { id: 'annual', title: 'Yearly', price: '$29.99', per: '/year', trial: true },
  { id: 'lifetime', title: 'Lifetime', price: '$39.99', per: 'one time', trial: false },
];
let ready = false; let P: any = null;
export function initPurchases(onChange: (pro: boolean) => void) {
  const key = process.env.EXPO_PUBLIC_RC_IOS_KEY;
  if (!key || Platform.OS === 'web') { onChange(false); return; }
  try { P = require('react-native-purchases').default; } catch { onChange(false); return; }
  P.configure({ apiKey: key }); ready = true;
  const f = (i: { entitlements: { active: Record<string, unknown> } }) => onChange(!!i.entitlements.active[ENTITLEMENT]);
  P.addCustomerInfoUpdateListener(f); P.getCustomerInfo().then(f).catch(() => {});
}
const MAP: Record<string, Plan['id']> = { WEEKLY: 'weekly', MONTHLY: 'monthly', ANNUAL: 'annual', LIFETIME: 'lifetime' };
export async function loadPlans(): Promise<{ plans: Plan[]; live: boolean }> {
  if (!ready) return { plans: FALLBACK, live: false };
  try {
    const o = await P.getOfferings(); const pk: any[] = o.current?.availablePackages ?? [];
    const plans = FALLBACK.map((f) => { const p = pk.find((x) => MAP[x.packageType] === f.id || x.identifier === `$rc_${f.id}`);
      return p ? { ...f, price: p.product.priceString, trial: f.id !== 'lifetime' && !!p.product.introPrice, pkg: p } : null; }).filter(Boolean) as Plan[];
    return plans.length ? { plans, live: true } : { plans: FALLBACK, live: false };
  } catch { return { plans: FALLBACK, live: false }; }
}
export async function buy(plan: Plan): Promise<boolean> {
  if (!ready || !plan.pkg) throw new Error('The App Store is not available right now. Please try again later.');
  try { const r = await P.purchasePackage(plan.pkg); return !!r.customerInfo.entitlements.active[ENTITLEMENT]; }
  catch (e: any) { if (e?.userCancelled) return false; throw e; }
}
export async function restore(): Promise<boolean> {
  if (!ready) return false; const i = await P.restorePurchases(); return !!i.entitlements.active[ENTITLEMENT];
}

// RevenueCat's own paywall. Offering "default" (new users): weekly, monthly, annual.
// Offering "upgrade" (Settings, paying users only): adds lifetime.
export const UPGRADE_OFFERING = 'upgrade';
export async function isPro(): Promise<boolean> {
  if (!ready) return false;
  try { return !!(await P.getCustomerInfo()).entitlements.active[ENTITLEMENT]; } catch { return false; }
}
export async function showPaywall(upgrade = false): Promise<boolean> {
  let offering: any;
  if (ready) { try { const o = await P.getOfferings(); offering = upgrade ? o.all?.[UPGRADE_OFFERING] ?? o.current : o.current; } catch { /* offline */ } }
  try { await showPaywallModal(offering ?? undefined); } catch { /* ignore */ }
  return isPro();
}
export async function hasLifetime(): Promise<boolean> {
  if (!ready) return false;
  try { const e: any = (await P.getCustomerInfo()).entitlements.active[ENTITLEMENT]; return !!e && !e.expirationDate; } catch { return false; }
}
