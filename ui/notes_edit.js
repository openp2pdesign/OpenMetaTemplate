import { Template } from 'meteor/templating';
import { ReactiveVar } from 'meteor/reactive-var';
import { Tracker } from 'meteor/tracker';
import { Projects, Modal, i18n } from '/imports/platform/api.js';

// The editor takes a copy of the notes when it opens and is never changed by
// others' saves while it is open (platform 0.4, REALTIME.md: forms take a
// copy). Save sends the notes it started from and the new ones: if someone
// saved other notes meanwhile, nothing is saved and the editor shows both
// texts, with a choice.
Template.TplNotesEdit.onCreated(function() {
    const project = Tracker.nonreactive(() => Projects.findOne({ _id: this.data.projectId }));
    // What the user started from (after a conflict: what they have now seen)
    this.base = project && project.notes ? project.notes : '';
    this.initial = this.base;
    this.error = new ReactiveVar('');
    this.conflict = new ReactiveVar(null);
});

const save = function(instance, projectId) {
    const notes = instance.$('.tpl-notes-input').val();
    instance.error.set('');
    Meteor.call('tplEditNotes', projectId, { from: instance.base, to: notes }, function(error, result) {
        if (error) {
            instance.error.set(i18n.__('tpl_notes_error') + ': ' + (error.reason || error.error));
        } else if (result.status === 'not-found') {
            instance.error.set(i18n.__('tpl_notes_gone'));
        } else if (result.status === 'conflict') {
            const theirs = result.conflicts.notes;
            // They are now seen: saving again is a choice, not an accident
            instance.base = theirs.current || '';
            instance.conflict.set({ theirs: theirs.current || '', by: theirs.by });
        } else {
            Modal.hide(instance);
        }
    });
};

Template.TplNotesEdit.helpers({
    // The copy taken when the editor opened (not reactive)
    notes: function() {
        return Template.instance().initial;
    },
    error: function() {
        return Template.instance().error.get();
    },
    conflict: function() {
        return Template.instance().conflict.get();
    },
    conflictBy: function() {
        const conflict = Template.instance().conflict.get();
        return conflict && conflict.by ? conflict.by : i18n.__('tpl_notes_someone');
    }
});

Template.TplNotesEdit.events({
    'click .tpl-notes-save': function(event, instance) {
        event.preventDefault();
        instance.conflict.set(null);
        save(instance, this.projectId);
    },
    // After a conflict: keep the user's text, replacing theirs
    'click .tpl-notes-use-mine': function(event, instance) {
        event.preventDefault();
        instance.conflict.set(null);
        save(instance, this.projectId);
    },
    // After a conflict: take theirs into the box (the user's text is dropped)
    'click .tpl-notes-use-theirs': function(event, instance) {
        event.preventDefault();
        const conflict = instance.conflict.get();
        instance.$('.tpl-notes-input').val(conflict ? conflict.theirs : '');
        instance.conflict.set(null);
    }
});
