// OpenMetaTemplate, client and server: the project's notes, a setting,
// the brand and the texts. Imported by the platform's lib/product.js.
import { defineProduct } from '/imports/platform/api.js';
import { projectFields } from './schemas.js';
import { brand } from './brand.js';
import './i18n/en.i18n.json';

export default defineProduct({
    brand: brand,
    // Added to the platform's project schema
    projectFields: projectFields,
    // The arrays whose items are edited one at a time: the platform's item
    // operations, forms and chat know them by this name, 'notes'
    items: {
        notes: { path: 'tplNotes', label: 'title', name: 'tpl_note' }
    },
    // Shown on the Admin page; public: every client receives it (the Notes
    // tab shows it above the notes)
    settingsFields: [{
        key: 'tplNotesHint',
        label: 'tpl_settings_notes_hint',
        type: 'textarea',
        secret: false
    }]
});
