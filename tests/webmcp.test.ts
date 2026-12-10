// @vitest-environment jsdom
/* eslint-disable @typescript-eslint/no-explicit-any, @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-argument -- tool output is parsed JSON */
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { createTools, mergeInputs, registerWebMcp, type ModelContextTool } from '../src/webmcp';
import { useMortgageStore } from '../src/store/mortgage-store';
import { defaultInputs } from '../src/utils/defaults';

const tool = (name: string, confirm = () => true) => createTools(undefined, confirm).find(t => t.name === name) as ModelContextTool;
const run = async (name: string, input: Record<string, unknown> = {}) => {
  const res = await tool(name).execute(input);
  return { ...res, data: JSON.parse(res.content[0].text) as Record<string, any> };
};

beforeEach(() => useMortgageStore.getState().resetAll());

describe('mergeInputs', () => {
  it('changes only the given fields and keeps the rest', () => {
    const out = mergeInputs(defaultInputs(), { mortgageData: { termYears: 20 } });
    expect(out.mortgageData.termYears).toBe(20);
    expect(out.mortgageData.propertyPrice).toBe(defaultInputs().mortgageData.propertyPrice);
  });
  it('drops invalid values', () => {
    const out = mergeInputs(defaultInputs(), { personalData: { region: 'atlantis' }, foo: 1 });
    expect(out.personalData.region).toBe('madrid');
    expect('foo' in out).toBe(false);
  });
});

describe('tools', () => {
  it('reads the simulation on screen', async () => {
    const { data } = await run('get_mortgage_simulation');
    expect(data.inputs.mortgageData.propertyPrice).toBe(250000);
    expect(data.results.figures.monthlyPayment).toBeGreaterThan(0);
  });

  it('updates the screen', async () => {
    const { data } = await run('update_mortgage_simulation', { mortgageData: { termYears: 20 }, personalData: { region: 'catalunya' } });
    expect(useMortgageStore.getState().mortgageData.termYears).toBe(20);
    expect(useMortgageStore.getState().personalData.region).toBe('catalunya');
    expect(data.valid).toBe(true);
  });

  it('calculates a what-if without touching the screen', async () => {
    const { data } = await run('calculate_mortgage', { mortgageData: { termYears: 15 } });
    expect(useMortgageStore.getState().mortgageData.termYears).toBe(30);
    const base = await run('get_mortgage_simulation');
    expect(data.figures.monthlyPayment).toBeGreaterThan(base.data.results.figures.monthlyPayment);
  });

  it('returns validation errors', async () => {
    const { data } = await run('calculate_mortgage', { mortgageData: { termYears: 99 } });
    expect(data.valid).toBe(false);
    expect(data.errors.length).toBeGreaterThan(0);
  });

  it('lists regions and builds a share link', async () => {
    expect((await run('list_regions')).data.length).toBeGreaterThanOrEqual(17);
    expect((await run('get_share_link')).data.url).toContain('#s=');
  });

  it('resets', async () => {
    useMortgageStore.getState().setMortgageData({ termYears: 10 });
    await run('reset_mortgage_simulation');
    expect(useMortgageStore.getState().mortgageData.termYears).toBe(30);
  });

  it('reset needs the user OK', async () => {
    useMortgageStore.getState().setMortgageData({ termYears: 20 });
    const res = await tool('reset_mortgage_simulation', () => false).execute({});
    expect(res.isError).toBe(true);
    expect(useMortgageStore.getState().mortgageData.termYears).toBe(20);
  });
});

describe('registerWebMcp', () => {
  it('does nothing without the API', () => {
    expect(registerWebMcp({} as Navigator)).toBe(false);
  });
  it('uses provideContext when available', () => {
    const provideContext = vi.fn();
    expect(registerWebMcp({ modelContext: { provideContext } } as unknown as Navigator)).toBe(true);
    expect(provideContext.mock.calls[0][0].tools.length).toBe(6);
  });
  it('falls back to registerTool', () => {
    const registerTool = vi.fn();
    expect(registerWebMcp({ modelContext: { registerTool } } as unknown as Navigator)).toBe(true);
    expect(registerTool).toHaveBeenCalledTimes(6);
  });
});
