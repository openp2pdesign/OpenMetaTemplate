// annotate-trial spike: methods and publication behind the annotate.js bridge
// (ui/annotate_trial.js). Comments are annotate.js records (schema 2); the
// server keeps the fields it trusts, stamps the author from the user, and
// merges replies by id so that two users replying at once lose nothing.
// A user who can read the project may comment (like the platform's
// discussions); only a comment's author changes its text and pin, anyone who
// can read changes its status.
import { Meteor } from 'meteor/meteor';
import { check, Match } from 'meteor/check';
import { requireProjectReader, publishProjectDocuments } from '/imports/platform/api.js';
import { TplAnnotations } from './collections/annotations.js';

const Id = Match.Where(s => typeof s === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(s));
const Text = Match.Where(s => typeof s === 'string' && s.length <= 5000);
const Geom = Match.OneOf(null, Match.ObjectIncluding({ kind: String }));
const Reply = Match.ObjectIncluding({ id: Id, text: Text });
const Status = Match.OneOf('open', 'in_progress', 'resolved', 'wont_fix');
const Comment = Match.ObjectIncluding({
    id: Id, page: String, type: String, text: Text,
    color: Match.Optional(String), geom: Match.Optional(Geom),
    anchor: Match.Optional(Match.OneOf(null, Object)),
    status: Match.Optional(Status), replies: Match.Optional([Reply]),
    createdAt: Match.Optional(String)
});

async function username(userId) {
    const u = await Meteor.users.findOneAsync(userId, { fields: { username: 1 } });
    return u && u.username || 'Someone';
}
function cleanGeom(g) {
    if (!g) return null;
    const out = { kind: String(g.kind) };
    ['selector'].forEach(k => { if (typeof g[k] === 'string') out[k] = g[k].slice(0, 2000); });
    ['x', 'y', 'w', 'h', 'vw', 'vh'].forEach(k => { if (typeof g[k] === 'number' && Number.isFinite(g[k])) out[k] = g[k]; });
    if (Array.isArray(g.points)) out.points = g.points.slice(0, 10000).filter(p => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite));
    return out;
}

Meteor.methods({
    // Creates or updates one comment; replies are merged by id (never removed here)
    'tplAnnotationSave': async function(projectId, c) {
        check(projectId, String);
        check(c, Comment);
        await requireProjectReader(this.userId, projectId);
        const now = new Date().toISOString();
        const me = await username(this.userId);
        const existing = await TplAnnotations.findOneAsync({ _id: c.id, projectId: projectId });
        if (!existing && await TplAnnotations.findOneAsync({ _id: c.id })) throw new Meteor.Error('not-found');
        const status = c.status || 'open', closed = status === 'resolved' || status === 'wont_fix';
        const replies = (existing && existing.replies || []).slice();
        (c.replies || []).forEach(r => {
            if (!replies.some(x => x.id === r.id)) replies.push({ id: r.id, text: r.text, author: me, authorId: this.userId, createdAt: now, editedAt: null });
        });
        if (!existing) {
            await TplAnnotations.insertAsync({
                _id: c.id, projectId: projectId, page: c.page, type: c.type, text: c.text,
                color: c.color || '#4a5bd4', geom: cleanGeom(c.geom), anchor: c.anchor || null,
                status: status, resolvedBy: closed ? this.userId : null, resolvedAt: closed ? now : null,
                author: me, authorId: this.userId, replies: replies, createdAt: now, updatedAt: now
            });
            return 'created';
        }
        const set = { replies: replies, updatedAt: now };
        if (status !== existing.status) {
            Object.assign(set, { status: status, resolvedBy: closed ? this.userId : null, resolvedAt: closed ? now : null });
        }
        // Text and pin: the author only
        if (existing.authorId === this.userId) {
            if (c.text !== existing.text) Object.assign(set, { text: c.text, editedAt: now });
            if (c.geom !== undefined) set.geom = cleanGeom(c.geom);
        }
        await TplAnnotations.updateAsync({ _id: c.id, projectId: projectId }, { $set: set });
        return 'updated';
    },
    // Removes a comment: its author only
    'tplAnnotationRemove': async function(projectId, id) {
        check(projectId, String);
        check(id, Id);
        await requireProjectReader(this.userId, projectId);
        const existing = await TplAnnotations.findOneAsync({ _id: id, projectId: projectId });
        if (!existing) return 'missing';
        if (existing.authorId !== this.userId) throw new Meteor.Error('not-authorized');
        await TplAnnotations.removeAsync({ _id: id, projectId: projectId });
        return 'removed';
    }
});

Meteor.publish('tplAnnotations', function(projectId) {
    check(projectId, String);
    return publishProjectDocuments(this, pid => pid === projectId ? [TplAnnotations.find({ projectId: pid })] : []);
});
