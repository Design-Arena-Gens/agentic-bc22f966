import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { jobStore } from '@/lib/jobs';
import { generateVideo } from '@/lib/provider';

const Schema = z.object({
  prompt: z.string().min(3),
  duration: z.number().int().min(1).max(3600),
  aspect: z.enum(['16:9', '9:16']),
});

export async function POST(req: NextRequest) {
  try {
    const json = await req.json();
    const parsed = Schema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
    }

    const { prompt, duration, aspect } = parsed.data;
    const job = jobStore.create({ prompt, duration, aspect, url: undefined, provider: undefined, error: undefined });

    // Fire-and-forget background task (serverless-safe best effort)
    queueMicrotask(async () => {
      try {
        jobStore.update(job.id, { status: 'running' });
        const result = await generateVideo({ prompt, duration, aspect });
        jobStore.update(job.id, { status: 'succeeded', url: result.url, provider: result.provider });
      } catch (err: any) {
        jobStore.update(job.id, { status: 'failed', error: err?.message || 'Unknown error' });
      }
    });

    return NextResponse.json({ id: job.id });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Malformed request' }, { status: 400 });
  }
}
