export function remaining(total, pilot) {
  if (!Number.isSafeInteger(total) || !Number.isSafeInteger(pilot) ||
      pilot < 0 || pilot > total) {
    throw new RangeError('invalid order');
  }
  return total - pilot;
}
