import { describe, expect, it, vi } from 'vitest';
import { collectScanBoxes } from './collectScanBoxes';
import { layoutToExcalidrawElements } from './scanBoxes';
import type { TemplateLayout } from '../types/layout';

vi.mock('@excalidraw/excalidraw', () => ({
  convertToExcalidrawElements: (
    skeletons: Array<Record<string, unknown>>,
  ): Array<Record<string, unknown>> =>
    skeletons.flatMap((skeleton, index) => {
      const shapeId = String(skeleton.id);
      return [
        skeleton,
        { type: 'text', id: `label-${index}`, containerId: shapeId },
      ];
    }),
}));

const layout: TemplateLayout = {
  template_dimensions: [100, 100],
  field_blocks: [
    {
      name: 'MCQ',
      fields: [
        {
          field_detection_type: 'BUBBLES_THRESHOLD',
          field_label: 'q1',
          id: 'q1',
          scan_boxes: [
            {
              field_label: 'q1',
              bubble_value: 'A',
              name: 'q1_A',
              x: 10,
              y: 20,
              origin: [10, 20],
              dimensions: [12, 12],
            },
          ],
        },
      ],
    },
  ],
};

describe('collectScanBoxes', () => {
  it('flattens scan boxes from every field block', () => {
    const boxes = collectScanBoxes(layout);
    expect(boxes).toHaveLength(1);
    expect(boxes[0].bubble_value).toBe('A');
    expect(boxes[0].blockName).toBe('MCQ');
  });

  it('converts labelled boxes into complete Excalidraw elements', () => {
    const elements = layoutToExcalidrawElements(layout);

    expect(elements.length).toBeGreaterThan(0);
    expect(elements.every((element) => element.locked !== undefined)).toBe(
      true,
    );
  });
});
