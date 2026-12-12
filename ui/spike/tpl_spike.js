// UI SPIKE ONLY (branch ui-spike-daisyui): reactive state for the daisyUI test template (counter, tabs, input,
// a block that is destroyed and re-created). No server, no collections, no writes.
import { Template } from 'meteor/templating';
import { ReactiveVar } from 'meteor/reactive-var';
import { Tracker } from 'meteor/tracker';

const TABS = [
    { id: 'one', label: 'Activities' },
    { id: 'two', label: 'Flows' },
    { id: 'three', label: 'Contradictions' }
];

// The same state for TplSpikePlain (step 2b), when it is imported
const templates = ['TplSpike', 'TplSpikePlain'].filter((name) => Template[name]).map((name) => Template[name]);
templates.forEach((t) => t.onCreated(function() {
    this.count = new ReactiveVar(0);
    this.tab = new ReactiveVar('one');
    this.text = new ReactiveVar('');
    this.showBlock = new ReactiveVar(true);
    this.generation = new ReactiveVar(1);
}));

templates.forEach((t) => t.helpers({
    count: () => Template.instance().count.get(),
    tabs: () => TABS,
    items: () => TABS,
    isTab: (id) => Template.instance().tab.get() === id,
    tabLabel: () => TABS.find((t) => t.id === Template.instance().tab.get()).label,
    text: () => Template.instance().text.get(),
    textOrDash: () => Template.instance().text.get() || '-',
    showBlock: () => Template.instance().showBlock.get(),
    generation: () => Template.instance().generation.get()
}));

templates.forEach((t) => t.events({
    'click #tpl-spike-count'(event, instance) {
        instance.count.set(instance.count.get() + 1);
    },
    'click [data-tab]'(event, instance) {
        event.preventDefault();
        instance.tab.set(event.currentTarget.dataset.tab);
    },
    'input #tpl-spike-input'(event, instance) {
        instance.text.set(event.currentTarget.value);
    },
    // Destroys the block and re-creates it on the next flush (a full re-render of that part of the DOM)
    'click #tpl-spike-rerender'(event, instance) {
        instance.showBlock.set(false);
        Tracker.afterFlush(() => {
            instance.generation.set(instance.generation.get() + 1);
            instance.showBlock.set(true);
        });
    }
}));
