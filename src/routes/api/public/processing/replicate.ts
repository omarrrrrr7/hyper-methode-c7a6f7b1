import { createFileRoute } from '@tanstack/react-router';
import { timingSafeEqual } from 'crypto';
import { z } from 'zod';
import { applyPrediction, getPrediction } from '@/lib/processing.server';

function validToken(received: string, expected: string) {
  const a = Buffer.from(received);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

export const Route = createFileRoute('/api/public/processing/replicate')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const url = new URL(request.url);
        const jobId = z.string().uuid().safeParse(url.searchParams.get('job'));
        const token = url.searchParams.get('token') ?? '';
        const expected = process.env['PROCESSING_WEBHOOK_SECRET'];
        if (!jobId.success || !expected || !validToken(token, expected)) return new Response('Invalid callback', { status: 401 });
        const payload = z.object({ id: z.string().regex(/^[A-Za-z0-9]+$/).max(255) }).safeParse(await request.json());
        if (!payload.success) return new Response('Invalid payload', { status: 400 });
        try {
          const prediction = await getPrediction(payload.data.id);
          const result = await applyPrediction(jobId.data, prediction);
          return Response.json({ ok: true, status: result.status });
        } catch (error) {
          console.error('Processing callback failed', error instanceof Error ? error.message : 'Unknown error');
          return new Response('Could not complete callback', { status: 500 });
        }
      },
    },
  },
});
