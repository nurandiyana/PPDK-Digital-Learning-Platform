// Routes for the Content Manager (Admin Interface).
// The router only handles HTTP; all the content rules live in contentService.js.
// Admin-only access for changes is enforced where this router is mounted (Member 1's auth middleware).

// Express is the web framework that matches URLs to functions.
const express = require('express');
// The service that holds the content rules.
const { createContentService } = require('./contentService');

// Sends a service result as an HTTP response.
function send(res, result, successStatus = 200) {
  // Failed: send the error status (400, 404, 409...) and the message.
  if (!result.ok) return res.status(result.status).json({ error: result.error });
  // Worked: send the data with the success status (200, or 201 when something was created).
  return res.status(successStatus).json(result.data);
}

// Creates the content router.
// repo = { list(), get(id), save(item) }
function createContentRouter(repo, config) {
  // Make the service that the routes below will call.
  const service = createContentService(repo, config);
  // A router is a small group of routes that is later mounted at /api/content.
  const router = express.Router();

  // GET /api/content?type=image&category=numeracy&status=published: list content.
  // The child interface and offline caching (Members 2 and 5) can ask for status=published only.
  router.get('/', (req, res) => {
    // Take the three filters out of the URL.
    const { type, category, status } = req.query;
    // List the matching content.
    send(res, service.listContent({ type, category, status }));
  });
  // POST /api/content: add an item (it starts as a draft). 201 = "created".
  router.post('/', (req, res) => send(res, service.addContent(req.body), 201));
  // GET /api/content/:id: one item.
  router.get('/:id', (req, res) => send(res, service.getContent(req.params.id)));
  // PUT /api/content/:id: change title, category, description, file link or template data.
  router.put('/:id', (req, res) => send(res, service.updateContent(req.params.id, req.body)));
  // PUT /api/content/:id/status with { "status": "published" } or { "status": "retired" }.
  router.put('/:id/status', (req, res) => send(res, service.setStatus(req.params.id, req.body?.status)));

  // Give the router back so the app can mount it.
  return router;
}

// Make the function available to other files.
module.exports = { createContentRouter };
