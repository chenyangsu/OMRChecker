/**
 * Production template editor: grouped blocks, parametric patches, /template/* API.
 */

import { useCallback, useMemo, useState } from 'react';
import { Canvas } from './components/Canvas';
import { Toolbar } from './components/Toolbar';
import { BlockPanel } from './components/BlockPanel';
import { ProcessPanel } from './components/ProcessPanel';
import type { TemplateLayout } from './types/layout';
import {
  templateApi,
  type ProcessSheetResult,
} from './services/templateApi';
import {
  applyBlockOriginDelta,
  applyBlockParams,
  type BlockParamsPatch,
} from './layout/patchTemplate';
import { readResponseColumnOrder } from './layout/responseColumns';
import './App.css';

function readBlockOrigin(
  template: Record<string, unknown>,
  blockName: string,
): [number, number] | null {
  const blocks = template.fieldBlocks as
    | Record<string, { origin?: number[] }>
    | undefined;
  const origin = blocks?.[blockName]?.origin;
  if (
    Array.isArray(origin) &&
    origin.length === 2 &&
    typeof origin[0] === 'number' &&
    typeof origin[1] === 'number'
  ) {
    return [origin[0], origin[1]];
  }
  return null;
}

function App() {
  const [templateJson, setTemplateJson] = useState<Record<
    string,
    unknown
  > | null>(null);
  const [layout, setLayout] = useState<TemplateLayout | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [sheetFile, setSheetFile] = useState<File | null>(null);
  const [processResult, setProcessResult] =
    useState<ProcessSheetResult | null>(null);
  const [processError, setProcessError] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [selectedBlockName, setSelectedBlockName] = useState<string | null>(
    null,
  );
  const [status, setStatus] = useState<{
    message: string;
    ok: boolean;
  } | null>(null);

  const refreshPreview = useCallback(
    async (template: Record<string, unknown>, image: File | null) => {
      if (!image) return;
      try {
        const png = await templateApi.fetchPreviewPng(image, template);
        setPreviewUrl(URL.createObjectURL(png));
      } catch {
        // preview is best-effort after patches
      }
    },
    [],
  );

  const applyTemplate = useCallback(
    async (nextTemplate: Record<string, unknown>, okMessage: string) => {
      const previous = templateJson;
      try {
        const nextLayout = await templateApi.fetchLayout(nextTemplate);
        setTemplateJson(nextTemplate);
        setLayout(nextLayout);
        setProcessResult(null);
        setProcessError(null);
        setStatus({ message: okMessage, ok: true });
        await refreshPreview(nextTemplate, sheetFile);
      } catch (error) {
        setTemplateJson(previous);
        setStatus({ message: `Patch rejected: ${error}`, ok: false });
      }
    },
    [templateJson, sheetFile, refreshPreview],
  );

  const handleBlockMoved = useCallback(
    (blockName: string, dx: number, dy: number) => {
      if (!templateJson || (dx === 0 && dy === 0)) return;
      const next = applyBlockOriginDelta(templateJson, blockName, dx, dy);
      void applyTemplate(
        next,
        `Moved ${blockName} by (${dx}, ${dy}); layout re-expanded in Python`,
      );
    },
    [templateJson, applyTemplate],
  );

  const handleApplyParams = useCallback(
    (params: BlockParamsPatch) => {
      if (!templateJson || !selectedBlockName) return;
      const next = applyBlockParams(templateJson, selectedBlockName, params);
      void applyTemplate(
        next,
        `Updated params on ${selectedBlockName}; layout re-expanded in Python`,
      );
    },
    [templateJson, selectedBlockName, applyTemplate],
  );

  const handleProcessSheet = useCallback(async () => {
    if (!templateJson || !sheetFile) return;
    setIsProcessing(true);
    setProcessResult(null);
    setProcessError(null);
    try {
      const result = await templateApi.processSheet(sheetFile, templateJson);
      setProcessResult(result);
      const failed = result.diagnosis !== null || result.error_code !== null;
      const message = failed
        ? (result.diagnosis?.message ??
          `Sheet processing failed with error code ${result.error_code}`)
        : `Processed ${Object.keys(result.response).length} response field(s)`;
      setStatus({ message, ok: !failed });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      setProcessError(message);
      setStatus({ message: `Process failed: ${message}`, ok: false });
    } finally {
      setIsProcessing(false);
    }
  }, [sheetFile, templateJson]);

  const selectedBlock = useMemo(() => {
    if (!layout || !selectedBlockName) return null;
    return (
      layout.field_blocks.find((b) => b.name === selectedBlockName) ?? null
    );
  }, [layout, selectedBlockName]);

  const selectedOrigin =
    templateJson && selectedBlockName
      ? readBlockOrigin(templateJson, selectedBlockName)
      : null;
  const responseColumnOrder = useMemo(
    () => readResponseColumnOrder(templateJson),
    [templateJson],
  );

  return (
    <div className="app">
      <Toolbar
        templateJson={templateJson}
        layout={layout}
        onTemplateLoaded={(template, nextLayout) => {
          setTemplateJson(template);
          setLayout(nextLayout);
          setProcessResult(null);
          setProcessError(null);
        }}
        onPreviewReady={(url) => {
          setPreviewUrl(url);
        }}
        onSheetFile={(file) => {
          setSheetFile(file);
          setProcessResult(null);
          setProcessError(null);
        }}
        onStatus={(message, ok) => setStatus({ message, ok })}
      />
      {status && (
        <div className={`validation-panel ${status.ok ? 'valid' : 'invalid'}`}>
          <div className="validation-title">{status.ok ? 'OK' : 'Error'}</div>
          <pre style={{ margin: 0, whiteSpace: 'pre-wrap' }}>
            {status.message}
          </pre>
        </div>
      )}
      <div style={{ display: 'flex', flex: 1, minHeight: 0 }}>
        <Canvas
          layout={layout}
          previewUrl={previewUrl}
          onBlockMoved={handleBlockMoved}
          onBlockSelected={setSelectedBlockName}
        />
        <BlockPanel
          block={selectedBlock}
          templateOrigin={selectedOrigin}
          onApplyParams={handleApplyParams}
        />
        <ProcessPanel
          canProcess={templateJson !== null && sheetFile !== null}
          isProcessing={isProcessing}
          result={processResult}
          responseColumnOrder={responseColumnOrder}
          errorMessage={processError}
          onProcess={() => void handleProcessSheet()}
        />
      </div>
    </div>
  );
}

export default App;
