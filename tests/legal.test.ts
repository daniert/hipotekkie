import { describe, it, expect } from 'vitest';
import { defaultRegime, purchaseNotices, saleNotices } from '../src/utils/legal';
import { sanitizeInputs } from '../src/utils/share';
import { applicant, mortgage, person, sale } from './fixtures';

const ids = (notices: { id: string }[]) => notices.map(n => n.id.replace(/-t\d+$/, ''));

describe('purchase', () => {
  it('requires the spouse in community property', () => {
    const n = purchaseNotices(mortgage(), person({ applicants: [applicant(3000, 40, { maritalStatus: 'married', regime: 'community' })] }));
    expect(n[0]).toMatchObject({ level: 'required', scope: 'purchase' });
    expect(ids(n)).toContain('spouse-community');
  });

  it('separated de hecho counts as married', () => {
    const n = purchaseNotices(mortgage(), person({ applicants: [applicant(3000, 40, { maritalStatus: 'separated', regime: 'community' })] }));
    expect(ids(n)).toContain('spouse-community');
  });

  it('nothing to sign when the spouse is also an applicant', () => {
    const both = [applicant(3000, 40, { maritalStatus: 'married', partnerIsApplicant: true }), applicant(2000, 38, { maritalStatus: 'married', partnerIsApplicant: true })];
    expect(purchaseNotices(mortgage(), person({ applicants: both }))).toEqual([]);
  });

  it('flags an inconsistent couple', () => {
    const n = purchaseNotices(mortgage(), person({ applicants: [applicant(3000, 40, { maritalStatus: 'married', partnerIsApplicant: true }), applicant(2000, 38)] }));
    expect(ids(n)).toContain('spouse-mismatch');
  });

  it('separate property: family-home consent only for the habitual home', () => {
    const p = person({ applicants: [applicant(3000, 40, { maritalStatus: 'married', regime: 'separate' })], region: 'catalunya' });
    const n = purchaseNotices(mortgage(), p);
    expect(n[0]).toMatchObject({ level: 'warning' });
    expect(n[0].source.label).toContain('231-9');
    expect(purchaseNotices(mortgage({ isSecondHome: true }), p)).toEqual([]);
  });

  it('single applicants need nothing', () => {
    expect(purchaseNotices(mortgage(), person())).toEqual([]);
  });

  it('pending liquidation and partners', () => {
    expect(ids(purchaseNotices(mortgage(), person({ applicants: [applicant(3000, 50, { maritalStatus: 'divorced', pendingLiquidation: true })] })))).toEqual(['pending-liquidation']);
    expect(purchaseNotices(mortgage(), person({ applicants: [applicant(3000, 50, { maritalStatus: 'partner' })], region: 'catalunya' }))[0].level).toBe('warning');
  });

  it('default regime by region', () => {
    expect(defaultRegime('catalunya')).toBe('separate');
    expect(defaultRegime('baleares')).toBe('separate');
    expect(defaultRegime('madrid')).toBe('community');
  });
});

describe('sale', () => {
  it('ignores a disabled sale', () => {
    expect(saleNotices(sale({ enabled: false, coOwners: 3 }), 'madrid')).toEqual([]);
  });

  it('community home still married: both spouses', () => {
    expect(ids(saleNotices(sale({ statusAtPurchase: 'community', statusNow: 'married' }), 'madrid'))).toEqual(['sale-community']);
  });

  it('bought married, divorced without liquidation: the ex signs', () => {
    expect(ids(saleNotices(sale({ statusAtPurchase: 'community', statusNow: 'divorced', familyHome: false }), 'madrid'))).toEqual(['sale-post-community']);
    expect(ids(saleNotices(sale({ statusAtPurchase: 'community', statusNow: 'divorced', liquidated: true, familyHome: false }), 'madrid'))).toEqual(['sale-liquidated']);
  });

  it('bought single, married now and family home: spouse consents', () => {
    expect(ids(saleNotices(sale({ statusAtPurchase: 'single', statusNow: 'married', familyHome: true }), 'madrid'))).toEqual(['sale-family-home']);
    expect(saleNotices(sale({ statusAtPurchase: 'single', statusNow: 'married', familyHome: false }), 'madrid')).toEqual([]);
  });

  it('use assigned to the ex', () => {
    expect(ids(saleNotices(sale({ statusNow: 'divorced', useAssignedToEx: true }), 'madrid'))).toContain('sale-use-assigned');
  });

  it('inheritance: all heirs, usufruct and tax note', () => {
    const n = ids(saleNotices(sale({ acquisition: 'inheritance', coOwners: 3, widowUsufruct: true, familyHome: false }), 'madrid'));
    expect(n).toEqual(['sale-co-owners', 'sale-usufruct', 'sale-inheritance-taxes']);
  });
});

describe('sanitizing', () => {
  it('drops unknown marital values', () => {
    const out = sanitizeInputs({
      personalData: { applicants: [{ maritalStatus: 'pirate', regime: 'x', children: 99, disability: 300 }] },
      saleData: { acquisition: 'theft', statusNow: 'x', statusAtPurchase: 'y', coOwners: 0 },
    });
    expect(out.personalData.applicants[0]).toMatchObject({ maritalStatus: 'single', regime: 'community', children: 20, disability: 100 });
    expect(out.saleData).toMatchObject({ acquisition: 'purchase', statusNow: 'single', statusAtPurchase: 'single', coOwners: 1 });
  });
});
