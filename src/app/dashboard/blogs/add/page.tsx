'use client';

import { BlogEditorPage } from '@/components/blogs/BlogEditorPage';

// Blog Section → Add Blog (or ?editId=… to edit one from Blog List).
export default function AddBlogPage() {
  return <BlogEditorPage site="citycalls" />;
}
