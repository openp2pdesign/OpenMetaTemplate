// The template product's fields of the project document: a list of notes.
// addItem gives each note its id. Title and text are optional: an empty text
// is not stored, and a required one would refuse the whole save.
import SimpleSchema from 'meteor/aldeed:simple-schema';

const NoteSchema = new SimpleSchema({
    id: { type: String },
    title: { type: String, max: 200, optional: true },
    text: { type: String, max: 10000, optional: true }
});

export const projectFields = {
    tplNotes: { type: Array, optional: true },
    'tplNotes.$': { type: NoteSchema }
};
