// Product Template, client: the Notes tab and its editor. Imported by the
// platform's client/product.js.
import './both.js';
import './ui/notes.css';
import './ui/notes_tab.html';
import './ui/notes_tab.js';
import './ui/notes_edit.html';
import './ui/notes_edit.js';

// What the product draws on the platform's project page
export const projectPage = {
    tabs: [{
        id: 'view-notes',
        title: 'The notes of this project',
        icon: 'fa fa-sticky-note',
        template: 'TplNotesTab',
        order: 10
    }]
};
