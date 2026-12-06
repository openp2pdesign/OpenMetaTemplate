// Product Template, client and server: the project's notes field, the brand
// and the texts. Imported by the platform's lib/product.js.
import { ProjectSchema } from '/imports/platform/api.js';
import { projectFields } from './schemas.js';
import './i18n/en.i18n.json';

export { brand } from './brand.js';
export { projectFields };

ProjectSchema.extend(projectFields);
