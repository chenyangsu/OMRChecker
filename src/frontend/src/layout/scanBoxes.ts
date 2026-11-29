/**
 * Production layout → Excalidraw elements (grouped + locked per field block).
 */

import { convertToExcalidrawElements } from '@excalidraw/excalidraw';
import type { TemplateLayout } from '../types/layout';
import { collectScanBoxes } from './collectScanBoxes';
import { planLayoutElements } from './planLayoutElements';

export { collectScanBoxes };
export { planLayoutElements } from './planLayoutElements';

export function layoutToExcalidrawElements(layout: TemplateLayout) {
  const specs = planLayoutElements(layout);
  const skeletons = specs.map((spec, index) => {
    const isFrame = spec.role === 'frame';
    const isPage = spec.role === 'page';
    return {
      id: `layout-element-${index}`,
      type: 'rectangle' as const,
      x: spec.x,
      y: spec.y,
      width: spec.width,
      height: spec.height,
      strokeColor: isPage ? '#999999' : isFrame ? '#333333' : '#0066cc',
      backgroundColor: isPage || isFrame ? 'transparent' : '#e6f2ff',
      roughness: 0,
      locked: spec.locked,
      label: {
        text: spec.label,
        fontSize: isFrame ? 16 : 14,
        textAlign: 'center' as const,
        verticalAlign: 'middle' as const,
      },
    };
  });

  const elements = convertToExcalidrawElements(skeletons, {
    regenerateIds: false,
  });
  const specsById = new Map(
    skeletons.map((skeleton, index) => [skeleton.id, specs[index]]),
  );

  return elements.map((element) => {
    const sourceId =
      element.type === 'text' && element.containerId
        ? element.containerId
        : element.id;
    const spec = specsById.get(sourceId);
    if (!spec) return element;
    return {
      ...element,
      locked: spec.locked,
      groupIds: spec.groupId ? [spec.groupId] : [],
      customData: {
        blockName: spec.blockName,
        role: spec.role,
        groupId: spec.groupId,
      },
    };
  });
}
