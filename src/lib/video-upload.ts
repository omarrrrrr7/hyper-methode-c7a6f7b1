import { supabase } from '@/integrations/supabase/client';
import { validateVideoFile } from '@/lib/video-rules';

export async function uploadVideo(file: File, userId: string) {
  const invalid = validateVideoFile(file);
  if (invalid) throw new Error(invalid);

  const header = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  if (String.fromCharCode(...header.slice(4, 8)) !== 'ftyp') {
    throw new Error('This file is not a compatible MP4 or MOV container.');
  }

  const extension = file.name.split('.').pop()?.toLowerCase();
  const storageKey = `${userId}/${crypto.randomUUID()}.${extension}`;
  const uploaded = await supabase.storage.from('videos').upload(storageKey, file, { contentType: file.type });
  if (uploaded.error) throw new Error(uploaded.error.message);

  const saved = await supabase
    .from('videos')
    .insert({ user_id: userId, original_filename: file.name, storage_key: storageKey, file_size: file.size })
    .select()
    .single();

  if (saved.error) {
    await supabase.storage.from('videos').remove([storageKey]);
    throw new Error(saved.error.message);
  }
  return saved.data;
}
