import { createFileRoute } from '@tanstack/react-router';
import { BrowserExporter } from '@/components/platform/BrowserExporter';

export const Route = createFileRoute('/_authenticated/tiktok-hd')({
  head: () => ({ meta: [
    { title: 'TikTok Export — HYPER METHODE' },
    { name: 'description', content: 'Convert videos to TikTok-ready MP4 in your browser. Keeps your quality as high as possible.' },
    { property: 'og:title', content: 'TikTok Export — HYPER METHODE' },
    { property: 'og:description', content: '1080×1920 H.264 exports made on your own device, no upload.' },
    { property: 'og:type', content: 'website' },
    { name: 'twitter:card', content: 'summary' },
  ] }),
  component: BrowserExporter,
});
