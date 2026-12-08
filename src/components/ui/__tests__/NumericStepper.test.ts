import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  NumericStepper,
  commitStepperValue,
  formatStepperValue,
  stepperNoticeText,
} from '../NumericStepper';

describe('formatStepperValue', () => {
  it('shows exact precision when stored value has more decimals than decimals prop (no hidden 1.25 -> 1.3)', () => {
    expect(formatStepperValue(1.25, 1)).toBe('1.25');
    expect(formatStepperValue(70, 1)).toBe('70.0');
    expect(formatStepperValue(0.35, 2)).toBe('0.35');
    expect(formatStepperValue(0.30000000000000004, 1)).toBe('0.3');
  });
});

describe('commitStepperValue & stepperNoticeText', () => {
  it('reports clamped-min when input is below min', () => {
    const res = commitStepperValue(0.5, 1, 10, 1);
    expect(res).toEqual({ value: 1, kind: 'clamped-min' });
    expect(stepperNoticeText(res, 1, 'mL')).toBe('Adjusted to minimum (1.0 mL)');
  });

  it('reports clamped-max when input is above max', () => {
    const res = commitStepperValue(12, 1, 10, 1);
    expect(res).toEqual({ value: 10, kind: 'clamped-max' });
    expect(stepperNoticeText(res, 1, 'mL')).toBe('Adjusted to maximum (10.0 mL)');
  });

  it('rounds to decimals and produces a rounding notice so saved value matches display', () => {
    const res = commitStepperValue(1.25, 0, 500, 1);
    expect(res).toEqual({ value: 1.3, kind: 'rounded' });
    expect(stepperNoticeText(res, 1, 'mL')).toBe('Rounded to 1.3 mL');
    expect(formatStepperValue(res.value, 1)).toBe('1.3');
  });

  it('returns exact and null notice when value needs no clamping or rounding', () => {
    const res = commitStepperValue(70.5, 0, 500, 1);
    expect(res).toEqual({ value: 70.5, kind: 'exact' });
    expect(stepperNoticeText(res, 1, 'kg')).toBeNull();
  });
});

describe('NumericStepper render', () => {
  it('renders stored 1.25 with decimals=1 as 1.25 rather than 1.3', () => {
    const html = renderToStaticMarkup(
      createElement(NumericStepper, {
        label: 'Volume',
        value: 1.25,
        unit: 'mL',
        step: 1,
        min: 0,
        max: 500,
        decimals: 1,
        allowKeypad: false,
        onChange: () => {},
      }),
    );
    expect(html).toContain('1.25');
    expect(html).not.toContain('1.3');
  });
});
