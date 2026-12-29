import { useState } from 'react';
import { filmScene, lookId, type SceneClip, tintFor } from '../themeScene/clip';
import type { SceneLook } from '../themeScene/uniforms';
import { useUploadFile } from './useFiles';
import { useStorefrontConfig } from './useStorefront';

/**
 * Makes the looping clips phones play for the 3D look. A look that was filmed
 * before is returned as it is. `progress` is 0–1 while one is being made.
 */
export function useSceneClips() {
  const { data: config } = useStorefrontConfig();
  const { upload } = useUploadFile('APP_STOREFRONT', config?._id ?? '', { skipGlobalToast: true });
  const [progress, setProgress] = useState<number | null>(null);

  const clipFor = async (look: SceneLook, saved?: SceneClip | null): Promise<SceneClip> => {
    const id = lookId(look);
    if (saved?.look === id) return saved;
    if (!config) throw new Error('The page is still loading. Try again in a moment.');
    setProgress(0);
    try {
      const file = await filmScene(look, setProgress);
      const { url } = await upload(file, 'APP_STOREFRONT_IMAGE');
      return { image: url, look: id, tint: tintFor(look.graphics) };
    } finally {
      setProgress(null);
    }
  };
  return { clipFor, progress };
}
