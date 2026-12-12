// UI SPIKE ONLY (branch ui-spike-alt): the mockup's right panel with Bootstrap class names (for Tabler). The same
// behaviour as TplWaPanel (../wa/tpl_wa.js): the Notes field is real (formSession, tplEditNotes), others' markers.
import { Template } from 'meteor/templating';
import { ReactiveVar } from 'meteor/reactive-var';
import { Projects, formSession, presenceMarkers } from '/imports/platform/api.js';
import './tpl_tabler_panel.css';

Template.TplTablerPanel.onCreated(function() {
    this.editing = new ReactiveVar(false);
});
Template.TplTablerPanel.onRendered(function() {
    presenceMarkers(this, { itemId: null, root: () => this.find('.tpl-tb-fields') });
});
Template.TplTablerPanel.helpers({
    editing: () => Template.instance().editing.get(),
    done: function() {
        const instance = Template.instance();
        return () => instance.editing.set(false);
    },
    notes: function() {
        const project = Projects.findOne({ _id: this.projectId }, { fields: { notes: 1 } });
        return project && project.notes;
    }
});
Template.TplTablerPanel.events({
    'click #tpl-tb-panel-edit'(event, instance) {
        instance.editing.set(true);
    }
});

Template.TplTablerPanelEditor.onRendered(function() {
    const projectId = this.data.projectId;
    this.form = formSession(this, {
        projectId: () => projectId,
        read: () => Projects.findOne({ _id: projectId }),
        root: () => this.find('form'),
        save: changes => Meteor.callAsync('tplEditNotes', projectId, changes.notes)
    });
    this.find('[data-field="notes"]').focus();
});
Template.TplTablerPanelEditor.events({
    'click .tpl-tb-save'(event, instance) {
        instance.form.save().then(result => {
            if (!result || result.status === 'ok' || result.status === 'unchanged') instance.data.done();
        });
    },
    'click .tpl-tb-cancel'(event, instance) {
        instance.data.done();
    }
});
