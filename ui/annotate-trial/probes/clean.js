const h = require('omp/helpers.js'); const { MongoClient } = h.mongodb();
(async () => { const c = await MongoClient.connect(h.mongoUrl); console.log(await c.db().collection('tplAnnotations').deleteMany({ text: 'Pin on the first SVG node, ids off' })); await c.close(); })();
