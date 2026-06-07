export function normalizeLicensePlate(licensePlate: string): string {
  return licensePlate.replace(/\s+/g, '').toUpperCase();
}
