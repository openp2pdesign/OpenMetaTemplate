import { Template } from 'meteor/templating';
import { Settings, Modal, currentProject, currentProjectId } from '/imports/platform/api.js';

Template.TplNotesTab.helpers({
    project: function() {
        return currentProject();
    },
    // The product's setting (Admin page), a public one
    hint: function() {
        const settings = Settings.findOne();
        return settings && settings.tplNotesHint;
    }
});

Template.TplNotesTab.events({
    'click .tpl-notes-edit': function(event) {
        event.preventDefault();
        Modal.show('TplNotesEdit', { projectId: currentProjectId() });
    }
});
