/**
 * WebMCP: exposes the calculator to AI agents running in the browser through `navigator.modelContext`
 * (https://webmachinelearning.github.io/webmcp/). Nothing happens in browsers without the API.
 * Tools run in the page, with the same data and code as the UI: nothing is sent anywhere.
 */
import type { ShareableInputs } from './types';
import { useMortgageStore, selectInputs, selectResults } from './store/mortgage-store';
import { computeResults, type Results } from './utils/results';
import { buildShareUrl, sanitizeInputs } from './utils/share';
import { defaultInputs } from './utils/defaults';
import { REGIONAL_TAX_DATA } from './data/regional-data';
import { round2 } from './utils/math';

type JsonSchema = Record<string, unknown>;

export interface ModelContextTool {
  name: string;
  description: string;
  inputSchema: JsonSchema;
  annotations?: { readOnlyHint?: boolean };
  execute: (input: Record<string, unknown>) => Promise<ToolResponse> | ToolResponse;
}

interface ToolResponse {
  content: { type: 'text'; text: string }[];
  isError?: boolean;
}

interface ModelContext {
  registerTool?: (tool: ModelContextTool) => unknown;
  provideContext?: (context: { tools: ModelContextTool[] }) => void;
}

const text = (data: unknown): ToolResponse => ({ content: [{ type: 'text', text: JSON.stringify(data, null, 2) }] });

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Deep-merges partial inputs onto a base (arrays are replaced), then sanitises like a shared link. */
export function mergeInputs(base: ShareableInputs, patch: unknown): ShareableInputs {
  const merge = (a: unknown, b: unknown): unknown => {
    if (!isObject(a) || !isObject(b)) return b === undefined ? a : b;
    const out: Record<string, unknown> = { ...a };
    for (const [key, value] of Object.entries(b)) {
      // JSON.parse keeps "__proto__" as an own key: assigning it would swap the object's prototype.
      if (key === '__proto__' || key === 'constructor' || key === 'prototype') continue;
      out[key] = merge(Object.hasOwn(a, key) ? a[key] : undefined, value);
    }
    return out;
  };
  // JSON round trip turns NaN into null; sanitizeInputs keeps unknown/invalid values out.
  const plain = JSON.parse(JSON.stringify(base), (_k, v: unknown) => (v === null ? NaN : v)) as unknown;
  return sanitizeInputs(merge(plain, patch));
}

/** The figures an agent needs, without the long tables. */
export function summarizeResults(r: Results) {
  const result = r.result;
  return {
    valid: r.validation.isValid,
    errors: r.validation.errors,
    warnings: r.validation.warnings,
    verdict: r.verdict && { label: r.verdict.label, text: r.verdict.text },
    figures: result && {
      monthlyPayment: result.monthlyPayment,
      effectiveRate: result.effectiveRate,
      apr: result.realApr,
      phases: result.phases,
      totalInterest: result.totalInterest,
      upfrontCosts: result.totalMandatoryCosts,
      mandatoryCosts: result.mandatoryCosts,
      cashNeeded: result.cashNeeded,
      downPayment: result.downPayment,
      totalOperationCost: result.totalOperationCost,
      ltvPercent: result.ltvRatio,
      debtRatioPercent: result.affordabilityRatio,
    },
    savingsGap: r.savingsGap === null ? null : round2(r.savingsGap),
    affordability: r.affordability,
    sale: r.sale,
    legal: r.legal.map(n => ({ level: n.level, scope: n.scope, title: n.title })),
    benefits: r.benefits && { regional: r.benefits.regional.filter(b => b.applies).map(b => ({ id: b.benefit.id, label: b.benefit.label, saving: b.saving, applied: b.applied })), national: r.benefits.national.map(n => n.title) },
    linkedProducts: r.linkedProducts,
    tips: r.tips.map(t => ({ title: t.title, why: t.why, saving: t.saving })),
  };
}

const NUM = { type: 'number' };
const inputsSchema: JsonSchema = {
  type: 'object',
  description: 'Partial simulation inputs. Only the fields given change. Amounts in euros, rates in %.',
  properties: {
    mortgageData: {
      type: 'object',
      properties: {
        propertyPrice: NUM, loanAmount: NUM, interestRate: { ...NUM, description: 'Fixed TIN (fixed or the fixed part of mixed)' },
        termYears: NUM, interestType: { type: 'string', enum: ['fixed', 'variable', 'mixed'] },
        euribor: NUM, spread: NUM, fixedYears: NUM, openingCommission: { ...NUM, description: '% of the loan' },
        isSecondHome: { type: 'boolean' }, isProtectedHousing: { type: 'boolean' },
        acquisitionType: { type: 'string', enum: ['standard', 'rentToOwn', 'cooperative', 'selfBuild'] },
        linkedProducts: {
          type: 'array',
          description: 'Bank products that lower the rate (replaces the whole list)',
          items: {
            type: 'object',
            properties: {
              kind: { type: 'string', enum: ['payroll', 'homeInsurance', 'lifeInsurance', 'card', 'pensionPlan', 'alarm', 'other'] },
              name: { type: 'string' }, rateReduction: NUM, annualCost: NUM, active: { type: 'boolean' },
            },
          },
        },
      },
    },
    personalData: {
      type: 'object',
      properties: {
        applicants: { type: 'array', items: { type: 'object', properties: { monthlyIncome: NUM, age: NUM } } },
        monthlyDebts: NUM, savings: NUM,
        region: { type: 'string', enum: Object.keys(REGIONAL_TAX_DATA) },
      },
    },
    isNewProperty: { type: 'boolean', description: 'New home (IVA + AJD) instead of resale (ITP)' },
    saleData: {
      type: 'object',
      description: 'Sale of the current home in parallel with the purchase',
      properties: {
        enabled: { type: 'boolean' }, salePrice: NUM, originalPrice: NUM, originalCosts: NUM, improvements: NUM,
        outstandingMortgage: NUM, agencyCommissionRate: NUM, plusvaliaMunicipal: NUM, reinvestHabitual: { type: 'boolean' },
      },
    },
  },
};

const state = () => useMortgageStore.getState();
const current = () => selectInputs(state());

export function createTools(location: Location = window.location, confirmReset: (message: string) => boolean = m => window.confirm(m)): ModelContextTool[] {
  const tools: ModelContextTool[] = [
    {
      name: 'get_mortgage_simulation',
      description: 'Returns the simulation shown on screen: the inputs and the results (monthly payment, APR/TAE, purchase taxes, cash needed, bank verdict, tips).',
      inputSchema: { type: 'object', properties: {} },
      annotations: { readOnlyHint: true },
      execute: () => text({ inputs: current(), results: summarizeResults(selectResults(current())) }),
    },
    {
      name: 'update_mortgage_simulation',
      description: 'Changes fields of the simulation shown on screen (the user sees the change) and returns the new results.',
      inputSchema: inputsSchema,
      execute: input => {
        state().loadInputs(mergeInputs(current(), input));
        return text(summarizeResults(selectResults(current())));
      },
    },
    {
      name: 'calculate_mortgage',
      description: 'Calculates a what-if scenario without touching the screen. Fields not given take the values on screen (or the defaults if fromDefaults is true).',
      inputSchema: { ...inputsSchema, properties: { ...(inputsSchema.properties as object), fromDefaults: { type: 'boolean' } } },
      annotations: { readOnlyHint: true },
      execute: ({ fromDefaults, ...patch }) => text(summarizeResults(computeResults(mergeInputs(fromDefaults === true ? defaultInputs() : current(), patch)))),
    },
    {
      name: 'list_regions',
      description: 'Lists the Spanish autonomous regions supported, with their id, transfer tax (ITP) brackets and new-home VAT/AJD rates.',
      inputSchema: { type: 'object', properties: {} },
      annotations: { readOnlyHint: true },
      execute: () => text(Object.entries(REGIONAL_TAX_DATA).map(([id, r]) => ({ id, name: r.name, itp: r.itp, newProperty: r.newProperty }))),
    },
    {
      name: 'get_share_link',
      description: 'Returns a link that opens this simulation. The data travels in the #fragment and never reaches a server.',
      inputSchema: { type: 'object', properties: {} },
      annotations: { readOnlyHint: true },
      execute: () => text({ url: buildShareUrl(current(), location) }),
    },
    {
      name: 'reset_mortgage_simulation',
      description: 'Puts every field of the simulation on screen back to the example values.',
      inputSchema: { type: 'object', properties: {} },
      execute: () => {
        // Wipes what the user typed: only with their OK.
        if (!confirmReset('Un asistente quiere volver a los valores de ejemplo y borrar lo que has escrito. ¿Lo permites?')) {
          return { content: [{ type: 'text', text: 'The user did not allow the reset.' }], isError: true };
        }
        state().resetAll();
        return text(summarizeResults(selectResults(current())));
      },
    },
  ];
  return tools.map(tool => ({
    ...tool,
    // A bad call returns an error to the agent instead of throwing in the page.
    execute: async (input: Record<string, unknown>) => {
      try {
        return await tool.execute(isObject(input) ? input : {});
      } catch (error) {
        return { content: [{ type: 'text' as const, text: String(error) }], isError: true };
      }
    },
  }));
}

/** Registers the tools if the browser supports WebMCP. Returns whether it did. */
export function registerWebMcp(nav: Navigator & { modelContext?: ModelContext } = navigator): boolean {
  const mc = nav.modelContext;
  if (!mc) return false;
  const tools = createTools();
  if (mc.provideContext) mc.provideContext({ tools });
  else if (mc.registerTool) tools.forEach(t => mc.registerTool?.(t));
  else return false;
  return true;
}
