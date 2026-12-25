// OpenMetaTemplate, client: the Notes tab, and the form of a note. Imported
// by the platform's client/product.js.
import { defineProduct } from '/imports/platform/api.js';
import './both.js';
import './ui/notes.css';
import './ui/notes_tab.html';
import './ui/notes_tab.js';

export default defineProduct({
    // What the product draws on the platform's project page. Titles and
    // labels are i18n keys.
    projectPage: {
        tabs: [{
            id: 'view-notes',
            title: 'tpl_notes_tab_title',
            label: 'tpl_notes',
            help: 'tpl_notes_help',
            icon: 'fa fa-sticky-note',
            template: 'TplNotesTab',
            order: 10
        }],
        // The form of a note in the Details tab. The platform draws it with
        // its formSession: live updates, conflicts, "X is editing this now",
        // unsaved text, saving, deleting
        itemForms: {
            notes: {
                fields: [
                    { name: 'title', label: 'tpl_note_title' },
                    { name: 'text', label: 'tpl_note_text', long: true }
                ]
            }
        }
    }
});
