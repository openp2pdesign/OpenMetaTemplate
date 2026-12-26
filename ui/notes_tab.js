import { Template } from 'meteor/templating';
import { Settings, currentProject, selectedItemId } from '/imports/platform/api.js';

Template.TplNotesTab.helpers({
    // Reactive: the others' notes and changes show at once
    notes: function() {
        const project = currentProject();
        return project && project.tplNotes;
    },
    // The note shown in the Details tab (null: no attribute)
    current: function(note) {
        return note.id === selectedItemId() ? 'true' : null;
    },
    // The product's setting (Admin page), a public one
    hint: function() {
        const settings = Settings.findOne();
        return settings && settings.tplNotesHint;
    }
});
