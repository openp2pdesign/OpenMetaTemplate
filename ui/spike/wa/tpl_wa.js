// UI SPIKE ONLY (branch ui-spike-alt): Web Awesome 3 in Blaze. No build step: Meteor bundles Web Awesome's ES modules
// from the product's node_modules (dependency @awesome.me/webawesome), one import per component; the theme's
// variables are a CSS file imported from JS (Meteor injects it as a <style>), plus our token mapping. NOT
// native.css (it styles plain elements: it would restyle the platform's Bootstrap pages).
import { Template } from 'meteor/templating';
import { ReactiveVar } from 'meteor/reactive-var';
import { Tracker } from 'meteor/tracker';
import { Projects, formSession, presenceMarkers } from '/imports/platform/api.js';

// The theme (default), its @imports inlined by flatten-wa-css.mjs: Meteor does not resolve them
import './tpl_wa.vendor.css';
import './tpl_wa.theme.css';
import './tpl_wa.css';
import '@awesome.me/webawesome/dist/components/badge/badge.js';
import '@awesome.me/webawesome/dist/components/button/button.js';
import '@awesome.me/webawesome/dist/components/dialog/dialog.js';
import '@awesome.me/webawesome/dist/components/drawer/drawer.js';
import '@awesome.me/webawesome/dist/components/input/input.js';
import '@awesome.me/webawesome/dist/components/option/option.js';
import '@awesome.me/webawesome/dist/components/popover/popover.js';
import '@awesome.me/webawesome/dist/components/select/select.js';
import '@awesome.me/webawesome/dist/components/tab/tab.js';
import '@awesome.me/webawesome/dist/components/tab-group/tab-group.js';
import '@awesome.me/webawesome/dist/components/tab-panel/tab-panel.js';
import '@awesome.me/webawesome/dist/components/tag/tag.js';
import '@awesome.me/webawesome/dist/components/textarea/textarea.js';
import '@awesome.me/webawesome/dist/components/tooltip/tooltip.js';

// ---------------------------------------------------------------- the test bench
Template.TplWa.onCreated(function() {
    this.count = new ReactiveVar(0);
    this.variant = new ReactiveVar('brand');
    this.disabled = new ReactiveVar(false);
    this.activeTab = new ReactiveVar('details');
    this.inputLabel = new ReactiveVar('Title');
    this.inputValue = new ReactiveVar('first');
    this.required = new ReactiveVar(true);
    this.showBlock = new ReactiveVar(true);
    this.blockValue = new ReactiveVar('block');
    this.drawerOpen = new ReactiveVar(false);
    this.dialogOpen = new ReactiveVar(false);
    this.log = new ReactiveVar([]);
    this.add = line => this.log.set([...Tracker.nonreactive(() => this.log.get()), line]);
    // For the test: set the reactive state from outside (playwright), and flush Tracker
    window.tplWa = this;
});

Template.TplWa.onRendered(function() {
    // select2 (the platform's, the global jQuery's plugin): one left at its default, one with dropdownParent inside
    // the dialog. The platform's wrapper adds dropdownParent only inside a Bootstrap .modal.
    const $ = window.jQuery;
    if ($ && $.fn.select2) {
        $(this.find('#tpl-wa-s2-body')).select2({ width: '100%' });
        $(this.find('#tpl-wa-s2-inside')).select2({ width: '100%', dropdownParent: $(this.find('#tpl-wa-s2-parent')) });
        // select2's changes are jQuery events: native listeners and Blaze's event map don't see them all
        $(this.findAll('.tpl-wa-s2')).on('change', e => this.add('select2 change ' + e.target.id + '=' + e.target.value));
    } else {
        this.add('no select2');
    }
});

Template.TplWa.helpers({
    count: () => Template.instance().count.get(),
    variant: () => Template.instance().variant.get(),
    disabledAttr: () => (Template.instance().disabled.get() ? { disabled: '' } : {}),
    activeTab: () => Template.instance().activeTab.get(),
    inputLabel: () => Template.instance().inputLabel.get(),
    inputValue: () => Template.instance().inputValue.get(),
    requiredAttr: () => (Template.instance().required.get() ? { required: '' } : {}),
    showBlock: () => Template.instance().showBlock.get(),
    blockValue: () => Template.instance().blockValue.get(),
    drawerOpenAttr: () => (Template.instance().drawerOpen.get() ? { open: '' } : {}),
    dialogOpenAttr: () => (Template.instance().dialogOpen.get() ? { open: '' } : {}),
    log: () => Template.instance().log.get()
});

// Blaze event maps on Web Awesome's events: native names (click, input, change, submit) and its own (wa-show...)
Template.TplWa.events({
    'click #tpl-wa-btn'(event, instance) {
        instance.count.set(instance.count.get() + 1);
        instance.add('click tpl-wa-btn');
    },
    'click #tpl-wa-drawer-btn'(event, instance) {
        // A property, not an attribute: the component's own state
        instance.find('#tpl-wa-drawer').open = true;
    },
    'click #tpl-wa-dialog-btn'(event, instance) {
        instance.find('#tpl-wa-dialog').open = true;
    },
    'click [data-dialog="close"]'(event, instance) {
        instance.find('#tpl-wa-dialog').open = false;
    },
    'click #tpl-wa-block-btn'(event, instance) {
        instance.add('click tpl-wa-block-btn');
    },
    'input wa-input'(event, instance) {
        instance.add('input ' + event.currentTarget.id + '=' + event.currentTarget.value);
    },
    'change wa-input'(event, instance) {
        instance.add('change ' + event.currentTarget.id + '=' + event.currentTarget.value);
    },
    'change wa-select'(event, instance) {
        instance.add('change ' + event.currentTarget.id + '=' + event.currentTarget.value);
    },
    'wa-tab-show wa-tab-group'(event, instance) {
        instance.add('wa-tab-show ' + (event.originalEvent || event).detail.name);
    },
    'wa-show wa-dialog, wa-hide wa-dialog, wa-after-show wa-dialog, wa-after-hide wa-dialog'(event, instance) {
        // Only the dialog's own events (a wa-select inside it fires wa-show/wa-hide too, and they bubble)
        if (event.target === event.currentTarget) instance.add(event.type + ' dialog');
    },
    'wa-show wa-drawer, wa-hide wa-drawer'(event, instance) {
        if (event.target === event.currentTarget) instance.add(event.type + ' drawer');
    },
    'wa-invalid wa-input'(event, instance) {
        instance.add('wa-invalid ' + event.currentTarget.id);
    },
    'submit #tpl-wa-form'(event, instance) {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        instance.add('submit ' + JSON.stringify(Object.fromEntries(data.entries())));
    }
});

// ---------------------------------------------------------------- the panel
Template.TplWaPanel.onCreated(function() {
    this.editing = new ReactiveVar(false);
});
Template.TplWaPanel.onRendered(function() {
    // The others' markers on the field shown read-only (the editor draws its own through formSession)
    presenceMarkers(this, { itemId: null, root: () => this.find('.tpl-wa-fields') });
});
Template.TplWaPanel.helpers({
    editing: () => Template.instance().editing.get(),
    // Passed to the editor: closes it
    done: function() {
        const instance = Template.instance();
        return () => instance.editing.set(false);
    },
    notes: function() {
        const project = Projects.findOne({ _id: this.projectId }, { fields: { notes: 1 } });
        return project && project.notes;
    }
});
Template.TplWaPanel.events({
    'click #tpl-wa-panel-edit'(event, instance) {
        instance.editing.set(true);
    }
});

// A wa-textarea is not an <input>, <textarea> or <select>: formSession takes it as a widget
const waWidget = element => ({
    element: element,
    get: () => element.value,
    set: value => { element.value = value == null ? '' : value; },
    subscribe: function(onChange) {
        element.addEventListener('input', onChange);
        return () => element.removeEventListener('input', onChange);
    }
});

Template.TplWaPanelEditor.onRendered(function() {
    const projectId = this.data.projectId;
    const textarea = this.find('[data-field="notes"]');
    this.form = formSession(this, {
        projectId: () => projectId,
        read: () => Projects.findOne({ _id: projectId }),
        root: () => this.find('form'),
        widgets: { notes: waWidget(textarea) },
        // The template's own method (it saves { from, to } and answers ok / conflict / not-found)
        save: changes => Meteor.callAsync('tplEditNotes', projectId, changes.notes)
    });
    textarea.focus();
});
Template.TplWaPanelEditor.events({
    'submit form'(event) {
        event.preventDefault();
    },
    'click .tpl-wa-save'(event, instance) {
        // A conflict stays open: formSession shows it under the field
        instance.form.save().then(result => {
            if (!result || result.status === 'ok' || result.status === 'unchanged') instance.data.done();
        });
    },
    'click .tpl-wa-cancel'(event, instance) {
        instance.data.done();
    }
});
