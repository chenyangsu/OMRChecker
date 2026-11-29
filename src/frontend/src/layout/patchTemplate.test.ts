import { describe, expect, it } from 'vitest';
import {
  applyBlockOriginDelta,
  applyBlockParams,
  applyScanZoneDelta,
} from './patchTemplate';

const bubbleTemplate: Record<string, unknown> = {
  templateDimensions: [299, 398],
  fieldBlocks: {
    MCQBlock1: {
      fieldDetectionType: 'BUBBLES_THRESHOLD',
      bubbleFieldType: 'QTYPE_MCQ5',
      origin: [65, 79],
      bubblesGap: 43,
      labelsGap: 50,
      fieldLabels: ['q1..6'],
    },
    OtherBlock: {
      fieldDetectionType: 'BUBBLES_THRESHOLD',
      bubbleFieldType: 'QTYPE_MCQ4',
      origin: [200, 100],
      bubblesGap: 30,
      labelsGap: 40,
      fieldLabels: ['q7'],
    },
  },
};

const ocrTemplate: Record<string, unknown> = {
  fieldBlocks: {
    NameField: {
      fieldDetectionType: 'OCR',
      fieldLabels: ['name'],
      scanZone: {
        origin: [10, 20],
        dimensions: [100, 30],
      },
    },
  },
};

function block(
  template: Record<string, unknown>,
  name: string,
): Record<string, unknown> {
  return (template.fieldBlocks as Record<string, Record<string, unknown>>)[name];
}

describe('applyBlockOriginDelta', () => {
  it('shifts only the named bubble block origin', () => {
    const next = applyBlockOriginDelta(bubbleTemplate, 'MCQBlock1', 10, 5);
    expect(block(next, 'MCQBlock1').origin).toEqual([75, 84]);
    expect(block(next, 'OtherBlock').origin).toEqual([200, 100]);
    expect(block(bubbleTemplate, 'MCQBlock1').origin).toEqual([65, 79]);
  });

  it('throws when the block is missing', () => {
    expect(() =>
      applyBlockOriginDelta(bubbleTemplate, 'Missing', 1, 1),
    ).toThrow(/Missing/);
  });
});

describe('applyBlockParams', () => {
  it('updates gaps and bubble dimensions on the named block', () => {
    const next = applyBlockParams(bubbleTemplate, 'MCQBlock1', {
      bubblesGap: 44,
      labelsGap: 51,
      bubbleDimensions: [40, 40],
    });
    expect(block(next, 'MCQBlock1').bubblesGap).toBe(44);
    expect(block(next, 'MCQBlock1').labelsGap).toBe(51);
    expect(block(next, 'MCQBlock1').bubbleDimensions).toEqual([40, 40]);
    expect(block(next, 'OtherBlock').bubblesGap).toBe(30);
  });
});

describe('applyScanZoneDelta', () => {
  it('shifts OCR/QR scanZone origin', () => {
    const next = applyScanZoneDelta(ocrTemplate, 'NameField', 3, -2);
    expect(block(next, 'NameField').scanZone).toEqual({
      origin: [13, 18],
      dimensions: [100, 30],
    });
  });
});
