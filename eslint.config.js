// Kit lint config: the shared rules from config/eslint.config.js.
import { createEslintConfig } from './config/eslint.config.js';

export default createEslintConfig({ ignores: ['contracts/fixtures/**'] });
