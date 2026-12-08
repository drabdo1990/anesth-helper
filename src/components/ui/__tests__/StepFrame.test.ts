import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { StepFrame, StepSection } from '../StepFrame';

const steps = [{ id: 'a', title: 'First' }, { id: 'b', title: 'Second' }, { id: 'c', title: 'Third' }];
const render = (current: string) =>
  renderToStaticMarkup(
    createElement(
      StepFrame,
      { eyebrow: 'Test', steps, current, onChange: () => {}, context: '70 kg adult', children: null },
      createElement(StepSection, { id: 'a', children: 'content-a' }),
      createElement(StepSection, { id: ['b', 'c'], children: 'content-bc' }),
    ),
  );

describe('StepFrame', () => {
  it('shows the title, N of M, the context and a button per step', () => {
    const html = render('b');
    expect(html).toContain('Second');
    expect(html).toContain('of 3');
    expect(html).toContain('70 kg adult');
    for (const label of ['Step 1: First', 'Step 2: Second', 'Step 3: Third']) expect(html).toContain(`aria-label="${label}"`);
  });
  it('keeps every section mounted and hides the inactive ones', () => {
    const html = render('a');
    expect(html).toContain('content-a');
    expect(html).toContain('content-bc');
    expect(html).toMatch(/class="hidden"[^>]*aria-hidden="true"[^>]*>content-bc/);
  });
  it('disables Back on the first step and Next on the last', () => {
    expect(render('a')).toMatch(/<button[^>]*disabled[^>]*>‹ Back/);
    expect(render('c')).toMatch(/<button[^>]*disabled[^>]*>Last step/);
  });
  it('gives every progress segment wrapper min-w-[48px]', () => {
    const wrappers = render('a').match(/<div[^>]*role="listitem"[^>]*>/g) ?? [];
    expect(wrappers).toHaveLength(steps.length);
    for (const w of wrappers) expect(w).toContain('min-w-[48px]');
  });
});
