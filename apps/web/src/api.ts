import type {
  ApiError,
  CategoryView,
  ItemView,
  PostSummary,
  PostView,
  ProjectSummary,
  ProjectView,
  Section,
  SiteView,
  VideoView,
} from '@portfolio/shared';
import { useQuery } from '@tanstack/react-query';

/** A failed request. `messages` are the API's `"<field>: <reason>"` texts, or one general text. */
export class RequestError extends Error {
  constructor(
    readonly status: number,
    readonly messages: string[],
  ) {
    super(messages.join('\n'));
  }
}

/** fetch with the API's error shape turned into a RequestError. A 204 resolves to undefined. */
export async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, {
      method,
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new RequestError(0, ["Couldn't reach the server. Check your connection."]);
  }
  if (res.ok) return (res.status === 204 ? undefined : await res.json()) as T;
  const error = (await res.json().catch(() => null)) as ApiError | null;
  const message = error?.message ?? res.statusText;
  throw new RequestError(res.status, Array.isArray(message) ? message : [message]);
}

/** The query key is the API path. */
export const get = <T>(path: string) => request<T>('GET', path);

/** On the server's pages the sections are in a meta tag, so the tabs are right on the first paint. */
const inHtml = document.querySelector<HTMLMetaElement>('meta[name=sections]')?.content;

export const useSite = () =>
  useQuery({
    queryKey: ['/api/site'],
    queryFn: () => get<SiteView>('/api/site'),
    initialData: inHtml === undefined ? undefined : { sections: inHtml.split(' ').filter(Boolean) as Section[] },
  });

/** Every published project, work before personal. */
export const useProjects = () =>
  useQuery({ queryKey: ['/api/projects'], queryFn: () => get<ProjectSummary[]>('/api/projects') });

export const useProject = (slug: string) =>
  useQuery({ queryKey: [`/api/projects/${slug}`], queryFn: () => get<ProjectView>(`/api/projects/${slug}`) });

export const useCategories = () =>
  useQuery({ queryKey: ['/api/categories'], queryFn: () => get<CategoryView[]>('/api/categories') });

/** Every published item, in store order. Category pages filter this list. */
export const useItems = () => useQuery({ queryKey: ['/api/items'], queryFn: () => get<ItemView[]>('/api/items') });

export const useItem = (slug: string) =>
  useQuery({ queryKey: [`/api/items/${slug}`], queryFn: () => get<ItemView>(`/api/items/${slug}`) });

/** Newest first. The videos API comes in T15; until then that section has no content. */
export const usePosts = () => useQuery({ queryKey: ['/api/posts'], queryFn: () => get<PostSummary[]>('/api/posts') });

export const usePost = (slug: string) =>
  useQuery({ queryKey: [`/api/posts/${slug}`], queryFn: () => get<PostView>(`/api/posts/${slug}`) });

export const useVideos = () => useQuery({ queryKey: ['/api/videos'], queryFn: () => get<VideoView[]>('/api/videos') });
