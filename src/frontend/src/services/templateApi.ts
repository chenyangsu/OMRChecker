/**
 * Client for the production template editor endpoints on src.server.app.
 */

import type { TemplateLayout } from '../types/layout';
import templateSchema from '../generated/template.schema.json';

export interface SheetDiagnosis {
  stage: string;
  code: string;
  message: string;
  suggested_actions: string[];
  details: Record<string, unknown>;
}

export interface ProcessSheetResult {
  file_id: string;
  response: Record<string, unknown>;
  raw_response: Record<string, unknown>;
  score: number | null;
  is_multi_marked: boolean;
  is_identifier_multi_marked: boolean;
  error_code: number | null;
  evaluation_meta: unknown;
  diagnosis: SheetDiagnosis | null;
}

function asFile(
  data: BlobPart,
  filename: string,
  type = 'application/json',
): File {
  return new File([data], filename, { type });
}

function buildTemplateForm(
  templateJson: Record<string, unknown>,
  configJson?: Record<string, unknown> | null,
  assets: File[] = [],
): FormData {
  const form = new FormData();
  form.append(
    'template_json',
    asFile(JSON.stringify(templateJson), 'template.json'),
  );
  if (configJson) {
    form.append('config_json', asFile(JSON.stringify(configJson), 'config.json'));
  }
  for (const asset of assets) {
    form.append('assets', asset, asset.name);
  }
  return form;
}

async function readErrorMessage(response: Response): Promise<string> {
  const text = await response.text();
  try {
    const body = JSON.parse(text);
    if (typeof body.detail === 'string') return body.detail;
    if (
      body.detail &&
      typeof body.detail === 'object' &&
      !Array.isArray(body.detail) &&
      typeof body.detail.message === 'string'
    ) {
      return body.detail.message;
    }
    if (Array.isArray(body.detail)) {
      return body.detail
        .map(
          (
            item:
              | {
                  key?: string;
                  loc?: unknown[];
                  message?: string;
                  msg?: string;
                }
              | string,
          ) =>
            typeof item === 'string'
              ? item
              : `${item.key ?? item.loc?.join('.') ?? '?'}: ${
                  item.message ?? item.msg ?? ''
                }`,
        )
        .join('\n');
    }
  } catch {
    // use raw text
  }
  return text || response.statusText;
}

export const templateApi = {
  schema: templateSchema as Record<string, unknown>,

  async processSheet(
    image: File,
    templateJson: Record<string, unknown>,
    configJson?: Record<string, unknown> | null,
    evaluationJson?: Record<string, unknown> | null,
    assets: File[] = [],
  ): Promise<ProcessSheetResult> {
    const form = buildTemplateForm(templateJson, configJson, assets);
    form.append('image', image, image.name);
    if (evaluationJson) {
      form.append(
        'evaluation_json',
        asFile(JSON.stringify(evaluationJson), 'evaluation.json'),
      );
    }
    const response = await fetch('/process-sheet', {
      method: 'POST',
      body: form,
    });
    if (!response.ok) {
      throw new Error(await readErrorMessage(response));
    }
    return response.json();
  },

  async fetchLayout(
    templateJson: Record<string, unknown>,
    configJson?: Record<string, unknown> | null,
    assets: File[] = [],
  ): Promise<TemplateLayout> {
    const response = await fetch('/template/layout', {
      method: 'POST',
      body: buildTemplateForm(templateJson, configJson, assets),
    });
    if (!response.ok) {
      throw new Error(await readErrorMessage(response));
    }
    return response.json();
  },

  async fetchPreviewPng(
    image: File,
    templateJson: Record<string, unknown>,
    configJson?: Record<string, unknown> | null,
    assets: File[] = [],
  ): Promise<Blob> {
    const form = buildTemplateForm(templateJson, configJson, assets);
    form.append('image', image, image.name);
    const response = await fetch('/template/preview', {
      method: 'POST',
      body: form,
    });
    if (!response.ok) {
      throw new Error(await readErrorMessage(response));
    }
    return response.blob();
  },

  async generateTemplate(body: {
    questionCount: number;
    questionsPerColumn?: number;
    bubbleFieldType?: string;
  }): Promise<Record<string, unknown>> {
    const response = await fetch('/template/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (!response.ok) {
      throw new Error(await readErrorMessage(response));
    }
    return response.json();
  },

  async attachReference(
    reference: File,
    relativePath = 'omr_marker.jpg',
  ): Promise<{
    relative_path: string;
    filename: string;
    width: number;
    height: number;
    bytes: number;
  }> {
    const form = new FormData();
    form.append('reference', reference, reference.name);
    form.append('relative_path', relativePath);
    const response = await fetch('/template/attach-reference', {
      method: 'POST',
      body: form,
    });
    if (!response.ok) {
      throw new Error(await readErrorMessage(response));
    }
    return response.json();
  },
};
