import { describe, it, expect } from 'vitest';
import { REGIONAL_TAX_DATA, TAX_DATA_AS_OF, getRegion, isRegionId, type RegionId } from '../src/data/regional-data';
import { calculateTransferTax } from '../src/utils/calculations';

const regions = Object.keys(REGIONAL_TAX_DATA) as RegionId[];
const itpFor = (region: RegionId, price: number) => calculateTransferTax(price, getRegion(region).itp);

describe('regional tax data', () => {
  it('covers the 17 regions plus Ceuta and Melilla', () => {
    expect(regions).toHaveLength(19);
  });

  it('is less than a year old (update the rates and TAX_DATA_AS_OF yearly)', () => {
    const ageDays = (Date.now() - new Date(TAX_DATA_AS_OF).getTime()) / 86_400_000;
    expect(ageDays).toBeLessThan(366);
  });

  it('cites a source for every region', () => {
    for (const id of regions) {
      expect(getRegion(id).source.url).toMatch(/^https:\/\//);
      expect(getRegion(id).source.label.length).toBeGreaterThan(5);
    }
  });

  it('ends every bracket list without an upper limit, in increasing order', () => {
    for (const id of regions) {
      const limits = getRegion(id).itp.map(b => b.upTo ?? Infinity);
      expect(limits.at(-1)).toBe(Infinity);
      expect([...limits].sort((a, b) => a - b)).toEqual(limits);
    }
  });

  // Official figures (Hacienda, «Tributación Autonómica. Medidas 2026», and the sources in the data file).
  it.each<[RegionId, number[], number, number, string]>([
    ['andalucia', [7], 10, 1.2, 'IVA'],
    ['aragon', [8, 8.5, 9, 9.5, 10], 10, 1.5, 'IVA'],
    ['asturias', [8, 9, 10], 10, 1.2, 'IVA'],
    ['baleares', [8, 9, 10, 12, 13], 10, 1.5, 'IVA'],
    ['canarias', [6.5], 7, 0.75, 'IGIC'],
    ['cantabria', [9], 10, 1.5, 'IVA'],
    ['castilla-leon', [8, 10], 10, 1.5, 'IVA'],
    ['castilla-mancha', [9], 10, 1.5, 'IVA'],
    ['catalunya', [10, 11, 12, 13], 10, 1.5, 'IVA'],
    ['ceuta', [3], 0.5, 0.25, 'IPSI'],
    ['valencia', [9, 11], 10, 1.4, 'IVA'],
    ['extremadura', [8, 10, 11], 10, 1.5, 'IVA'],
    ['galicia', [8], 10, 1.5, 'IVA'],
    ['madrid', [6], 10, 0.75, 'IVA'],
    ['melilla', [3], 4, 0.25, 'IPSI'],
    ['murcia', [7.75], 10, 1.5, 'IVA'],
    ['navarra', [6], 10, 0.5, 'IVA'],
    ['pais-vasco', [4], 10, 0.5, 'IVA'],
    ['la-rioja', [7], 10, 1, 'IVA'],
  ])('%s: ITP %j, %s %d %, AJD %d %', (id, itp, vat, ajd, vatLabel) => {
    const region = getRegion(id);
    expect(region.itp.map(b => b.rate)).toEqual(itp);
    expect(region.newProperty).toMatchObject({ vat, ajd, vatLabel });
  });

  it.each<[RegionId, number, number]>([
    ['madrid', 250000, 15000],
    ['catalunya', 1200000, 129000], // 60k + 33k + 36k
    ['baleares', 1200000, 114000], // 32k + 18k + 40k + 24k
    ['castilla-leon', 300000, 25000], // 8 % to 250k, 10 % above
    ['ceuta', 250000, 7500], // 6 % with a 50 % bonus
  ])('ITP in %s for %d € = %d €', (region, price, expected) => {
    expect(itpFor(region, price)).toBeCloseTo(expected, 6);
  });

  it('labels País Vasco as indicative and validates region ids', () => {
    expect(getRegion('pais-vasco').name).toContain('orientativo');
    expect(isRegionId('madrid')).toBe(true);
    expect(isRegionId('atlantis')).toBe(false);
    expect(isRegionId('__proto__')).toBe(false);
  });
});
