import { createFileRoute } from '@tanstack/react-router';
import { ToolWorkspace } from '@/components/platform/Tools';
import { workspaceQuery } from '@/lib/workspace-query';

export const Route = createFileRoute('/_authenticated/checker')({
  loader: ({ context }) => context.queryClient.ensureQueryData(workspaceQuery),
  head: () => ({ meta: [
    { title: 'Video Checker — HYPER METHODE' },
    { name: 'description', content: 'Inspect your private video metadata with HYPER METHODE.' },
    { property: 'og:title', content: 'Video Checker — HYPER METHODE' },
    { property: 'og:description', content: 'Inspect video properties and download a technical report.' },
    { property: 'og:type', content: 'website' },
    { name: 'twitter:card', content: 'summary' },
  ] }),
  component: () => <ToolWorkspace mode="checker" />,
});
