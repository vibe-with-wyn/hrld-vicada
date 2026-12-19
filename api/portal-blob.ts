import { handleUpload, type HandleUploadBody } from '@vercel/blob/client';
import { isPortalAuthenticated, jsonResponse } from './_auth.js';

export async function POST(request: Request): Promise<Response> {
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    return jsonResponse({ error: 'BLOB_READ_WRITE_TOKEN is not configured on Vercel.' }, 500);
  }

  try {
    const body = (await request.json()) as HandleUploadBody;
    const result = await handleUpload({
      body,
      request,
      onBeforeGenerateToken: async () => {
        if (!isPortalAuthenticated(request)) {
          throw new Error('Unauthorized');
        }
        return {
          allowedContentTypes: [
            'image/webp',
            'image/jpeg',
            'image/png',
            'image/svg+xml',
            'image/gif',
            'audio/mpeg',
            'audio/mp3',
            'audio/wav',
            'audio/ogg',
            'audio/mp4',
            'audio/aac',
            'video/mp4',
            'video/webm',
            'video/quicktime',
          ],
          maximumSizeInBytes: 45 * 1024 * 1024,
          addRandomSuffix: true,
        };
      },
      onUploadCompleted: async () => {
        // Blob URL is persisted when HRLD publishes portfolio.json
      },
    });

    return jsonResponse(result, 200);
  } catch (err) {
    const message = (err as Error).message || 'Upload token error';
    const status = message === 'Unauthorized' ? 401 : 400;
    return jsonResponse({ error: message }, status);
  }
}
