// @vitest-environment jsdom
import { act, createElement, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NumericStepper } from '../NumericStepper';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

interface HarnessProps {
  initialValue: number | null;
  onChangeSpy: (value: number) => void;
  label?: string;
  unit?: string;
  step?: number;
  min?: number;
  max?: number;
  decimals?: number;
  emptyText?: string;
  coarseStep?: number;
  allowKeypad?: boolean;
  keypadTitle?: string;
}

function StepperHarness({
  initialValue,
  onChangeSpy,
  label = 'Weight',
  unit = 'kg',
  step = 1,
  min = 0,
  max = 200,
  decimals = 0,
  emptyText,
  coarseStep,
  allowKeypad = true,
  keypadTitle,
}: HarnessProps) {
  const [value, setValue] = useState<number | null>(initialValue);
  return createElement(NumericStepper, {
    label,
    value,
    unit,
    step,
    min,
    max,
    decimals,
    emptyText,
    coarseStep,
    allowKeypad,
    keypadTitle,
    onChange: (next) => {
      onChangeSpy(next);
      setValue(next);
    },
  });
}

let container: HTMLDivElement;
let root: Root;

function renderHarness(props: HarnessProps) {
  act(() => {
    root.render(createElement(StepperHarness, props));
  });
}

function getButtonByAria(ariaLabel: string): HTMLButtonElement {
  const btn = container.querySelector(`button[aria-label="${ariaLabel}"]`);
  if (!(btn instanceof HTMLButtonElement)) {
    throw new Error(`Expected button with aria-label="${ariaLabel}"`);
  }
  return btn;
}

function getDialogButton(text: string): HTMLButtonElement {
  const dialog = document.body.querySelector('[role="dialog"]');
  if (!dialog) throw new Error('Expected open keypad dialog');
  const buttons = Array.from(dialog.querySelectorAll('button'));
  const match = buttons.find((b) => b.textContent?.trim() === text);
  if (!match) {
    throw new Error(`Expected dialog button with text "${text}"`);
  }
  return match;
}

function click(el: HTMLElement) {
  act(() => {
    el.click();
  });
}

describe('NumericStepper interactions', () => {
  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    document.body.innerHTML = '';
  });

  it('steps +/- by step, calls onChange with exact numbers, and updates the display', () => {
    const onChangeSpy = vi.fn<(v: number) => void>();
    renderHarness({ initialValue: 70, onChangeSpy, step: 5 });

    const valueBtn = getButtonByAria('Enter Weight');
    expect(valueBtn.textContent).toContain('70');
    expect(valueBtn.textContent).toContain('kg');

    click(getButtonByAria('Increase Weight'));
    expect(onChangeSpy).toHaveBeenNthCalledWith(1, 75);
    expect(valueBtn.textContent).toContain('75');

    click(getButtonByAria('Decrease Weight'));
    expect(onChangeSpy).toHaveBeenNthCalledWith(2, 70);
    expect(valueBtn.textContent).toContain('70');
  });

  it('renders coarse +/- buttons only when coarseStep is provided and steps by coarseStep', () => {
    const onChangeWithout = vi.fn<(v: number) => void>();
    renderHarness({ initialValue: 50, onChangeSpy: onChangeWithout, step: 1 });
    expect(container.querySelector('button[aria-label*="by "]')).toBeNull();

    const onChangeWith = vi.fn<(v: number) => void>();
    renderHarness({ initialValue: 50, onChangeSpy: onChangeWith, step: 1, coarseStep: 10 });

    const valueBtn = getButtonByAria('Enter Weight');
    const decCoarse = getButtonByAria('Decrease Weight by 10');
    const incCoarse = getButtonByAria('Increase Weight by 10');

    click(incCoarse);
    expect(onChangeWith).toHaveBeenNthCalledWith(1, 60);
    expect(valueBtn.textContent).toContain('60');

    click(decCoarse);
    expect(onChangeWith).toHaveBeenNthCalledWith(2, 50);
    expect(valueBtn.textContent).toContain('50');
  });

  it('disables all step buttons and shows emptyText when value is null', () => {
    const onChangeSpy = vi.fn<(v: number) => void>();
    renderHarness({
      initialValue: null,
      onChangeSpy,
      coarseStep: 10,
      emptyText: 'Enter weight',
    });

    expect(getButtonByAria('Decrease Weight by 10').disabled).toBe(true);
    expect(getButtonByAria('Decrease Weight').disabled).toBe(true);
    expect(getButtonByAria('Increase Weight').disabled).toBe(true);
    expect(getButtonByAria('Increase Weight by 10').disabled).toBe(true);

    const valueBtn = getButtonByAria('Enter Weight');
    expect(valueBtn.disabled).toBe(false);
    expect(valueBtn.textContent).toBe('Enter weight');
    expect(onChangeSpy).not.toHaveBeenCalled();
  });

  it('clamps below min and above max with status notices, and clears notice on a later in-range step', () => {
    const onChangeMin = vi.fn<(v: number) => void>();
    renderHarness({
      initialValue: 3,
      onChangeSpy: onChangeMin,
      step: 5,
      min: 2,
      max: 20,
      unit: 'kg',
    });

    click(getButtonByAria('Decrease Weight'));
    expect(onChangeMin).toHaveBeenNthCalledWith(1, 2);
    expect(container.querySelector('[role="status"]')?.textContent).toBe('Adjusted to minimum (2 kg)');

    click(getButtonByAria('Increase Weight'));
    expect(onChangeMin).toHaveBeenNthCalledWith(2, 7);
    expect(container.querySelector('[role="status"]')).toBeNull();

    const onChangeMax = vi.fn<(v: number) => void>();
    act(() => {
      root.unmount();
    });
    container.innerHTML = '';
    root = createRoot(container);

    renderHarness({
      initialValue: 18,
      onChangeSpy: onChangeMax,
      step: 5,
      min: 2,
      max: 20,
      unit: 'kg',
    });

    click(getButtonByAria('Increase Weight'));
    expect(onChangeMax).toHaveBeenNthCalledWith(1, 20);
    expect(container.querySelector('[role="status"]')?.textContent).toBe('Adjusted to maximum (20 kg)');

    click(getButtonByAria('Decrease Weight'));
    expect(onChangeMax).toHaveBeenNthCalledWith(2, 15);
    expect(container.querySelector('[role="status"]')).toBeNull();
  });

  it('opens keypad portal on tap, sets valid number and closes; shows error and disables Set when out of range', () => {
    const onChangeSpy = vi.fn<(v: number) => void>();
    renderHarness({
      initialValue: 40,
      onChangeSpy,
      min: 10,
      max: 150,
      unit: 'kg',
      keypadTitle: 'Patient weight',
    });

    click(getButtonByAria('Enter Weight'));
    const dialog = document.body.querySelector('[role="dialog"]');
    expect(dialog).not.toBeNull();
    expect(dialog?.getAttribute('aria-label')).toBe('Patient weight');
    expect(container.contains(dialog)).toBe(false);
    expect(dialog?.parentElement?.parentElement).toBe(document.body);

    click(getDialogButton('Clear'));
    click(getDialogButton('9'));
    expect(document.body.querySelector('[role="alert"]')?.textContent).toBe('Must be between 10 and 150 kg.');
    expect(getDialogButton('Set').disabled).toBe(true);
    expect(onChangeSpy).not.toHaveBeenCalled();

    click(getDialogButton('Clear'));
    click(getDialogButton('6'));
    click(getDialogButton('5'));
    expect(document.body.querySelector('[role="alert"]')).toBeNull();
    expect(getDialogButton('Set').disabled).toBe(false);

    click(getDialogButton('Set'));
    expect(onChangeSpy).toHaveBeenCalledTimes(1);
    expect(onChangeSpy).toHaveBeenCalledWith(65);
    expect(document.body.querySelector('[role="dialog"]')).toBeNull();
    expect(getButtonByAria('Enter Weight').textContent).toContain('65');
  });

  it('shows the Rounded to notice when keypad submits more decimal places than decimals', () => {
    const onChangeSpy = vi.fn<(v: number) => void>();
    renderHarness({
      initialValue: 1,
      onChangeSpy,
      step: 0.1,
      min: 0.5,
      max: 10,
      decimals: 1,
      unit: 'kg',
    });

    click(getButtonByAria('Enter Weight'));
    click(getDialogButton('Clear'));
    click(getDialogButton('1'));
    click(getDialogButton('.'));
    click(getDialogButton('2'));
    click(getDialogButton('5'));
    click(getDialogButton('Set'));

    expect(onChangeSpy).toHaveBeenCalledTimes(1);
    expect(onChangeSpy).toHaveBeenCalledWith(1.3);
    expect(container.querySelector('[role="status"]')?.textContent).toBe('Rounded to 1.3 kg');
  });

  it('does not open keypad when allowKeypad is false', () => {
    const onChangeSpy = vi.fn<(v: number) => void>();
    renderHarness({
      initialValue: 50,
      onChangeSpy,
      allowKeypad: false,
    });

    const valueBtn = getButtonByAria('Enter Weight');
    click(valueBtn);

    expect(document.body.querySelector('[role="dialog"]')).toBeNull();
    expect(onChangeSpy).not.toHaveBeenCalled();
  });
});
