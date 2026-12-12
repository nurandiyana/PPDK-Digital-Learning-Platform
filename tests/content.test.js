// Evidence for Maintainability: the content routes only handle HTTP and work with any
// content store that has list/get/save. Needs Express.

// Node's built-in test runner.
const test = require('node:test');
// Node's built-in assertions.
const assert = require('node:assert/strict');
// Lets the test wait until the server is ready.
const { once } = require('node:events');
// The web framework.
const express = require('express');
// The code being tested.
const { createContentRouter } = require('../backend/src/modules/content/content');
// The in-memory content store used instead of a database.
const { createMemoryContentRepo } = require('../backend/src/repositories/memoryContentRepo');

// Starts a small test server with only the content routes.
// The server is closed after each test even if a check fails, so a failing test cannot hang the run.
async function start(t) {
  // Make the app.
  const app = express();
  // Read JSON request bodies.
  app.use(express.json());
  // Mount the content routes at /api/content with an empty store.
  app.use('/api/content', createContentRouter(createMemoryContentRepo()));
  // Start on any free port.
  const server = app.listen(0);
  // Wait until it is ready.
  await once(server, 'listening');
  // Close the server when the test ends.
  t.after(() => { server.closeAllConnections?.(); server.close(); });
  // The address of the content routes.
  const base = `http://localhost:${server.address().port}/api/content`;
  // Sends a request and gives back the status and the JSON body.
  return async (method, path = '', body) => {
    // Send the request.
    const res = await fetch(base + path, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    // Read the reply.
    return { status: res.status, body: await res.json() };
  };
}

test('admin can add, edit and publish content; the child side can list only published items', async (t) => {
  // Start the server.
  const call = await start(t);
  // Add an audio item: 201 = created, and it starts as a draft.
  const added = await call('POST', '', { title: 'Say hello', type: 'audio', category: 'communication', url: '/media/hello.mp3' });
  assert.equal(added.status, 201);
  assert.equal(added.body.status, 'draft');
  // Edit its description.
  const edited = await call('PUT', `/${added.body.id}`, { description: 'A friendly greeting' });
  assert.equal(edited.body.description, 'A friendly greeting');
  // Nothing is published yet.
  assert.deepEqual((await call('GET', '?status=published')).body, []);
  // Publish it.
  const published = await call('PUT', `/${added.body.id}/status`, { status: 'published' });
  assert.equal(published.body.status, 'published');
  // Now it appears in the published list.
  const list = await call('GET', '?status=published');
  assert.deepEqual(list.body.map((c) => c.title), ['Say hello']);
  // Read it by id.
  assert.equal((await call('GET', `/${added.body.id}`)).body.title, 'Say hello');
});

test('bad input gets 400, a wrong status step 409 and an unknown id 404', async (t) => {
  // Start the server.
  const call = await start(t);
  // A link that is not allowed: 400.
  assert.equal((await call('POST', '', { title: 'X', type: 'image', category: 'social', url: 'javascript:alert(1)' })).status, 400);
  // Add a valid image.
  const { body: item } = await call('POST', '', { title: 'Smile', type: 'image', category: 'social', url: '/media/smile.png' });
  // No status sent: 400.
  assert.equal((await call('PUT', `/${item.id}/status`, {})).status, 400);
  // Draft -> draft is not an allowed step: 409.
  assert.equal((await call('PUT', `/${item.id}/status`, { status: 'draft' })).status, 409);
  // Unknown id: 404.
  assert.equal((await call('GET', '/nobody')).status, 404);
});
