export const DIAMOND_TO_USD = 0.005;

export const ADMIN_CUT_PERCENT = 20;

export const AGENCY_CUT_PERCENT = 10;

export const MIN_CASHOUT_DIAMONDS = 5000;

export const BONUS_TIERS = [
  { minDiamonds: 10000, bonusPercent: 5 },
  { minDiamonds: 50000, bonusPercent: 10 },
  { minDiamonds: 100000, bonusPercent: 15 },
];

export function calculatePayout(diamonds: number, hasAgency = false) {
  const grossCash = Number(diamonds) * DIAMOND_TO_USD;

  const adminCut = grossCash * (ADMIN_CUT_PERCENT / 100);

  const agencyCut = hasAgency ? grossCash * (AGENCY_CUT_PERCENT / 100) : 0;

  const matchedTier = [...BONUS_TIERS]
    .sort((a, b) => b.minDiamonds - a.minDiamonds)
    .find((tier) => diamonds >= tier.minDiamonds);

  const bonusPercent = matchedTier?.bonusPercent || 0;

  const creatorBonus = grossCash * (bonusPercent / 100);

  const netCash = grossCash - adminCut - agencyCut + creatorBonus;

  return {
    grossCash,
    adminCut,
    agencyCut,
    creatorBonus,
    netCash,
    bonusPercent,
  };
}
