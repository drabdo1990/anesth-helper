import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { INFUSION_REGIMENS } from '../../../data/infusionRegimens';

let mockAgeYears: number | null = null;

vi.mock('../../../store/useAppStore', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../store/useAppStore')>();
  return {
    ...actual,
    useAppStore: (selector: (s: ReturnType<typeof actual.useAppStore.getState>) => unknown) => {
      const state = actual.useAppStore.getState();
      return selector({
        ...state,
        patient: { ...state.patient, ageYears: mockAgeYears },
      });
    },
  };
});

import { TivaPanel } from '../TivaPanel';

describe('TivaPanel data sourcing (G1)', () => {
  beforeEach(() => {
    mockAgeYears = null;
  });

  it('contains no uncited 0.4 rate in any TivaPanel string outside sourced Remifentanil', () => {
    const adultHtml = renderToStaticMarkup(createElement(TivaPanel, { population: 'adult' }));
    const pedHtml = renderToStaticMarkup(createElement(TivaPanel, { population: 'pediatric' }));
    const adultWithoutRemi = adultHtml.replace(/<section aria-label="Remifentanil TIVA infusion"[\s\S]*?<\/section>/, '');
    const dexTopic = adultHtml.match(/<strong[^>]*>(Dexmedetomidine[^<]*)<\/strong>/)?.[1];
    expect(dexTopic).toBeTruthy();
    expect(dexTopic).not.toContain('0.4');
    expect(adultWithoutRemi).not.toContain('0.4');
    expect(pedHtml).not.toContain('0.4');
  });

  it('reads pediatric age threshold and PRIS caution from tiva-propofol-peds data record', () => {
    const regimen = INFUSION_REGIMENS.find((r) => r.id === 'tiva-propofol-peds');

    expect(regimen?.minAgeYears).toBe(3);
    expect(regimen?.minAgeSourceIds?.length).toBeGreaterThan(0);
    expect(regimen?.pedsCaution?.sourceIds.length).toBeGreaterThan(0);

    mockAgeYears = 2;
    const underThreeHtml = renderToStaticMarkup(createElement(TivaPanel, { population: 'pediatric' }));
    expect(underThreeHtml).toContain(`Propofol maintenance not recommended under ${regimen?.minAgeYears} years`);
    expect(underThreeHtml).toContain(regimen?.pedsCaution?.title ?? '');

    mockAgeYears = 3;
    const threeYearsHtml = renderToStaticMarkup(createElement(TivaPanel, { population: 'pediatric' }));
    expect(threeYearsHtml).not.toContain(`Propofol maintenance not recommended under ${regimen?.minAgeYears} years`);
  });
});
