// Kit test config: node project (pure modules, in-memory folder fake) and browser
// project (Chromium, OPFS, DOM). Presets come from config/vitest.presets.js.
import { defineConfig } from 'vitest/config';
import { nodeProject, browserProject } from './config/vitest.presets.js';

process.env.TZ = 'UTC';

export default defineConfig({ test: { projects: [nodeProject(), browserProject()] } });
