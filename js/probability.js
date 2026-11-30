export function getProbabilityState(restaurants, mode) {
  const selected = restaurants.filter((r) => r.selected);
  const values = selected.map((r) => r.weight);
  const invalid = values.some((value) => !Number.isFinite(value) || value < 0);
  const total = values.reduce((sum, value) => sum + (Number.isFinite(value) ? value : 0), 0);

  if (invalid) return { valid: false, reason: 'Use non-negative numerical values for every included restaurant.', total, probabilities: new Map() };
  if (selected.length === 0) return { valid: false, reason: 'Include at least one restaurant.', total, probabilities: new Map() };
  if (mode === 'percentage' && Math.abs(total - 100) > 1e-8) {
    return { valid: false, reason: `Included restaurants currently total ${formatNumber(total)}%. They must total exactly 100%. Excluded restaurants keep their configured percentages.`, total, remaining: 100 - total, probabilities: new Map() };
  }
  if (mode === 'weight' && total <= 0) return { valid: false, reason: 'All included weights are zero. Increase at least one weight.', total, probabilities: new Map() };

  const probabilities = new Map();
  if (mode === 'percentage') {
    selected.forEach((r) => probabilities.set(r.id, r.weight / 100));
  } else if (total > 0) {
    selected.forEach((r) => probabilities.set(r.id, r.weight / total));
  }
  return { valid: true, total, probabilities, eligibleCount: selected.filter((r) => r.weight > 0).length };
}

export function formatNumber(value) {
  return Number(value.toFixed(4)).toString();
}
