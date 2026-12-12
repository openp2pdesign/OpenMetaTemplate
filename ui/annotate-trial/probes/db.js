const h = require('omp/helpers.js'); const { MongoClient } = h.mongodb();
(async () => { const c = await MongoClient.connect(h.mongoUrl); const docs = await c.db().collection('tplAnnotations').find().toArray();
  console.log(JSON.stringify(docs.map(d => ({ _id: d._id, projectId: d.projectId, type: d.type, text: d.text, author: d.author, status: d.status, geom: d.geom, replies: d.replies.length })), null, 1)); await c.close(); })();
