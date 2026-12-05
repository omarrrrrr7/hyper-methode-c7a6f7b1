import { createFileRoute } from '@tanstack/react-router';
import { DESKTOP_APP } from '@/lib/plans';

export const Route = createFileRoute('/api/public/desktop/version')({
  server: {
    handlers: {
      GET: async () => Response.json({
        latest_version: DESKTOP_APP.latestVersion,
        windows_download_url: DESKTOP_APP.windowsDownloadUrl || null,
        release_notes_url: DESKTOP_APP.releaseNotesUrl || null,
      }, { headers: { 'Cache-Control': 'public, max-age=300' } }),
    },
  },
});
