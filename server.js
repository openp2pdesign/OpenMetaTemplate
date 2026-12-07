// OpenMetaTemplate, server: the method that edits a project's notes.
// Imported by the platform's server/product.js. The template uses none of the
// optional hooks (initialProject, editableProjectFields, removeProjectData,
// discussionTarget, discussionAdded): see PRODUCT-CONTRACT.md. A new project
// has no notes field (collection2 drops empty strings), and saving empty or
// blank notes removes it.
import { check } from 'meteor/check';
import { defineProduct, editProject } from '/imports/platform/api.js';
import './both.js';

Meteor.methods({
    // Replaces the notes of a project: its editors only (owner, invited,
    // admin). editProject checks the user, writes and records the version.
    'tplEditNotes': async function(projectId, notes) {
        check(projectId, String);
        check(notes, String);
        await editProject(this.userId, projectId, { $set: { notes: notes } });
    }
});

export default defineProduct({});
