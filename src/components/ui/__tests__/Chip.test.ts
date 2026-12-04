import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Chip } from '../Chip';

describe('Chip', () => {
  it.each(['ok', 'info', 'caution', 'danger'] as const)('%s renders its text label', (variant) => {
    const html = renderToStaticMarkup(createElement(Chip, { variant, children: 'Label text' }));
    expect(html).toContain('Label text');
  });
});
