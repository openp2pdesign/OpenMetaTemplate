import { Template } from 'meteor/templating';
import { Projects, Modal } from '/imports/platform/api.js';

Template.TplNotesTab.helpers({
    project: function() {
        return Projects.findOne({ _id: thisProject._id });
    }
});

Template.TplNotesTab.events({
    'click .tpl-notes-edit': function(event) {
        event.preventDefault();
        Modal.show('TplNotesEdit', { projectId: thisProject._id });
    }
});
