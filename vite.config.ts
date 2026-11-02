/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { configDefaults } from 'vitest/config'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  test: {
    // `admin/` là package riêng (deps, test, CI riêng) — xem
    // legacy/project-brain/15-admin-bai-viet-seo-design-tech-spec.md mục 3.
    exclude: [...configDefaults.exclude, 'admin/**'],
  },
})
