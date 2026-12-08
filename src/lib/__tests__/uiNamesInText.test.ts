import { describe, expect, it } from 'vitest';
import { CHECKLISTS } from '../../data/checklists';
import { CATEGORY_LABELS } from '../../data/medications';
import { TECHNIQUES } from '../../data/techniques';
import { VIEW_LABEL } from '../phases';

interface CollectedString {
  path: string;
  text: string;
}

const collectStrings = (value: unknown, path: string): CollectedString[] => {
  if (typeof value === 'string') return [{ path, text: value }];
  if (Array.isArray(value)) {
    return value.flatMap((item, i) => {
      const label =
        item && typeof item === 'object' && 'id' in item && typeof (item as { id: unknown }).id === 'string'
          ? `[${(item as { id: string }).id}]`
          : `[${i}]`;
      return collectStrings(item, `${path}${label}`);
    });
  }
  if (value && typeof value === 'object') {
    return Object.entries(value).flatMap(([key, val]) => collectStrings(val, `${path}.${key}`));
  }
  return [];
};

const ALL_TEXTS = [...collectStrings(TECHNIQUES, 'techniques'), ...collectStrings(CHECKLISTS, 'checklists')];

describe('UI tab and step names referenced inside data prose', () => {
  const viewLabels = new Set(Object.values(VIEW_LABEL));
  const categoryLabels = Object.values(CATEGORY_LABELS);

  it('matches "(see <View>)" against exported VIEW_LABEL values', () => {
    const matches: { path: string; full: string; captured: string }[] = [];
    for (const { path, text } of ALL_TEXTS) {
      for (const m of text.matchAll(/\(see ([A-Z][\w/ ]*?)\)/g)) {
        matches.push({ path, full: m[0], captured: m[1] });
      }
    }
    expect(matches.length).toBeGreaterThan(0);
    for (const m of matches) {
      expect(viewLabels.has(m.captured), `${m.path}: "${m.full}" -> "${m.captured}" not in VIEW_LABEL`).toBe(true);
    }
  });

  it('matches "<View> tab" against exported VIEW_LABEL values', () => {
    const matches: { path: string; full: string; captured: string }[] = [];
    for (const { path, text } of ALL_TEXTS) {
      for (const m of text.matchAll(/\b(\w+) tab\b/g)) {
        matches.push({ path, full: m[0], captured: m[1] });
      }
    }
    expect(matches.length).toBeGreaterThan(0);
    for (const m of matches) {
      expect(viewLabels.has(m.captured), `${m.path}: "${m.full}" -> "${m.captured}" not in VIEW_LABEL`).toBe(true);
    }
  });

  it('matches "Dosing > <Category>" against exported CATEGORY_LABELS values', () => {
    const matches: { path: string; full: string; captured: string }[] = [];
    for (const { path, text } of ALL_TEXTS) {
      for (const m of text.matchAll(/\bDosing > ([^.,;]+)/g)) {
        matches.push({ path, full: m[0], captured: m[1].trim() });
      }
    }
    expect(matches.length).toBeGreaterThan(0);
    for (const m of matches) {
      const ok = categoryLabels.some((label) => m.captured.startsWith(label));
      expect(ok, `${m.path}: "${m.full}" -> "${m.captured}" does not start with any CATEGORY_LABELS value`).toBe(true);
    }
  });
});
