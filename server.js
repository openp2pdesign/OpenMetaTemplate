// OpenMetaTemplate, server: the method that edits a project's notes.
// Imported by the platform's server/product.js. The template uses none of the
// optional hooks (initialProject, editableProjectFields, removeProjectData,
// discussionTarget, discussionAdded, and the item hooks): see
// PRODUCT-CONTRACT.md. A new project has no notes field (collection2 drops
// empty strings), and saving empty or blank notes removes it.
import { check, Match } from 'meteor/check';
import { defineProduct, updateProjectFields } from '/imports/platform/api.js';
import './both.js';
// annotate-trial spike
import './annotations_server.js';

Meteor.methods({
    // Changes the notes of a project: its editors only (owner, invited,
    // admin). change: { from, to }, the notes the editor started from and the
    // new ones. The platform's per-field check (updateProjectFields) saves
    // them only if the notes are still `from`; otherwise it returns
    // { status: 'conflict', conflicts: { notes: { from, to, current, by } } }
    // and saves nothing, so that nobody's text is lost silently. One version
    // per save (quick saves by the same user merge into one).
    'tplEditNotes': async function(projectId, change) {
        check(projectId, String);
        check(change, { from: Match.OneOf(String, null), to: String });
        const to = change.to.trim() === '' ? '' : change.to;
        return updateProjectFields(this.userId, projectId, {
            notes: { from: change.from, to: to }
        }, { fields: ['notes'] });
    }
});

export default defineProduct({});
