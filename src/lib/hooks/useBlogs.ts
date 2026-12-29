import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AxiosError } from 'axios';
import { apiClient, ApiSuccessEnvelope, ApiErrorEnvelope } from '../api/client';
import { resolveMediaUrl } from '../registrations/format';
import { WEBSITE_ORIGIN } from './useSeoMeta';

// Which website's blog: CityCalls (citycalls.in/blogs) or HiGlow (the salon
// site's /blogs). Same form and list, different API, links and defaults.
export type BlogSite = 'citycalls' | 'higlow';

const HIGLOW_WEBSITE_ORIGIN = (process.env.NEXT_PUBLIC_HIGLOW_WEBSITE_URL ?? 'https://salon.citycalls.in').replace(/\/$/, '');

export interface BlogSiteConfig {
  name: string;
  apiPath: string;
  queryKey: string;
  origin: string;
  domain: string;
  listUrl: string;
  addUrl: string;
  author: string;
  categoryPlaceholder: string;
  uploadEntity: string;
}

export const BLOG_SITES: Record<BlogSite, BlogSiteConfig> = {
  citycalls: {
    name: 'CityCalls',
    apiPath: '/websites/city-calls/blogs',
    queryKey: 'blogs',
    origin: WEBSITE_ORIGIN,
    domain: WEBSITE_ORIGIN.replace(/^https?:\/\//, ''),
    listUrl: '/dashboard/blogs/list',
    addUrl: '/dashboard/blogs/add',
    author: 'CityCalls Team',
    categoryPlaceholder: 'e.g. Home Appliance',
    uploadEntity: 'CITYCALLS_BLOG',
  },
  higlow: {
    name: 'HiGlow',
    apiPath: '/websites/higlow/blogs',
    queryKey: 'higlow-blogs',
    origin: HIGLOW_WEBSITE_ORIGIN,
    domain: HIGLOW_WEBSITE_ORIGIN.replace(/^https?:\/\//, ''),
    listUrl: '/dashboard/website/higlow/blogs/list',
    addUrl: '/dashboard/website/higlow/blogs/add',
    author: 'HiGlow Team',
    categoryPlaceholder: 'e.g. Bridal',
    uploadEntity: 'HIGLOW_BLOG',
  },
};

// An image for preview: uploads come from the API; HiGlow's bundled images
// (/assets/…) live on the HiGlow website.
export function blogImageUrl(site: BlogSite, image: string) {
  if (site === 'higlow' && image.startsWith('/assets/')) return `${BLOG_SITES.higlow.origin}${image}`;
  return resolveMediaUrl(image);
}

// Admin → Blog Section: articles for citycalls.in/blogs.
export const BLOG_STATUSES = ['PUBLISHED', 'DRAFT', 'ARCHIVED'] as const;
export type BlogStatus = (typeof BLOG_STATUSES)[number];

export interface BlogInput {
  title: string;
  h1Title: string;
  slug: string;
  excerpt: string;
  // Rich text HTML.
  content: string;
  author: string;
  category: string;
  metaKeywords: string;
  image: string;
  imageAlt: string;
  status: BlogStatus;
  featured: boolean;
  metaTitle: string;
  metaDescription: string;
  canonicalTag: string;
  ogTitle: string;
  ogImage: string;
  openGraphTags: string;
  schemaMarkup: string;
}

export interface Blog extends BlogInput {
  _id: string;
  publishedAt?: string;
  createdBy?: { name: string };
  updatedBy?: { name: string };
  createdAt: string;
  updatedAt: string;
}

// The list doesn't carry the article body or SEO fields.
export type BlogListItem = Pick<
  Blog,
  '_id' | 'title' | 'h1Title' | 'slug' | 'excerpt' | 'author' | 'category' | 'image' | 'imageAlt' | 'status' | 'featured' | 'publishedAt' | 'createdAt' | 'updatedAt' | 'createdBy' | 'updatedBy'
>;

export function useBlogList(site: BlogSite = 'citycalls') {
  const { apiPath, queryKey } = BLOG_SITES[site];
  return useQuery({
    queryKey: [queryKey],
    queryFn: async () => {
      // First open copies the website's original blogs in, so the list starts filled.
      const res = await apiClient.get<ApiSuccessEnvelope<BlogListItem[]>>(apiPath, { skipGlobalToast: true });
      return res.data.data;
    },
  });
}

export function useBlog(id: string | null, site: BlogSite = 'citycalls') {
  const { apiPath, queryKey } = BLOG_SITES[site];
  return useQuery({
    queryKey: [queryKey, id],
    queryFn: async () => {
      const res = await apiClient.get<ApiSuccessEnvelope<Blog>>(`${apiPath}/${id}`, { skipGlobalToast: true });
      return res.data.data;
    },
    enabled: !!id,
  });
}

export function useSaveBlog(site: BlogSite = 'citycalls') {
  const queryClient = useQueryClient();
  const { apiPath, queryKey } = BLOG_SITES[site];
  return useMutation<Blog, AxiosError<ApiErrorEnvelope>, { id?: string } & Partial<BlogInput>>({
    mutationFn: async ({ id, ...input }) => {
      const res = id
        ? await apiClient.patch<ApiSuccessEnvelope<Blog>>(`${apiPath}/${id}`, input, { skipGlobalToast: true })
        : await apiClient.post<ApiSuccessEnvelope<Blog>>(apiPath, input, { skipGlobalToast: true });
      return res.data.data;
    },
    onSuccess: (blog) => {
      void queryClient.invalidateQueries({ queryKey: [queryKey] });
      queryClient.setQueryData([queryKey, blog._id], blog);
    },
  });
}

export function useDeleteBlog(site: BlogSite = 'citycalls') {
  const queryClient = useQueryClient();
  const { apiPath, queryKey } = BLOG_SITES[site];
  return useMutation<void, AxiosError<ApiErrorEnvelope>, string>({
    mutationFn: async (id) => {
      await apiClient.delete(`${apiPath}/${id}`, { skipGlobalToast: true });
    },
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: [queryKey] }),
  });
}

// "5 Signs Your AC Needs Servicing!" → "5-signs-your-ac-needs-servicing"
export function slugify(text: string) {
  return text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 160);
}
