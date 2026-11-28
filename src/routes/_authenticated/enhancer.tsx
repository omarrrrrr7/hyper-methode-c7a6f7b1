import { createFileRoute } from '@tanstack/react-router';
import { ToolWorkspace } from '@/components/platform/Tools';
import { workspaceQuery } from '@/lib/workspace-query';

export const Route = createFileRoute('/_authenticated/enhancer')({
  loader: ({ context }) => context.queryClient.ensureQueryData(workspaceQuery),
  head: () => ({ meta: [
    { title: 'Video Enhancer — HYPER METHODE' },
    { name: 'description', content: 'Preview color adjustments on your private videos with HYPER METHODE.' },
    { property: 'og:title', content: 'Video Enhancer — HYPER METHODE' },
    { property: 'og:description', content: 'Compare your original with live color adjustments.' },
    { property: 'og:type', content: 'website' },
    { name: 'twitter:card', content: 'summary' },
  ] }),
  component: () => <ToolWorkspace mode="enhancer" />,
});
