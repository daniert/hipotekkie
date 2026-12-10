import { describe, it, expect } from 'vitest';
import { parseEsNumber, parseFeinText } from '../src/utils/fein';

const FIXED = `FICHA EUROPEA DE INFORMACIÓN NORMALIZADA (FEIN) Prestamista: Banco Sabadell, S.A.
Precio de adquisición: 300.000,00 €  Importe del préstamo: 240.000,00 euros
Duración del préstamo: 30 años. Tipo de interés fijo. TIN: 2,45 %  TAE: 2,71 %
Comisión de apertura: 1.200,00 €
Bonificaciones: domiciliación de la nómina 0,30 %; seguro de hogar 0,15 %; seguro de vida contratado con la entidad 0,25 %.
Bonificación por seguro de vida 0,25 %`;

const MIXED = `CaixaBank. Importe total del crédito 180.000 €. Plazo: 300 meses. Tipo de interés mixto:
durante los 10 primeros años TIN 2,10 %; después Euríbor a 12 meses + diferencial 0,75 %. Euríbor vigente 3,30 %. TAE variable 3,12 %`;

describe('parseFeinText', () => {
  it('reads a fixed-rate FEIN', () => {
    const d = parseFeinText(FIXED);
    expect(d).toMatchObject({ bank: 'Banco Sabadell', propertyPrice: 300000, loanAmount: 240000, termYears: 30, interestType: 'fixed', interestRate: 2.45, apr: 2.71, openingCommission: 0.5 });
  });

  it('turns a commission in euros into a % of the loan', () => {
    expect(parseFeinText(FIXED).openingCommission).toBe(0.5);
  });

  it('reads a mixed FEIN in months with Euribor and spread', () => {
    const d = parseFeinText(MIXED);
    expect(d).toMatchObject({ bank: 'CaixaBank', loanAmount: 180000, termYears: 25, interestType: 'mixed', interestRate: 2.1, spread: 0.75, euribor: 3.3, fixedYears: 10 });
  });

  it('collects bonuses as linked products', () => {
    const kinds = parseFeinText('Bonificación por domiciliar la nómina: 0,30 %. Bonificación seguro de vida 0,25 %. Bonificación seguro de hogar 0,10 %').products;
    expect(kinds).toEqual([
      { kind: 'payroll', name: 'Nómina domiciliada', rateReduction: 0.3 },
      { kind: 'lifeInsurance', name: 'Seguro de vida del banco', rateReduction: 0.25 },
      { kind: 'homeInsurance', name: 'Seguro de hogar del banco', rateReduction: 0.1 },
    ]);
  });

  it('ignores text that is not a FEIN', () => {
    const d = parseFeinText('Hola, esto es una factura de 12 € del 3 % de descuento');
    expect(d.loanAmount).toBeUndefined();
    expect(d.products).toEqual([]);
  });

  it('reads the wording of the official template (Ley 5/2019, anexo I)', () => {
    const d = parseFeinText('Importe y moneda del préstamo que se concede: 200.000,00 euros. Valor estimado del inmueble: 260.000 €. Duración del préstamo: 25 años. Clase de tipo de interés aplicable: variable. Diferencial 0,80 %');
    expect(d).toMatchObject({ loanAmount: 200000, propertyPrice: 260000, termYears: 25, interestType: 'variable', spread: 0.8 });
  });

  it('parses Spanish numbers', () => {
    expect(parseEsNumber('1.234.567,89')).toBe(1234567.89);
  });
});

describe('lender name', () => {
  it('reads an unknown lender from the template label', () => {
    expect(parseFeinText('Prestamista: Banco Ficticio Precio de compraventa: 300.000 €').bank).toBe('Banco Ficticio');
  });
});

describe('linked products with costs, single premium and duration', () => {
  it('reads yearly premiums and fees', () => {
    const { products } = parseFeinText(
      'Bonificaciones por productos vinculados. Seguro de hogar con la entidad: bonificación de 0,15 %, prima anual de 280,00 euros. ' +
        'Plan de pensiones: bonificación de 0,10 %, aportación anual de 600,00 euros. Alarma: bonificación de 0,05 %, cuota anual de 180,00 euros. ' +
        'Tarjeta de crédito con uso mínimo: bonificación de 0,05 %.',
    );
    expect(products).toEqual([
      { kind: 'homeInsurance', name: 'Seguro de hogar del banco', rateReduction: 0.15, annualCost: 280 },
      { kind: 'pensionPlan', name: 'Plan de pensiones', rateReduction: 0.1, annualCost: 600 },
      { kind: 'alarm', name: 'Alarma del banco', rateReduction: 0.05, annualCost: 180 },
      { kind: 'card', name: 'Tarjeta con uso mínimo', rateReduction: 0.05 },
    ]);
  });

  it('reads a single premium that cuts the rate for some years', () => {
    const [life] = parseFeinText('Seguro de vida de prima única: bonificación de 0,30 % durante 6 años, prima única de 3.200,00 euros.').products;
    expect(life).toEqual({ kind: 'lifeInsurance', name: 'Seguro de vida del banco', rateReduction: 0.3, upfrontCost: 3200, years: 6 });
  });

  it('does not take the fixed years of a mixed loan as a product duration', () => {
    const d = parseFeinText('Tipo de interés mixto: durante los 10 primeros años TIN 2,10 %; después Euríbor + 0,65 %. Domiciliación de la nómina: bonificación de 0,25 %.');
    expect(d.fixedYears).toBe(10);
    expect(d.products).toEqual([{ kind: 'payroll', name: 'Nómina domiciliada', rateReduction: 0.25 }]);
  });
});
