/** BrickLog helpers. Posts, topics and project tags come from the database (`content.loadBlog()`). */
import type { Blog, Tag } from '@brickbot/content';

export type { Post, Tag, Blog } from '@brickbot/content';

export const topicById = (blog: Pick<Blog, 'topics'>, id: string): Tag | undefined => blog.topics.find((t) => t.id === id);
export const projectTagById = (blog: Pick<Blog, 'projects'>, id: string): Tag | undefined => blog.projects.find((t) => t.id === id);

export const readingMinutes = (html: string) => Math.max(1, Math.round(html.replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).length / 200));
