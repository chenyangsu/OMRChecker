/**
 * Flatten production layout scan boxes with their parent block name.
 */

import type { TemplateLayout } from '../types/layout';

export function collectScanBoxes(layout: TemplateLayout) {
  return layout.field_blocks.flatMap((block) =>
    block.fields.flatMap((field) =>
      field.scan_boxes.map((box) => ({
        ...box,
        blockName: block.name,
      })),
    ),
  );
}
