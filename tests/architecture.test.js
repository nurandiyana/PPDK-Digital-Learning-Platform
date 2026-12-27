// Evidence for Maintainability: automatic checks that the dashboard code follows the layering
// rules of the Assignment 1 Development View (section 6.3): requests go routes -> services ->
// repositories, a lower layer never depends on a higher one, and only repositories hold data.
// The test reads the source files and fails if anyone breaks a rule later.

// Node's built-in test runner.
const test = require('node:test');
// Node's built-in assertions.
const assert = require('node:assert/strict');
// Node's built-in libraries for reading files and building paths.
const fs = require('node:fs');
const path = require('node:path');

// The project folder (one level up from tests/).
const ROOT = path.join(__dirname, '..');
// The dashboard modules owned by Member 4.
const MODULES = ['students', 'progress', 'report', 'users', 'content', 'settings'];

// Reads a file as text.
const read = (file) => fs.readFileSync(path.join(ROOT, file), 'utf8');
// Lists the .js files in a folder (relative to the project).
const jsFiles = (dir) => fs.readdirSync(path.join(ROOT, dir)).filter((f) => f.endsWith('.js')).map((f) => `${dir}/${f}`);
// Finds everything a file loads with require('...') or import ... from '...'.
function dependencies(file) {
  // The file's text.
  const text = read(file);
  // Every require('x') and every "from 'x'".
  const found = [...text.matchAll(/require\(\s*['"]([^'"]+)['"]\s*\)|from\s+['"]([^'"]+)['"]/g)];
  // Keep just the names that were loaded.
  return found.map((m) => m[1] || m[2]);
}

// The files of each layer.
const routers = MODULES.map((m) => `backend/src/modules/${m}/${m}.js`).filter((f) => fs.existsSync(path.join(ROOT, f)));
const services = MODULES.flatMap((m) => jsFiles(`backend/src/modules/${m}`)).filter((f) => f.endsWith('Service.js'));
const repositories = jsFiles('backend/src/repositories');

test('every dashboard module has a router and the business modules have a service', () => {
  // Six routers (one per module).
  assert.equal(routers.length, MODULES.length);
  // Five services (settings only sends the config, so it has no rules of its own).
  assert.equal(services.length, MODULES.length - 1);
});

test('services contain no web code and no database code', () => {
  // Check each service.
  for (const file of services) {
    // What it loads.
    const deps = dependencies(file);
    // No Express: services do not know about HTTP, so they can be reused if the routes change.
    assert.ok(!deps.includes('express'), `${file} must not load express`);
    // No repository files: the store is passed in, so the database can be swapped.
    assert.ok(!deps.some((d) => d.includes('repositories')), `${file} must not load a repository`);
    // No routers: a lower layer never depends on a higher one.
    assert.ok(!deps.some((d) => /modules\/\w+\/\w+\.js$/.test(d) && !d.endsWith('Service.js')), `${file} must not load a router`);
  }
});

test('services only reuse other modules through their services, never their routes', () => {
  // Check each service.
  for (const file of services) {
    // The other modules it loads (paths that go up to another module folder).
    const crossModule = dependencies(file).filter((d) => d.startsWith('../') && !d.startsWith('../../'));
    // Each one must be a service (e.g. reports reuse the progress calculation).
    for (const dep of crossModule) assert.match(dep, /Service$/, `${file} loads ${dep}; only services may be shared`);
  }
});

test('routers do not touch the database: repositories are passed in', () => {
  // Check each router.
  for (const file of routers) {
    // It must not load a repository file.
    assert.ok(!dependencies(file).some((d) => d.includes('repositories')), `${file} must not load a repository`);
  }
});

test('repositories are the bottom layer: they load no modules, config or web code', () => {
  // Check each repository.
  for (const file of repositories) {
    // A repository loads nothing at all from the project or Express.
    assert.deepEqual(dependencies(file), [], `${file} must not load other files`);
  }
});

test('the config file depends on nothing, so every rule has one source', () => {
  // The config loads nothing.
  assert.deepEqual(dependencies('backend/src/config/dashboardConfig.js'), []);
});

test('the dashboard pages talk to the server only through apiClient', () => {
  // The page scripts, the shared account and profile scripts, and the child bridge, each with its path to apiClient.
  const pages = {
    'frontend/src/interfaces/teacher/teacher.js': '../../services/apiClient.js',
    'frontend/src/interfaces/admin/admin.js': '../../services/apiClient.js',
    'frontend/src/shared/account.js': '../services/apiClient.js',
    'frontend/src/shared/profile.js': '../services/apiClient.js',
    'frontend/src/services/childProfile.js': './apiClient.js',                   // the bridge to the child page
  };
  // Check each one.
  for (const [file, apiClientPath] of Object.entries(pages)) {
    // The page's text.
    const text = read(file);
    // No direct fetch() calls (so the login token is added in one place: apiClient.js).
    assert.ok(!/\bfetch\(/.test(text), `${file} must use apiClient instead of fetch`);
    // It does use apiClient.
    assert.ok(dependencies(file).includes(apiClientPath), `${file} must load apiClient`);
    // No innerHTML: server text is always added as plain text (see shared/ui.js).
    assert.ok(!/innerHTML/.test(text), `${file} must not use innerHTML`);
  }
});
