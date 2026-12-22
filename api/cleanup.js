import { list, del } from '@vercel/blob';

export async function GET(request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) {
    return new Response('Unauthorized', { status: 401 });
  }

  const cutoff = Date.now() - 5 * 24 * 60 * 60 * 1000; // 5 din
  let cursor, deleted = 0;
  do {
    const page = await list({ cursor, limit: 1000 });
    const old = page.blobs.filter((b) => new Date(b.uploadedAt).getTime() < cutoff);
    if (old.length) await del(old.map((b) => b.url));
    deleted += old.length;
    cursor = page.hasMore ? page.cursor : undefined;
  } while (cursor);

  console.log('Deleted photos:', deleted);
  return Response.json({ deleted });
}