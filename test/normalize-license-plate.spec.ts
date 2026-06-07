import { normalizeLicensePlate } from '../src/vehicles/utils/normalize-license-plate';

describe('normalizeLicensePlate', () => {
  it('normalizes plate to uppercase without spaces', () => {
    expect(normalizeLicensePlate(' abc 1d23 ')).toBe('ABC1D23');
  });
});
