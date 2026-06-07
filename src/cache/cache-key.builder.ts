export class CacheKeyBuilder {
  static vehicleList(filters: unknown = {}): string {
    return `vehicles:list:${stableJson(filters)}`;
  }

  static vehicleById(id: string): string {
    return `vehicles:id:${id}`;
  }
}

function stableJson(value: unknown): string {
  return JSON.stringify(sortStable(value));
}

function sortStable(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(sortStable);
  }

  if (!isPlainRecord(value)) {
    return value;
  }

  return Object.keys(value)
    .sort()
    .reduce<Record<string, unknown>>((sorted, key) => {
      const item = value[key];

      if (item !== undefined) {
        sorted[key] = sortStable(item);
      }

      return sorted;
    }, {});
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
