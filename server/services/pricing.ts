import { db } from '../db/index';
import {
  BILLING_PERIODS,
  BillingPeriodConfig,
  BillingPeriodMonths,
  TARIFF_BY_ID,
  TARIFF_PLANS,
  TariffId,
  TariffPlanConfig,
  TariffPriceCalculation,
  isValidTariffId,
  normalizeBillingPeriod,
} from '../../src/config/tariffs';

export type PeriodDiscountsMap = Record<BillingPeriodMonths, number>;

export interface LivePricingConfig {
  plans: TariffPlanConfig[];
  planById: Record<TariffId, TariffPlanConfig>;
  periods: BillingPeriodConfig[];
  discounts: PeriodDiscountsMap;
}

export interface PromoValidationResult {
  valid: boolean;
  code: string;
  discountPercent: number;
  promoId?: string;
  reason?: string;
}

export async function getPeriodDiscounts(): Promise<PeriodDiscountsMap> {
  const defaults: PeriodDiscountsMap = { 1: 0, 3: 5, 6: 10, 12: 15 };
  try {
    const res = await db.query<{ value: string }>(
      "SELECT value FROM settings WHERE key = 'platform_period_discounts' LIMIT 1"
    );
    if (res.rows.length > 0 && res.rows[0].value) {
      const parsed = JSON.parse(res.rows[0].value);
      return {
        1: clampDiscount(parsed?.['1'] ?? parsed?.[1], 0),
        3: clampDiscount(parsed?.['3'] ?? parsed?.[3], 5),
        6: clampDiscount(parsed?.['6'] ?? parsed?.[6], 10),
        12: clampDiscount(parsed?.['12'] ?? parsed?.[12], 15),
      };
    }
  } catch {}
  return defaults;
}

function clampDiscount(val: unknown, fallback: number): number {
  const num = Number(val);
  if (!Number.isFinite(num) || num < 0 || num > 90) return fallback;
  return Math.round(num);
}

export async function getLivePricingConfig(): Promise<LivePricingConfig> {
  const discounts = await getPeriodDiscounts();
  const periods: BillingPeriodConfig[] = BILLING_PERIODS.map(p => ({
    ...p,
    discountPercent: discounts[p.months] ?? p.discountPercent,
  }));

  const plansMap: Record<TariffId, TariffPlanConfig> = {
    start: { ...TARIFF_BY_ID.start },
    business: { ...TARIFF_BY_ID.business },
    maximum: { ...TARIFF_BY_ID.maximum },
  };

  try {
    const res = await db.query<{
      id: string;
      name: string;
      max_locations: number;
      max_staff: number;
      monthly_price_rub: number;
      features_config?: string | null;
    }>('SELECT id, name, max_locations, max_staff, monthly_price_rub, features_config FROM tariffs');

    for (const row of res.rows) {
      if (!isValidTariffId(row.id)) continue;
      let extra: { subtitle?: string; scaleNote?: string } = {};
      if (row.features_config) {
        try {
          extra = JSON.parse(row.features_config);
        } catch {}
      }
      const base = TARIFF_BY_ID[row.id];
      plansMap[row.id] = {
        ...base,
        name: row.name || base.name,
        maxLocations: Math.max(1, Number(row.max_locations) || base.maxLocations),
        maxStaff: Math.max(1, Number(row.max_staff) || base.maxStaff),
        monthlyPriceRub: Math.max(1, Number(row.monthly_price_rub) || base.monthlyPriceRub),
        subtitle: extra.subtitle || base.subtitle,
        scaleNote: extra.scaleNote || base.scaleNote,
      };
    }
  } catch (err) {
    console.warn('[PricingService] Falling back to static tariffs:', (err as Error).message);
  }

  const plans = [plansMap.start, plansMap.business, plansMap.maximum];
  return { plans, planById: plansMap, periods, discounts };
}

export async function calculateLiveTariffPrice(
  tariffId: TariffId,
  months: BillingPeriodMonths,
  promoDiscountPercent = 0
): Promise<TariffPriceCalculation & { promoDiscountPercent: number; promoDiscountRub: number; finalAfterPromoRub: number }> {
  const cfg = await getLivePricingConfig();
  const plan = cfg.planById[tariffId] || cfg.planById.business || TARIFF_PLANS[1];
  const cleanMonths = normalizeBillingPeriod(months);
  const periodDiscount = cfg.discounts[cleanMonths] ?? 0;

  const baseTotalRub = plan.monthlyPriceRub * cleanMonths;
  const priceAfterPeriod = Math.round(((baseTotalRub * (100 - periodDiscount)) / 100) * 100) / 100;
  const safePromo = Math.max(0, Math.min(99, Math.round(promoDiscountPercent || 0)));
  const finalAfterPromoRub =
    safePromo > 0
      ? Math.max(1, Math.round(((priceAfterPeriod * (100 - safePromo)) / 100) * 100) / 100)
      : priceAfterPeriod;
  const promoDiscountRub = Math.max(0, Math.round((priceAfterPeriod - finalAfterPromoRub) * 100) / 100);
  const savingsRub = Math.round((baseTotalRub - priceAfterPeriod) * 100) / 100;
  const effectiveMonthlyRub = Math.round((priceAfterPeriod / cleanMonths) * 100) / 100;

  return {
    tariffId: plan.id,
    months: cleanMonths,
    monthlyPriceRub: plan.monthlyPriceRub,
    baseTotalRub,
    discountPercent: periodDiscount,
    finalPriceRub: priceAfterPeriod,
    effectiveMonthlyRub,
    savingsRub,
    promoDiscountPercent: safePromo,
    promoDiscountRub,
    finalAfterPromoRub,
  };
}

export async function validatePromoCode(rawCode?: string | null): Promise<PromoValidationResult> {
  const code = String(rawCode || '')
    .trim()
    .toUpperCase();
  if (!code) {
    return { valid: false, code: '', discountPercent: 0, reason: 'Введите промокод' };
  }

  const res = await db.query<{
    id: string;
    code: string;
    discount_percent: number;
    expires_at?: string | null;
    max_uses?: number | null;
    used_count: number;
    is_active: boolean | number;
  }>(
    `SELECT id, code, discount_percent, expires_at, max_uses, used_count, is_active
     FROM promo_codes
     WHERE UPPER(code) = UPPER($1)
     LIMIT 1`,
    [code]
  );

  if (res.rows.length === 0) {
    return { valid: false, code, discountPercent: 0, reason: 'Промокод не найден' };
  }

  const promo = res.rows[0];
  if (!promo.is_active) {
    return { valid: false, code: promo.code, discountPercent: 0, reason: 'Промокод отключён' };
  }
  if (promo.expires_at && new Date(promo.expires_at) <= new Date()) {
    return { valid: false, code: promo.code, discountPercent: 0, reason: 'Срок действия промокода истёк' };
  }
  if (promo.max_uses != null && Number(promo.used_count) >= Number(promo.max_uses)) {
    return { valid: false, code: promo.code, discountPercent: 0, reason: 'Лимит активаций промокода исчерпан' };
  }

  return {
    valid: true,
    code: promo.code,
    discountPercent: Number(promo.discount_percent),
    promoId: promo.id,
  };
}
