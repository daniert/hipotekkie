import type { MortgageData, ShareableInputs } from '../types';
import { defaultInputs, newApplicant, newLinkedProduct, withProductTotals } from './defaults';
import { joinInputs, newScenarioId, splitInputs, type SavedHome } from './scenarios';

const PRICE = 285000;
const LOAN = 228000; // 80 %

/** Loan conditions of a demo offer on top of the base mortgage data. */
const offer = (base: MortgageData, data: Partial<MortgageData>): MortgageData => withProductTotals({ ...base, ...data });

/**
 * A complete, realistic simulation (a couple buying a second-hand flat in Madrid) with one saved home and three
 * offers, so every section shows figures. Built fresh each time: ids are generated.
 */
export function buildDemo(): { inputs: ShareableInputs; homes: SavedHome[]; activeHomeId: string; activeOfferId: string } {
  const base = defaultInputs();
  const mortgage = { ...base.mortgageData, propertyPrice: PRICE, loanAmount: LOAN, termYears: 30 };
  const bonuses = [
    newLinkedProduct('payroll', { currentCost: 0 }),
    newLinkedProduct('lifeInsurance', { currentCost: 220 }),
    newLinkedProduct('homeInsurance', { currentCost: 110 }),
  ];
  const offers = [
    { name: 'Banco A · fija sin vinculaciones', data: offer(mortgage, { interestType: 'fixed', interestRate: 3.1 }) },
    { name: 'Banco B · fija bonificada', data: offer(mortgage, { interestType: 'fixed', interestRate: 3.1, linkedProducts: bonuses }) },
    { name: 'Banco C · mixta', data: offer(mortgage, { interestType: 'mixed', interestRate: 2.4, fixedYears: 10, openingCommission: 0.25 }) },
  ];

  const shared: ShareableInputs = {
    ...base,
    mortgageData: offers[1]?.data ?? mortgage,
    personalData: {
      ...base.personalData,
      applicants: [
        newApplicant({ monthlyIncome: 2300, age: 34, maritalStatus: 'partner', partnerIsApplicant: true }),
        newApplicant({ monthlyIncome: 2000, age: 32, maritalStatus: 'partner', partnerIsApplicant: true }),
      ],
      monthlyDebts: 120,
      savings: 80000,
      region: 'madrid',
    },
  };

  const homeId = newScenarioId('h');
  const homeFields = splitInputs(shared).home;
  const savedOffers = offers.map(o => ({ id: newScenarioId('o'), name: o.name, offer: splitInputs({ ...shared, mortgageData: o.data }).offer }));
  const active = savedOffers[1] ?? savedOffers[0];
  if (!active) throw new Error('Demo without offers');
  const homes: SavedHome[] = [{ id: homeId, name: 'Piso en Madrid (demostración)', home: homeFields, offers: savedOffers }];
  const first = homes[0];
  if (!first) throw new Error('Demo without homes');
  return { inputs: joinInputs(shared, first.home, active.offer), homes, activeHomeId: homeId, activeOfferId: active.id };
}
