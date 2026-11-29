/**
 * Patch production camelCase template.json field-block params.
 * Layout expansion stays in Python via POST /template/layout.
 */

export type FieldBlocksDict = Record<string, Record<string, unknown>>;

export type TemplateWithFieldBlocks = {
  fieldBlocks: FieldBlocksDict;
  [key: string]: unknown;
};

/** Accept plain editor state objects that carry fieldBlocks. */
export type PatchableTemplate = Record<string, unknown> & {
  fieldBlocks: FieldBlocksDict;
};

function asPatchable(template: Record<string, unknown>): PatchableTemplate {
  if (
    !template.fieldBlocks ||
    typeof template.fieldBlocks !== 'object' ||
    Array.isArray(template.fieldBlocks)
  ) {
    throw new Error('template.fieldBlocks must be a dict');
  }
  return template as PatchableTemplate;
}

export type BlockParamsPatch = {
  bubblesGap?: number;
  labelsGap?: number;
  bubbleDimensions?: [number, number];
};

function cloneTemplate<T extends TemplateWithFieldBlocks>(template: T): T {
  return structuredClone(template);
}

function requireBlock(
  template: TemplateWithFieldBlocks,
  blockName: string,
): Record<string, unknown> {
  const block = template.fieldBlocks[blockName];
  if (!block) {
    throw new Error(`Unknown field block: ${blockName}`);
  }
  return block;
}

function asOrigin(value: unknown): [number, number] {
  if (
    !Array.isArray(value) ||
    value.length !== 2 ||
    typeof value[0] !== 'number' ||
    typeof value[1] !== 'number'
  ) {
    throw new Error('field block origin must be [x, y]');
  }
  return [value[0], value[1]];
}

/** Shift a bubble or OCR/QR block origin by (dx, dy). */
export function applyBlockOriginDelta(
  template: Record<string, unknown>,
  blockName: string,
  dx: number,
  dy: number,
): Record<string, unknown> {
  const next = cloneTemplate(asPatchable(template));
  const block = requireBlock(next, blockName);
  const [ox, oy] = asOrigin(block.origin);
  block.origin = [ox + dx, oy + dy];
  return next;
}

/** Update parametric bubble gaps / dimensions on one block. */
export function applyBlockParams(
  template: Record<string, unknown>,
  blockName: string,
  params: BlockParamsPatch,
): Record<string, unknown> {
  const next = cloneTemplate(asPatchable(template));
  const block = requireBlock(next, blockName);
  if (params.bubblesGap !== undefined) {
    block.bubblesGap = params.bubblesGap;
  }
  if (params.labelsGap !== undefined) {
    block.labelsGap = params.labelsGap;
  }
  if (params.bubbleDimensions !== undefined) {
    block.bubbleDimensions = [...params.bubbleDimensions];
  }
  return next;
}

/**
 * Shift scanZone.origin when present (optional on OCR/QR).
 * Prefer applyBlockOriginDelta for the block origin; this only touches scanZone.
 */
export function applyScanZoneDelta(
  template: Record<string, unknown>,
  blockName: string,
  dx: number,
  dy: number,
): Record<string, unknown> {
  const next = cloneTemplate(asPatchable(template));
  const block = requireBlock(next, blockName);
  const scanZone = block.scanZone;
  if (!scanZone || typeof scanZone !== 'object') {
    throw new Error(`field block ${blockName} has no scanZone`);
  }
  const zone = { ...(scanZone as Record<string, unknown>) };
  const [ox, oy] = asOrigin(zone.origin ?? [0, 0]);
  zone.origin = [ox + dx, oy + dy];
  block.scanZone = zone;
  return next;
}
