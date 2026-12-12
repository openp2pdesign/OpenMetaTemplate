// OpenMetaTemplate, client: the Notes tab and its editor. Imported by the
// platform's client/product.js.
import { defineProduct } from '/imports/platform/api.js';
import './both.js';
import './ui/notes.css';
import './ui/notes_tab.html';
import './ui/notes_tab.js';
import './ui/notes_edit.html';
import './ui/notes_edit.js';
// annotate-trial spike
import './ui/annotate_trial.css';
import './ui/annotate_trial.html';
import './ui/annotate_trial.js';

export default defineProduct({
    // What the product draws on the platform's project page. Tab titles are
    // i18n keys.
    projectPage: {
        tabs: [{
            id: 'view-notes',
            title: 'tpl_notes_tab_title',
            icon: 'fa fa-sticky-note',
            template: 'TplNotesTab',
            order: 10
        }, {
            // annotate-trial spike
            id: 'view-annotate-trial',
            title: 'tpl_annotate_tab_title',
            icon: 'fa fa-map-marker',
            template: 'TplAnnotateTrial',
            order: 20
        }]
    }
});
