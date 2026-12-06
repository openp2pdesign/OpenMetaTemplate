import { Template } from 'meteor/templating';
import { ReactiveVar } from 'meteor/reactive-var';
import { i18n } from 'meteor/universe:i18n';
import { Projects, Modal } from '/imports/platform/api.js';

Template.TplNotesEdit.onCreated(function() {
    this.error = new ReactiveVar('');
});

Template.TplNotesEdit.helpers({
    notes: function() {
        const project = Projects.findOne({ _id: this.projectId });
        return project ? project.notes : '';
    },
    error: function() {
        return Template.instance().error.get();
    }
});

Template.TplNotesEdit.events({
    'click .tpl-notes-save': function(event, instance) {
        event.preventDefault();
        const notes = instance.$('.tpl-notes-input').val();
        Meteor.call('tplEditNotes', this.projectId, notes, function(error) {
            if (error) {
                instance.error.set(i18n.__('tpl_notes_error') + ': ' + (error.reason || error.error));
            } else {
                Modal.hide(instance);
            }
        });
    }
});
