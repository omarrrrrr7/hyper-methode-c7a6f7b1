import { createFileRoute } from '@tanstack/react-router';
import { ToolWorkspace } from '@/components/platform/Tools';
import { workspaceQuery } from '@/lib/workspace-query';

export const Route = createFileRoute('/_authenticated/tiktok-hd')({
  loader: ({ context }) => context.queryClient.ensureQueryData(workspaceQuery),
  head: () => ({ meta: [
    { title: 'TikTok HD Optimizer — HYPER METHODE' },
    { name: 'description', content: 'Prepare compatibility-focused TikTok export settings with HYPER METHODE.' },
    { property: 'og:title', content: 'TikTok HD Optimizer — HYPER METHODE' },
    { property: 'og:description', content: 'Configure vertical, H.264, AAC, and fast-start export settings.' },
    { property: 'og:type', content: 'website' },
    { name: 'twitter:card', content: 'summary' },
  ] }),
  component: () => <ToolWorkspace mode="tiktok" />,
});
