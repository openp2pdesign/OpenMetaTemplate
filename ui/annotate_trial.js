// annotate-trial spike: annotate.js on a Blaze tab, with a bridge that makes
// its comments realtime through a Meteor collection.
//
// annotate.js has no storage hook: in local mode it keeps every comment of a
// project in one localStorage blob ("annotate:<project>") and re-reads it on
// Annotate.refresh(). Its only backend is an HTTP protocol that it polls. So
// the bridge
// - watches the blob being written (Storage.prototype.setItem, patched while
//   the tab is open) and sends what changed through tplAnnotationSave and
//   tplAnnotationRemove;
// - writes the published tplAnnotations into the blob and calls
//   Annotate.refresh(), and refreshes again later when annotate.js skipped it
//   (it ignores a reload while its composer is open or a shape is drawn).
import { Meteor } from 'meteor/meteor';
import { Template } from 'meteor/templating';
import { ReactiveVar } from 'meteor/reactive-var';
import { Tracker } from 'meteor/tracker';
import Annotate from '@reviewjs/annotate';
import { currentProjectId } from '/imports/platform/api.js';
import { TplAnnotations } from '../collections/annotations.js';

const PIN_COLOR = '#4a5bd4';
const PAGE = 'annotate-trial';
const CARDS = [
    { id: 'a', title: 'Activity A', body: 'A card like an activity box.' },
    { id: 'b', title: 'Activity B', body: 'Another card, with a longer text so that it wraps on a narrow screen.' },
    { id: 'c', title: 'Flow C', body: 'A third card.' }
];
const NODES = [
    { id: 'n1', label: 'Subject', x: 80, y: 70 },
    { id: 'n2', label: 'Object', x: 300, y: 50 },
    { id: 'n3', label: 'Tools', x: 520, y: 90 },
    { id: 'n4', label: 'Community', x: 190, y: 200 },
    { id: 'n5', label: 'Rules', x: 430, y: 210 }
];
const LINKS = [['n1', 'n2'], ['n2', 'n3'], ['n1', 'n4'], ['n4', 'n5'], ['n5', 'n3']];

const SVGNS = 'http://www.w3.org/2000/svg';
function svgEl(tag, attrs) {
    const e = document.createElementNS(SVGNS, tag);
    Object.keys(attrs || {}).forEach(k => e.setAttribute(k, attrs[k]));
    return e;
}

// What the server keeps of a comment, to tell a local change from an echo
function signature(c) {
    return JSON.stringify([c.text, c.status || 'open', c.geom || null, (c.replies || []).map(r => r.id)]);
}
// A tplAnnotations document as an annotate.js record (schema 2)
function toRecord(doc, project) {
    const closed = doc.status === 'resolved' || doc.status === 'wont_fix';
    return {
        schema: 2, id: doc._id, page: project + ':' + PAGE, url: location.href, type: doc.type,
        author: doc.author, authorId: null, text: doc.text, color: doc.color || PIN_COLOR,
        anchor: doc.anchor || null, geom: doc.geom || null, visibility: 'shared',
        status: doc.status || 'open', resolved: closed, resolvedBy: doc.resolvedBy || null, resolvedAt: doc.resolvedAt || null,
        assignee: null, assignedAt: null,
        replies: (doc.replies || []).map(r => ({ id: r.id, author: r.author, authorId: null, text: r.text, createdAt: r.createdAt, editedAt: null })),
        createdAt: doc.createdAt, updatedAt: doc.updatedAt, editedAt: doc.editedAt || null
    };
}

Template.TplAnnotateTrial.onCreated(function() {
    this.tick = new ReactiveVar(1);
    this.keySuffix = new ReactiveVar('');
    this.reversed = new ReactiveVar(false);
    this.svgIds = new ReactiveVar(true);
    this.log = new ReactiveVar([]);
    this.nodes = NODES.map(n => Object.assign({}, n));
    this.projectId = currentProjectId();
    this.say = (line) => {
        const l = this.log.get().slice(-29);
        l.push(new Date().toISOString().slice(11, 19) + ' ' + line);
        this.log.set(l);
    };
    this.autorun(() => {
        const pid = currentProjectId();
        if (pid) this.subscribe('tplAnnotations', pid);
    });
});

Template.TplAnnotateTrial.onRendered(function() {
    const tpl = this;
    const pid = tpl.projectId;
    const project = 'tpl-' + pid;
    const KEY = 'annotate:' + project;
    const user = Meteor.user();
    // annotate.js asks for a name before the first comment: give it the user's
    try {
        localStorage.setItem('an-author', user && user.username || 'Someone');
        localStorage.setItem('an-color', PIN_COLOR);
    } catch (e) { /* no localStorage: annotate.js says so itself */ }

    tpl.drawSvg = () => {
        const svg = tpl.find('#tpl-at-svg');
        if (!svg) return;
        // A D3 join with a key that changes, or a redraw from scratch: every node removed and appended again
        while (svg.firstChild) svg.removeChild(svg.firstChild);
        const at = {};
        tpl.nodes.forEach(n => { at[n.id] = n; });
        const links = svgEl('g', { class: 'tpl-at-links' });
        LINKS.forEach(([s, t]) => links.appendChild(svgEl('line', { x1: at[s].x, y1: at[s].y, x2: at[t].x, y2: at[t].y, class: 'tpl-at-link' })));
        svg.appendChild(links);
        const nodes = svgEl('g', { class: 'tpl-at-nodes' });
        tpl.nodes.forEach(n => {
            const g = svgEl('g', { class: 'tpl-at-node', transform: 'translate(' + n.x + ',' + n.y + ')' });
            if (tpl.svgIds.get()) g.setAttribute('id', 'tpl-at-node-' + n.id);
            g.appendChild(svgEl('rect', { x: -48, y: -18, width: 96, height: 36, rx: 6, class: 'tpl-at-node-box' }));
            const label = svgEl('text', { 'text-anchor': 'middle', dy: '0.35em', class: 'tpl-at-node-label' });
            label.textContent = n.label;
            g.appendChild(label);
            nodes.appendChild(g);
        });
        svg.appendChild(nodes);
    };
    tpl.drawSvg();

    // --- the bridge -------------------------------------------------------
    let applying = false;          // true while the bridge itself writes the blob
    const known = new Map();       // id -> signature of the server's version
    const sending = new Set();     // ids with a method call in flight
    let wanted = '';               // what annotate.js should show after the last server change
    let retry = 0;

    const readBlob = () => {
        try { return JSON.parse(localStorage.getItem(KEY) || 'null') || { comments: [] }; } catch (e) { return { comments: [] }; }
    };
    const shownSig = () => JSON.stringify(Annotate.comments().map(c => c.id + ':' + signature(c)).sort());

    // Server -> annotate.js
    const applyServer = () => {
        const docs = TplAnnotations.find({ projectId: pid }).fetch();
        const blob = readBlob();
        const ours = project + ':' + PAGE;
        const local = (blob.comments || []).filter(c => c && c.page === ours && sending.has(c.id) && !docs.some(d => d._id === c.id));
        const others = (blob.comments || []).filter(c => c && c.page !== ours);
        known.clear();
        docs.forEach(d => known.set(d._id, signature(d)));
        blob.comments = others.concat(docs.map(d => toRecord(d, project)), local);
        applying = true;
        try { localStorage.setItem(KEY, JSON.stringify(blob)); } finally { applying = false; }
        wanted = JSON.stringify(blob.comments.filter(c => c.page === ours).map(c => c.id + ':' + signature(c)).sort());
        refresh();
    };
    const refresh = () => {
        Meteor.clearTimeout(retry);
        Annotate.refresh();
        // annotate.js skips the reload while its composer is open or a shape is being drawn
        if (shownSig() !== wanted) {
            tpl.say('refresh skipped by annotate.js (composer open?): trying again in 1 s');
            retry = Meteor.setTimeout(refresh, 1000);
        }
    };

    // annotate.js -> server
    const onLocalWrite = (value) => {
        let blob;
        try { blob = JSON.parse(value); } catch (e) { return; }
        const ours = project + ':' + PAGE;
        const mine = (blob.comments || []).filter(c => c && c.page === ours);
        mine.forEach(c => {
            if (known.get(c.id) === signature(c)) return;
            known.set(c.id, signature(c));
            sending.add(c.id);
            const sent = { id: c.id, page: PAGE, type: c.type, text: c.text, color: PIN_COLOR, geom: c.geom || null,
                anchor: c.anchor || null, status: c.status || 'open', replies: (c.replies || []).map(r => ({ id: r.id, text: r.text })) };
            Meteor.callAsync('tplAnnotationSave', pid, sent)
                .then(r => tpl.say('sent ' + c.type + ' ' + c.id + ': ' + r))
                .catch(e => { tpl.say('refused ' + c.id + ': ' + (e.error || e.message)); applyServer(); })
                .finally(() => sending.delete(c.id));
        });
        Array.from(known.keys()).forEach(id => {
            if (mine.some(c => c.id === id)) return;
            known.delete(id);
            Meteor.callAsync('tplAnnotationRemove', pid, id)
                .then(r => tpl.say('remove ' + id + ': ' + r))
                .catch(e => { tpl.say('remove refused ' + id + ': ' + (e.error || e.message)); applyServer(); });
        });
    };
    const originalSetItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function(k, v) {
        originalSetItem.call(this, k, v);
        if (this === window.localStorage && k === KEY && !applying) onLocalWrite(v);
    };
    tpl.restoreSetItem = () => { Storage.prototype.setItem = originalSetItem; };

    // Start from the server's comments, then start annotate.js
    applying = true;
    try { localStorage.setItem(KEY, JSON.stringify({ comments: [] })); } finally { applying = false; }
    Annotate.init({ project: project, page: PAGE, startOpen: true, theme: 'light', accent: PIN_COLOR, position: 'bottom-right' });
    tpl.say('annotate.js ' + Annotate.version + ' started for ' + project + ':' + PAGE);
    tpl.autorun(() => {
        if (!tpl.subscriptionsReady()) return;
        TplAnnotations.find({ projectId: pid }).fetch();   // the dependency
        Tracker.afterFlush(() => { applyServer(); tpl.say('server -> annotate.js: ' + TplAnnotations.find({ projectId: pid }).count() + ' comments'); });
    });
    // For the probes (tests/app/annotate-trial.js)
    window.tplAnnotateTrial = { tpl: tpl, Annotate: Annotate, key: KEY, shownSig: shownSig, applyServer: applyServer };
});

Template.TplAnnotateTrial.onDestroyed(function() {
    try { Annotate.destroy(); } catch (e) { /* not started */ }
    if (this.restoreSetItem) this.restoreSetItem();
    delete window.tplAnnotateTrial;
});

Template.TplAnnotateTrial.helpers({
    cards: function() {
        const tpl = Template.instance();
        const tick = tpl.tick.get(), suffix = tpl.keySuffix.get();
        const list = CARDS.map(c => Object.assign({ _id: c.id + suffix, tick: tick }, c));
        return tpl.reversed.get() ? list.reverse() : list;
    },
    svgIds: function() { return Template.instance().svgIds.get(); },
    log: function() { return Template.instance().log.get(); }
});

Template.TplAnnotateTrial.events({
    'click .tpl-at-update': function(e, tpl) { tpl.tick.set(tpl.tick.get() + 1); tpl.say('Blaze: card text updated in place'); },
    'click .tpl-at-replace': function(e, tpl) { tpl.keySuffix.set('-' + Date.now()); tpl.tick.set(tpl.tick.get() + 1); tpl.say('Blaze: card nodes replaced (same ids)'); },
    'click .tpl-at-reorder': function(e, tpl) { tpl.reversed.set(!tpl.reversed.get()); tpl.say('Blaze: cards reversed'); },
    'click .tpl-at-redraw': function(e, tpl) { tpl.drawSvg(); tpl.say('SVG redrawn (all nodes removed and appended)'); },
    'click .tpl-at-move': function(e, tpl) { tpl.nodes.forEach(n => { n.x = Math.max(60, Math.min(580, n.x + 40)); n.y = 260 - n.y; }); tpl.drawSvg(); tpl.say('SVG nodes moved and redrawn'); },
    'click .tpl-at-shuffle': function(e, tpl) { tpl.nodes.reverse(); tpl.drawSvg(); tpl.say('SVG redrawn in reverse order'); },
    'click .tpl-at-ids': function(e, tpl) { tpl.svgIds.set(!tpl.svgIds.get()); tpl.drawSvg(); tpl.say('SVG node ids ' + (tpl.svgIds.get() ? 'on' : 'off')); }
});
