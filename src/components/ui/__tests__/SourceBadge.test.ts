import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SOURCE_BY_ID } from '../../../data/sources';
import { SourceBadge } from '../SourceBadge';

describe('SourceBadge', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders a known source id chip without warning', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const html = renderToStaticMarkup(createElement(SourceBadge, { sourceIds: ['app-generic'] }));
    expect(html).toContain('<button');
    expect(html).toContain(SOURCE_BY_ID['app-generic'].tag);
    expect(warnSpy).not.toHaveBeenCalled();
  });

  it('warns once in dev mode and renders no chip for an unknown source id', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const html = renderToStaticMarkup(createElement(SourceBadge, { sourceIds: ['unknown-test-source'] }));
    expect(html).not.toContain('<button');
    expect(warnSpy).toHaveBeenCalledTimes(1);
    expect(warnSpy).toHaveBeenCalledWith('SourceBadge: unknown source id "unknown-test-source"');
  });
});
