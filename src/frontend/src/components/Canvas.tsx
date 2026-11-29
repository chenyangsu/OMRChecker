/**
 * Excalidraw view: grouped field blocks; drag moves block origin via parent patch.
 */

import { useEffect, useRef, useState } from 'react';
import { Excalidraw } from '@excalidraw/excalidraw';
import '@excalidraw/excalidraw/index.css';
import type { TemplateLayout } from '../types/layout';
import { layoutToExcalidrawElements } from '../layout/scanBoxes';

interface CanvasProps {
  layout: TemplateLayout | null;
  previewUrl: string | null;
  onBlockMoved: (blockName: string, dx: number, dy: number) => void;
  onBlockSelected: (blockName: string | null) => void;
}

type ElementLike = {
  id: string;
  x: number;
  y: number;
  locked?: boolean;
  groupIds?: readonly string[];
  customData?: { blockName?: string | null; role?: string };
};

function frameOriginsFromLayout(
  layout: TemplateLayout,
): Map<string, { x: number; y: number }> {
  const map = new Map<string, { x: number; y: number }>();
  for (const block of layout.field_blocks) {
    const origin = block.bounding_box_origin;
    if (origin) {
      map.set(block.name, { x: origin[0], y: origin[1] });
    } else if (block.fields[0]?.scan_boxes[0]) {
      const box = block.fields[0].scan_boxes[0];
      map.set(block.name, { x: box.x, y: box.y });
    }
  }
  return map;
}

export const Canvas: React.FC<CanvasProps> = ({
  layout,
  previewUrl,
  onBlockMoved,
  onBlockSelected,
}) => {
  const [excalidrawAPI, setExcalidrawAPI] = useState<any>(null);
  const [renderError, setRenderError] = useState<string | null>(null);
  const applyingLayout = useRef(false);
  const pointerActive = useRef(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const layoutOrigins = useRef<Map<string, { x: number; y: number }>>(
    new Map(),
  );

  useEffect(() => {
    if (!layout || !excalidrawAPI) return;
    try {
      applyingLayout.current = true;
      layoutOrigins.current = frameOriginsFromLayout(layout);
      const elements = layoutToExcalidrawElements(layout);
      excalidrawAPI.updateScene({ elements });
      requestAnimationFrame(() => {
        try {
          excalidrawAPI.scrollToContent(elements, { fitToContent: true });
        } catch {
          // ignore zoom failures
        }
        applyingLayout.current = false;
      });
      setRenderError(null);
    } catch (error) {
      applyingLayout.current = false;
      setRenderError(String(error));
    }
  }, [layout, excalidrawAPI]);

  const handleChange = (elements: readonly ElementLike[]) => {
    if (applyingLayout.current || !pointerActive.current || !layout)
      return;

    const frames = elements.filter(
      (el) => el.customData?.role === 'frame' && el.customData.blockName,
    );
    for (const frame of frames) {
      const blockName = frame.customData?.blockName as string;
      const baseline = layoutOrigins.current.get(blockName);
      if (!baseline) continue;
      const dx = Math.round(frame.x - baseline.x);
      const dy = Math.round(frame.y - baseline.y);
      if (dx === 0 && dy === 0) continue;
      if (debounceRef.current) clearTimeout(debounceRef.current);
      debounceRef.current = setTimeout(() => {
        onBlockMoved(blockName, dx, dy);
      }, 120);
      break;
    }
  };

  return (
    <div style={styles.wrap}>
      {renderError && (
        <div style={styles.error}>Canvas render error: {renderError}</div>
      )}
      <div style={styles.row}>
        <div style={styles.canvasPane}>
          <Excalidraw
            excalidrawAPI={setExcalidrawAPI}
            theme="light"
            onChange={(elements, appState) => {
              const list = elements as unknown as ElementLike[];
              handleChange(list);
              const selectedIds = Object.keys(
                appState.selectedElementIds ?? {},
              ).filter((id) => appState.selectedElementIds[id]);
              if (!selectedIds.length) {
                onBlockSelected(null);
                return;
              }
              const selected = list.find((el) => selectedIds.includes(el.id));
              onBlockSelected(selected?.customData?.blockName ?? null);
            }}
            onPointerUpdate={(payload) => {
              pointerActive.current = payload.button === 'down';
            }}
          />
        </div>
        {previewUrl && (
          <div style={styles.previewPane}>
            <div style={styles.previewTitle}>Pipeline preview</div>
            <img
              src={previewUrl}
              alt="Template preview"
              style={styles.previewImage}
            />
          </div>
        )}
      </div>
    </div>
  );
};

const styles: Record<string, React.CSSProperties> = {
  wrap: {
    height: 'calc(100vh - 100px)',
    width: '100%',
    display: 'flex',
    flexDirection: 'column',
    flex: 1,
    minHeight: 0,
  },
  error: { padding: 8, background: '#ffe6e6', color: '#660000' },
  row: { display: 'flex', flex: 1, minHeight: 0 },
  canvasPane: { flex: 1, minWidth: 0 },
  previewPane: {
    width: 360,
    borderLeft: '1px solid #ddd',
    padding: 8,
    overflow: 'auto',
    background: '#fafafa',
  },
  previewTitle: { fontWeight: 600, marginBottom: 8 },
  previewImage: { maxWidth: '100%', height: 'auto' },
};
