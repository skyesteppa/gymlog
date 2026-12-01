import { defineConfig, minimal2023Preset as preset } from '@vite-pwa/assets-generator/config'

export default defineConfig({
  headLinkOptions: { preset: '2023' },
  preset: {
    ...preset,
    apple: { ...preset.apple, resizeOptions: { background: '#0b0d10' } },
    maskable: { ...preset.maskable, resizeOptions: { background: '#0b0d10' } },
  },
  images: ['public/icon.svg'],
})
