import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BILLING_PERIODS,
  BillingPeriodConfig,
  BillingPeriodMonths,
  TARIFF_BY_ID,
  TARIFF_PLANS,
  TariffId,
  TariffPlanConfig,
  TariffPriceCalculation,
  normalizeBillingPeriod,
} from '../config/tariffs';

export type PeriodDiscountsMap = Record<BillingPeriodMonths, number>;

export interface LiveTariffCalculation extends TariffPriceCalculation {
  promoDiscountPercent: number;
  promoDiscountRub: number;
  finalAfterPromoRub: number;
}

interface PricingStoreSnapshot {
  plans: TariffPlanConfig[];
  periods: BillingPeriodConfig[];
  discounts: PeriodDiscountsMap;
  loaded: boolean;
}

const DEFAULT_DISCOUNTS: PeriodDiscountsMap = { 1: 0, 3: 5, 6: 10, 12: 15 };

let cachedSnapshot: PricingStoreSnapshot = {
  plans: TARIFF_PLANS,
  periods: BILLING_PERIODS,
  discounts: DEFAULT_DISCOUNTS,
  loaded: false,
};

const listeners = new Set<() => void>();
let inflightPromise: Promise<PricingStoreSnapshot> | null = null;

async function fetchPricingFromServer(force = false): Promise<PricingStoreSnapshot> {
  if (inflightPromise && !force) return inflightPromise;

  inflightPromise = (async () => {
    try {
      const res = await fetch('/api/pricing', { credentials: 'include' });
      if (!res.ok) return cachedSnapshot;
      const data = await res.json();
      if (!data?.success) return cachedSnapshot;

      const plans: TariffPlanConfig[] = Array.isArray(data.plans) && data.plans.length > 0
        ? data.plans
        : TARIFF_PLANS;

      const discounts: PeriodDiscountsMap = {
        1: Number(data.discounts?.[1] ?? data.discounts?.['1'] ?? 0),
        3: Number(data.discounts?.[3] ?? data.discounts?.['3'] ?? 5),
        6: Number(data.discounts?.[6] ?? data.discounts?.['6'] ?? 10),
        12: Number(data.discounts?.[12] ?? data.discounts?.['12'] ?? 15),
      };

      const periods: BillingPeriodConfig[] = BILLING_PERIODS.map(p => ({
        ...p,
        discountPercent: discounts[p.months] ?? p.discountPercent,
      }));

      cachedSnapshot = {
        plans,
        periods,
        discounts,
        loaded: true,
      };
    } catch {
      // keep existing snapshot or defaults
    } finally {
      inflightPromise = null;
      listeners.forEach(fn => {
        try {
          fn();
        } catch {}
      });
    }
    return cachedSnapshot;
  })();

  return inflightPromise;
}

export function notifyPricingUpdated() {
  fetchPricingFromServer(true).catch(() => {});
}

export function useLivePricing() {
  const [snapshot, setSnapshot] = useState<PricingStoreSnapshot>(cachedSnapshot);

  useEffect(() => {
    const sync = () => setSnapshot({ ...cachedSnapshot });
    listeners.add(sync);

    if (!cachedSnapshot.loaded) {
      fetchPricingFromServer(false).catch(() => {});
    }

    return () => {
      listeners.delete(sync);
    };
  }, []);

  const planById = useMemo<Record<TariffId, TariffPlanConfig>>(() => {
    const map: Record<TariffId, TariffPlanConfig> = { ...TARIFF_BY_ID };
    for (const p of snapshot.plans) {
      map[p.id] = p;
    }
    return map;
  }, [snapshot.plans]);

  const calculatePrice = useCallback(
    (
      tariffId: TariffId,
      months: BillingPeriodMonths,
      promoDiscountPercent = 0
    ): LiveTariffCalculation => {
      const plan = planById[tariffId] || planById.business || TARIFF_BY_ID.business;
      const cleanMonths = normalizeBillingPeriod(months);
      const periodDiscount = snapshot.discounts[cleanMonths] ?? 0;
      const baseTotalRub = plan.monthlyPriceRub * cleanMonths;
      const finalPriceRub = Math.round(((baseTotalRub * (100 - periodDiscount)) / 100) * 100) / 100;
      const safePromo = Math.max(0, Math.min(99, Math.round(promoDiscountPercent || 0)));
      const finalAfterPromoRub =
        safePromo > 0
          ? Math.max(1, Math.round(((finalPriceRub * (100 - safePromo)) / 100) * 100) / 100)
          : finalPriceRub;
      const promoDiscountRub = Math.max(0, Math.round((finalPriceRub - finalAfterPromoRub) * 100) / 100);
      const savingsRub = Math.round((baseTotalRub - finalPriceRub) * 100) / 100;
      const effectiveMonthlyRub = Math.round((finalPriceRub / cleanMonths) * 100) / 100;

      return {
        tariffId: plan.id,
        months: cleanMonths,
        monthlyPriceRub: plan.monthlyPriceRub,
        baseTotalRub,
        discountPercent: periodDiscount,
        finalPriceRub,
        effectiveMonthlyRub,
        savingsRub,
        promoDiscountPercent: safePromo,
        promoDiscountRub,
        finalAfterPromoRub,
      };
    },
    [planById, snapshot.discounts]
  );

  const reload = useCallback(() => fetchPricingFromServer(true), []);

  return {
    plans: snapshot.plans,
    planById,
    periods: snapshot.periods,
    discounts: snapshot.discounts,
    loaded: snapshot.loaded,
    calculatePrice,
    reload,
  };
}
