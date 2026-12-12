// annotate-trial spike: one document per annotate.js comment (pin, thread,
// status), belonging to a project. Client writes are denied (no allow rules);
// the methods in annotations_server.js write it.
import { Mongo } from 'meteor/mongo';

export const TplAnnotations = new Mongo.Collection('tplAnnotations');
