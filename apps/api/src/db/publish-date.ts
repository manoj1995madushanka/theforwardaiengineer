/**
 * Posts and videos: publishing without a date sets it to now (specs/3-data-and-api.md, "Publish date"). A date already
 * there stays, so unpublishing and publishing again doesn't move an entry to the top.
 */
export const withPublishDate = <T extends { status: 'draft' | 'published'; publishedAt: string | null }>(
  input: T,
): T =>
  input.status === 'published' && !input.publishedAt ? { ...input, publishedAt: new Date().toISOString() } : input;
