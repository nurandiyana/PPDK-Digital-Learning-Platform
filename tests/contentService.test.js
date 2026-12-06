// Evidence for Maintainability: content types, categories and the publish/retire steps all
// come from the config, and the service is tested without Express or a database.

// Node's built-in test runner.
const test = require('node:test');
// Node's built-in assertions (checks that fail the test if wrong).
const assert = require('node:assert/strict');
// The code being tested.
const { createContentService, checkFileUrl } = require('../backend/src/modules/content/contentService');
// The in-memory content store used instead of a database.
const { createMemoryContentRepo } = require('../backend/src/repositories/memoryContentRepo');
// The dashboard settings.
const dashboardConfig = require('../backend/src/config/dashboardConfig');

// Makes a fresh service with an empty store for each test.
const setup = (config) => createContentService(createMemoryContentRepo(), config);
// Valid details for an image, reused by several tests.
const image = { title: 'Red apple', type: 'image', category: 'numeracy', url: '/media/apple.png' };
// Valid details for a template, reused by several tests.
const template = { title: 'Count the apples', type: 'template', category: 'numeracy', data: { question: 'How many?', answer: 3 } };

test('new content starts as a draft, with only the fields its type needs', () => {
  // Fresh service.
  const service = setup();
  // Add an image.
  const img = service.addContent(image);
  // It worked and starts as a draft.
  assert.equal(img.ok, true);
  assert.equal(img.data.status, 'draft');
  // An image has a link and no template data.
  assert.equal(img.data.url, '/media/apple.png');
  assert.equal(img.data.data, null);
  // Add a template.
  const tpl = service.addContent(template);
  // A template has data and no link.
  assert.deepEqual(tpl.data.data, { question: 'How many?', answer: 3 });
  assert.equal(tpl.data.url, null);
});

test('only safe file links with the right extension are accepted', () => {
  // The rule for images from the config.
  const imageRule = dashboardConfig.content.types.image;
  // A path on our own site: fine.
  assert.equal(checkFileUrl('/media/apple.PNG', imageRule), null);
  // A secure link to another site: fine (the ?size=big part is ignored).
  assert.equal(checkFileUrl('https://cdn.example.com/img/apple.jpg?size=big', imageRule), null);
  // A script link: refused.
  assert.ok(checkFileUrl('javascript:alert(1)', imageRule));
  // An insecure http link: refused.
  assert.ok(checkFileUrl('http://example.com/apple.png', imageRule));
  // A link starting with // (another site, without saying https): refused.
  assert.ok(checkFileUrl('//evil.example.com/apple.png', imageRule));
  // A data link: refused.
  assert.ok(checkFileUrl('data:image/png;base64,AAAA', imageRule));
  // An SVG file (can contain scripts): refused.
  assert.ok(checkFileUrl('/media/apple.svg', imageRule));
  // An audio file for an image item: refused.
  assert.ok(checkFileUrl('/media/apple.mp3', imageRule));
});

test('invalid content is rejected with every problem listed', () => {
  // Fresh service.
  const service = setup();
  // Unknown type and category, empty title.
  const res = service.addContent({ title: '', type: 'video', category: 'sports' });
  // Refused with 400.
  assert.equal(res.status, 400);
  // The message names the problems.
  assert.match(res.error, /type must be one of/);
  assert.match(res.error, /title is required/);
  assert.match(res.error, /category must be one of/);
  // An image without a link: refused.
  assert.equal(service.addContent({ ...image, url: undefined }).status, 400);
  // An image with template data: refused.
  assert.equal(service.addContent({ ...image, data: { a: 1 } }).status, 400);
  // A template without data: refused.
  assert.equal(service.addContent({ ...template, data: undefined }).status, 400);
  // A template with a link: refused.
  assert.equal(service.addContent({ ...template, url: '/media/a.png' }).status, 400);
  // A template that is too big: refused.
  const huge = { text: 'x'.repeat(dashboardConfig.content.templateMaxChars) };
  assert.equal(service.addContent({ ...template, data: huge }).status, 400);
  // Trying to set the status directly when adding: refused.
  assert.equal(service.addContent({ ...image, status: 'published' }).status, 400);
});

test('admin can edit content, but not change its type', () => {
  // Fresh service.
  const service = setup();
  // Add an image.
  const { data: item } = service.addContent(image);
  // Change the title and link.
  const res = service.updateContent(item.id, { title: 'Green apple', url: '/media/green-apple.webp' });
  // Both changes were saved.
  assert.equal(res.data.title, 'Green apple');
  assert.equal(res.data.url, '/media/green-apple.webp');
  // The category stayed the same.
  assert.equal(res.data.category, 'numeracy');
  // Changing an image into audio: refused.
  assert.equal(service.updateContent(item.id, { type: 'audio' }).status, 400);
  // A link with the wrong extension: refused.
  assert.equal(service.updateContent(item.id, { url: '/media/apple.mp3' }).status, 400);
  // An unknown id: not found.
  assert.equal(service.updateContent('nobody', { title: 'X' }).status, 404);
});

test('content can be published and retired only in the allowed steps', () => {
  // Fresh service.
  const service = setup();
  // Add an image (draft).
  const { data: item } = service.addContent(image);
  // Draft -> published: allowed.
  assert.equal(service.setStatus(item.id, 'published').data.status, 'published');
  // Published -> published again: refused with 409.
  assert.equal(service.setStatus(item.id, 'published').status, 409);
  // Published -> retired: allowed.
  assert.equal(service.setStatus(item.id, 'retired').data.status, 'retired');
  // Retired -> draft: refused with 409.
  assert.equal(service.setStatus(item.id, 'draft').status, 409);
  // Retired -> published (used again): allowed.
  assert.equal(service.setStatus(item.id, 'published').data.status, 'published');
  // A status that does not exist: refused with 400.
  assert.equal(service.setStatus(item.id, 'deleted').status, 400);
  // An unknown id: not found.
  assert.equal(service.setStatus('nobody', 'published').status, 404);
});

test('list can be filtered, e.g. only published numeracy images for the child interface', () => {
  // Fresh service.
  const service = setup();
  // A published image.
  const { data: a } = service.addContent(image);
  service.setStatus(a.id, 'published');
  // A draft image.
  service.addContent({ ...image, title: 'Banana', url: '/media/banana.png' });
  // A published template.
  const { data: t } = service.addContent(template);
  service.setStatus(t.id, 'published');
  // Only published numeracy images.
  const res = service.listContent({ type: 'image', category: 'numeracy', status: 'published' });
  // Only the apple matches.
  assert.deepEqual(res.data.map((c) => c.title), ['Red apple']);
  // Everything, sorted by title.
  assert.deepEqual(service.listContent().data.map((c) => c.title), ['Banana', 'Count the apples', 'Red apple']);
  // An unknown filter value: refused.
  assert.equal(service.listContent({ status: 'archived' }).status, 400);
});

test('adding a content type or a status step only needs a change in the config', () => {
  // Copy the config, add a "video" type and allow retired content to go back to draft.
  const extended = {
    ...dashboardConfig,
    content: {
      ...dashboardConfig.content,
      types: { ...dashboardConfig.content.types, video: { needsFile: true, extensions: ['mp4'] } },
      statusChanges: { ...dashboardConfig.content.statusChanges, retired: ['published', 'draft'] },
    },
  };
  // The same service code, with the new config.
  const service = setup(extended);
  // The new type is accepted.
  const { data: video } = service.addContent({ title: 'Washing hands', type: 'video', category: 'daily-living', url: '/media/hands.mp4' });
  assert.equal(video.type, 'video');
  // The new status step works.
  service.setStatus(video.id, 'retired');
  assert.equal(service.setStatus(video.id, 'draft').data.status, 'draft');
});
