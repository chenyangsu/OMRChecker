/**
 * Side panel for parametric field-block edits (gaps / bubble size).
 */

import { useEffect, useState, type CSSProperties } from 'react';
import type { LayoutFieldBlock } from '../types/layout';
import type { BlockParamsPatch } from '../layout/patchTemplate';

interface BlockPanelProps {
  block: LayoutFieldBlock | null;
  templateOrigin: [number, number] | null;
  onApplyParams: (params: BlockParamsPatch) => void;
}

export function BlockPanel({
  block,
  templateOrigin,
  onApplyParams,
}: BlockPanelProps) {
  const [bubblesGap, setBubblesGap] = useState('');
  const [labelsGap, setLabelsGap] = useState('');
  const [bubbleW, setBubbleW] = useState('');
  const [bubbleH, setBubbleH] = useState('');

  useEffect(() => {
    if (!block) return;
    const dims = block.bubble_dimensions;
    setBubblesGap('');
    setLabelsGap('');
    setBubbleW(dims ? String(dims[0]) : '');
    setBubbleH(dims ? String(dims[1]) : '');
  }, [block]);

  if (!block) {
    return (
      <aside style={styles.panel}>
        <div style={styles.title}>Block</div>
        <p style={styles.hint}>Select a field-block group on the canvas.</p>
        <p style={styles.hint}>
          Tuning tip: set <code>outputs.show_image_level</code> to 4-6 in
          config.json for debug stacks. Drag blocks to fix regional misreads;
          prefer measured origins over freeform bubble edits.
        </p>
      </aside>
    );
  }

  const isBubble = block.fields.some(
    (f) => f.field_detection_type === 'BUBBLES_THRESHOLD',
  );

  const handleApply = () => {
    const params: BlockParamsPatch = {};
    if (bubblesGap !== '') params.bubblesGap = Number(bubblesGap);
    if (labelsGap !== '') params.labelsGap = Number(labelsGap);
    if (bubbleW !== '' && bubbleH !== '') {
      params.bubbleDimensions = [Number(bubbleW), Number(bubbleH)];
    }
    onApplyParams(params);
  };

  return (
    <aside style={styles.panel}>
      <div style={styles.title}>{block.name}</div>
      <dl style={styles.dl}>
        <dt>Origin</dt>
        <dd>
          {templateOrigin
            ? `${templateOrigin[0]}, ${templateOrigin[1]}`
            : '—'}
        </dd>
        <dt>Bounding box</dt>
        <dd>
          {(block.bounding_box_origin ?? ['?', '?']).join(', ')} ·{' '}
          {(block.bounding_box_dimensions ?? ['?', '?']).join('×')}
        </dd>
      </dl>
      {isBubble && (
        <div style={styles.form}>
          <label style={styles.label}>
            bubblesGap
            <input
              style={styles.input}
              value={bubblesGap}
              placeholder="unchanged"
              onChange={(e) => setBubblesGap(e.target.value)}
            />
          </label>
          <label style={styles.label}>
            labelsGap
            <input
              style={styles.input}
              value={labelsGap}
              placeholder="unchanged"
              onChange={(e) => setLabelsGap(e.target.value)}
            />
          </label>
          <label style={styles.label}>
            bubbleDimensions
            <span style={styles.row}>
              <input
                style={styles.input}
                value={bubbleW}
                placeholder="w"
                onChange={(e) => setBubbleW(e.target.value)}
              />
              <input
                style={styles.input}
                value={bubbleH}
                placeholder="h"
                onChange={(e) => setBubbleH(e.target.value)}
              />
            </span>
          </label>
          <button type="button" style={styles.button} onClick={handleApply}>
            Apply params
          </button>
        </div>
      )}
      {!isBubble && (
        <p style={styles.hint}>
          Drag the group to move block origin (OCR/QR scanZone follows origin).
        </p>
      )}
    </aside>
  );
}

const styles: Record<string, CSSProperties> = {
  panel: {
    width: 260,
    borderLeft: '1px solid #ddd',
    padding: 12,
    background: '#fafafa',
    overflow: 'auto',
  },
  title: { fontWeight: 600, marginBottom: 8 },
  hint: { color: '#666', fontSize: 13 },
  dl: { fontSize: 13, margin: '0 0 12px' },
  form: { display: 'flex', flexDirection: 'column', gap: 8 },
  label: { display: 'flex', flexDirection: 'column', gap: 4, fontSize: 13 },
  input: { padding: 6, fontSize: 13 },
  row: { display: 'flex', gap: 6 },
  button: {
    padding: '8px 12px',
    backgroundColor: '#0066cc',
    color: 'white',
    border: 'none',
    borderRadius: 4,
    cursor: 'pointer',
  },
};
