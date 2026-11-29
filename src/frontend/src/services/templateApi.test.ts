import { afterEach, describe, expect, it, vi } from 'vitest';
import { templateApi } from './templateApi';

describe('templateApi.processSheet', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('posts the sheet and template using the server multipart field names', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          file_id: 'sheet.jpg',
          response: { q1: 'A' },
          raw_response: { q1: 'A' },
          score: 1,
          is_multi_marked: false,
          is_identifier_multi_marked: false,
          error_code: null,
          evaluation_meta: null,
          diagnosis: null,
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );
    vi.stubGlobal('fetch', fetchMock);
    const image = new File(['sheet'], 'sheet.jpg', { type: 'image/jpeg' });

    const result = await templateApi.processSheet(image, {
      templateDimensions: [100, 100],
    });

    expect(result.response).toEqual({ q1: 'A' });
    expect(fetchMock).toHaveBeenCalledOnce();
    const [url, request] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('/process-sheet');
    expect(request.method).toBe('POST');
    expect(request.body).toBeInstanceOf(FormData);
    const form = request.body as FormData;
    expect((form.get('image') as File).name).toBe('sheet.jpg');
    expect((form.get('template_json') as File).name).toBe('template.json');
  });

  it('surfaces the message from a structured API error', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            detail: {
              message: 'Sheet processing timed out',
              diagnosis: {
                stage: 'processing',
                code: 'PROCESSING_TIMEOUT',
                message: 'Sheet processing timed out',
                suggested_actions: [],
                details: {},
              },
            },
          }),
          { status: 504, headers: { 'Content-Type': 'application/json' } },
        ),
      ),
    );
    const image = new File(['sheet'], 'sheet.jpg', { type: 'image/jpeg' });

    await expect(
      templateApi.processSheet(image, { templateDimensions: [100, 100] }),
    ).rejects.toEqual(new Error('Sheet processing timed out'));
  });
});
