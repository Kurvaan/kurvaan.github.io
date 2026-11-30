export function weightedRandom(restaurants, random = Math.random) {
  const eligible = restaurants.filter((restaurant) => restaurant.selected && restaurant.weight > 0);
  if (eligible.length === 0) throw new Error('No eligible restaurants');
  const total = eligible.reduce((sum, restaurant) => sum + restaurant.weight, 0);
  if (!Number.isFinite(total) || total <= 0) throw new Error('Invalid total weight');

  let value = random() * total;
  for (const restaurant of eligible) {
    value -= restaurant.weight;
    if (value < 0) return restaurant;
  }
  return eligible[eligible.length - 1];
}
