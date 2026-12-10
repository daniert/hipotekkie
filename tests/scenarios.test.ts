import { describe, it, expect } from 'vitest';
import { backupFileName, buildHomeShareUrl, compareOffers, exportBackup, joinInputs, nextName, parseBackup, readSharedHome, sanitizeHomes, splitInputs, type SavedHome } from '../src/utils/scenarios';
import { inputs, mortgage } from './fixtures';

const shared = inputs();
const homeWith = (...rates: number[]): SavedHome => {
  const { home } = splitInputs(shared);
  return { id: 'h1', name: 'Casa', home, offers: rates.map((r, i) => ({ id: `o${i}`, name: `Oferta ${i + 1}`, offer: splitInputs({ ...shared, mortgageData: mortgage({ interestRate: r }) }).offer })) };
};

describe('split and join', () => {
  it('round-trips the inputs', () => {
    const { home, offer } = splitInputs(shared);
    expect(joinInputs(shared, home, offer)).toEqual(shared);
  });
  it('keeps the price in the home and the rate in the offer', () => {
    const { home, offer } = splitInputs(shared);
    expect(home.mortgage.propertyPrice).toBe(250000);
    expect('propertyPrice' in offer).toBe(false);
    expect(offer.interestRate).toBe(3);
  });
});

describe('compareOffers', () => {
  it('marks the best offer in each metric', () => {
    const { rows, best } = compareOffers(shared, homeWith(3, 2.5));
    expect(rows).toHaveLength(2);
    expect(best.monthlyPayment).toBe('o1');
    expect(best.totalInterest).toBe('o1');
    expect(best.cashNeeded).toBeUndefined(); // same for both
  });
  it('invalid offers are excluded from the best', () => {
    const { rows, best } = compareOffers(shared, homeWith(3, 99));
    expect(rows[1].valid).toBe(false);
    expect(best.monthlyPayment).toBeUndefined();
  });
});

describe('import, export and links', () => {
  it('backs up and restores each scope', () => {
    const homes = [homeWith(3, 2.5)];
    expect(parseBackup(exportBackup('home', homes), shared)).toEqual({ scope: 'home', shared: null, homes });
    expect(parseBackup(exportBackup('offer', homes), shared)?.scope).toBe('offer');
    const other = { ...shared, saleData: { ...shared.saleData, salePrice: 123456 } };
    const all = parseBackup(exportBackup('all', homes, other), shared);
    expect(all?.scope).toBe('all');
    expect(all?.shared?.saleData.salePrice).toBe(123456);
    expect(parseBackup('{"foo":1}', shared)).toBeNull();
    expect(parseBackup('not json', shared)).toBeNull();
  });
  it('version 1 files (homes only) restore as homes', () => {
    const homes = [homeWith(3)];
    expect(parseBackup(JSON.stringify({ app: 'hipotekkie', version: 1, homes }), shared)).toEqual({ scope: 'home', shared: null, homes });
  });
  it('names backup files by scope, name and date', () => {
    const date = new Date('2026-12-10T12:00:00Z');
    expect(backupFileName('all', '', date)).toBe('hipotekkie-copia-completa-2026-12-10.json');
    expect(backupFileName('home', 'Piso Cádiz / centro', date)).toBe('hipotekkie-vivienda-piso-cadiz-centro-2026-12-10.json');
    expect(backupFileName('offer', 'Oferta 1', date)).toBe('hipotekkie-oferta-oferta-1-2026-12-10.json');
  });
  it('sanitises junk and fills missing offers', () => {
    const [home] = sanitizeHomes([{ name: 42, home: { mortgage: { propertyPrice: 'x' } } }], shared);
    expect(home.name).toBe('Vivienda 1');
    expect(home.offers).toHaveLength(1);
    expect(home.home.mortgage.propertyPrice).toBe(250000);
    expect(sanitizeHomes('nope', shared)).toEqual([]);
  });
  it('shares a home by link', () => {
    const home = homeWith(3, 2.5);
    const url = buildHomeShareUrl(home, { origin: 'https://x.test', pathname: '/' } as Location);
    expect(sanitizeHomes([readSharedHome(new URL(url).hash)], shared)[0]).toEqual(home);
    expect(readSharedHome('#h=%%%')).toBeNull();
    expect(readSharedHome('')).toBeNull();
  });
  it('next free name', () => {
    expect(nextName('Oferta', ['Oferta 1', 'Oferta 2'])).toBe('Oferta 3');
    expect(nextName('Oferta', ['Oferta 2', 'B'])).toBe('Oferta 3');
  });
});
