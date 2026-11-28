import { createFileRoute } from '@tanstack/react-router';
import { ToolWorkspace } from '@/components/platform/Tools';
import { workspaceQuery } from '@/lib/workspace-query';

export const Route = createFileRoute('/_authenticated/post')({
  loader: ({ context }) => context.queryClient.ensureQueryData(workspaceQuery),
  head: () => ({ meta: [
    { title: 'Post Studio — HYPER METHODE' },
    { name: 'description', content: 'Prepare social video captions and exports with HYPER METHODE.' },
    { property: 'og:title', content: 'Post Studio — HYPER METHODE' },
    { property: 'og:description', content: 'Prepare content for TikTok, Instagram Reels, and YouTube Shorts.' },
    { property: 'og:type', content: 'website' },
    { name: 'twitter:card', content: 'summary' },
  ] }),
  component: () => <ToolWorkspace mode="post" />,
});
