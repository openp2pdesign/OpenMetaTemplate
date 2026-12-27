// OpenMetaTemplate, server. Imported by the platform's server/product.js.
// The notes need no method of their own: they are items (both.js), changed
// with the platform's addItem, updateItem and removeItem, which check the
// user, save only what nobody else changed meanwhile, and record a version.
// The other hooks (initialProject, canEditItem...) are in PRODUCT-CONTRACT.md.
import { defineProduct, Projects } from '/imports/platform/api.js';
import './both.js';

export default defineProduct({
    // The name of a note's chat in the Discussions tab
    discussionTarget: async function(noteId, projectId) {
        const project = await Projects.findOneAsync({ _id: projectId, 'tplNotes.id': noteId });
        const note = project && project.tplNotes.find(n => n.id === noteId);
        return note && { description: note.title || 'Note', icon: 'fa fa-sticky-note' };
    },
    // What one of the notes is called in the list of a project's actions
    // (the platform's docs/platform/ACTIONS.md)
    actions: {
        kinds: { notes: 'note' }
    }
});
