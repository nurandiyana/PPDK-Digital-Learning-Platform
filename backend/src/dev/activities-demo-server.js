'use strict';
// Stand-alone server to try the activities: node backend/src/dev/activities-demo-server.js
// then open http://localhost:3000/src/activities/demo.html
const path = require('node:path');
const express = require('express');
const { createLearningActivityRouter } = require('../modules/learning-activity/learning-activity');
const { InMemoryResultRepo } = require('../repositories/activity-result-repo');

const frontendDir = path.join(__dirname, '..', '..', '..', 'frontend');
const app = express();
app.use(express.static(frontendDir));
app.use('/api/learning', createLearningActivityRouter(new InMemoryResultRepo(), {
  activitiesDir: path.join(frontendDir, 'src', 'activities'),
  publicPath: '/src/activities'
}));
const port = process.env.PORT || 3000;
app.listen(port, () => console.log(`Activities demo on http://localhost:${port}/src/activities/demo.html`));
