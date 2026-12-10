import { defineConfig, minimal2023Preset } from '@vite-pwa/assets-generator/config';

// Icons generated from public/logo.svg with `pnpm run icons` (or `make icons`).
export default defineConfig({
  headLinkOptions: { preset: '2023' },
  preset: {
    ...minimal2023Preset,
    // The logo is already a tile: maskable and Apple icons fill the safe area on the brand colour.
    maskable: { ...minimal2023Preset.maskable, resizeOptions: { background: '#0f6b63' } },
    apple: { ...minimal2023Preset.apple, resizeOptions: { background: '#0f6b63' } },
  },
  images: ['public/logo.svg'],
});
