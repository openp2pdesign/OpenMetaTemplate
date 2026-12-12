// UI SPIKE ONLY (branch ui-spike-alt): the mockup's right panel in daisyUI (prefix tpl:, layered setup). The same
// behaviour as TplWaPanel and TplTablerPanel: the Notes field is real (formSession, tplEditNotes), others' markers.
// Tabs: a ReactiveVar (daisyUI's tabs are CSS only).
import { Template } from 'meteor/templating';
import { ReactiveVar } from 'meteor/reactive-var';
import { Projects, formSession, presenceMarkers } from '/imports/platform/api.js';
// Its CSS: built by the platform (spike 6), with the theme in ui/tailwind.css

Template.TplDaisyPanel.onCreated(function() {
    this.editing = new ReactiveVar(false);
    this.tab = new ReactiveVar('details');
});
Template.TplDaisyPanel.onRendered(function() {
    // The fields' root: re-found on each call, as the Details tab is re-created when it is shown again
    presenceMarkers(this, { itemId: null, root: () => this.find('.tpl-dz-fields') });
});
Template.TplDaisyPanel.helpers({
    editing: () => Template.instance().editing.get(),
    is: name => Template.instance().tab.get() === name,
    selected: name => String(Template.instance().tab.get() === name),
    done: function() {
        const instance = Template.instance();
        return () => instance.editing.set(false);
    },
    notes: function() {
        const project = Projects.findOne({ _id: this.projectId }, { fields: { notes: 1 } });
        return project && project.notes;
    }
});
Template.TplDaisyPanel.events({
    'click #tpl-dz-panel-edit'(event, instance) {
        instance.editing.set(true);
    },
    'click .tpl-dz-tabs [data-tab]'(event, instance) {
        event.preventDefault();
        instance.tab.set(event.currentTarget.dataset.tab);
    }
});

Template.TplDaisyPanelEditor.onRendered(function() {
    const projectId = this.data.projectId;
    this.form = formSession(this, {
        projectId: () => projectId,
        read: () => Projects.findOne({ _id: projectId }),
        root: () => this.find('form'),
        save: changes => Meteor.callAsync('tplEditNotes', projectId, changes.notes)
    });
    this.find('[data-field="notes"]').focus();
});
Template.TplDaisyPanelEditor.events({
    'click .tpl-dz-save'(event, instance) {
        instance.form.save().then(result => {
            if (!result || result.status === 'ok' || result.status === 'unchanged') instance.data.done();
        });
    },
    'click .tpl-dz-cancel'(event, instance) {
        instance.data.done();
    }
});
