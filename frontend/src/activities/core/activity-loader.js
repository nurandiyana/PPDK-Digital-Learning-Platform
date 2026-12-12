/*
 * ActivityLoader: asks the server which activity files exist and loads them.
 * Adding a new activity file to frontend/src/activities/<category>/ is all that is needed;
 * no existing file lists the activities. The manifest is cached so the list still
 * works offline (Member 5's service worker should also cache the activity scripts).
 */
(function (root) {
  'use strict';
  var CACHE_KEY = 'ppdk.activityManifest';

  function readCache() {
    try { return JSON.parse(root.localStorage.getItem(CACHE_KEY)) || null; } catch (e) { return null; }
  }
  function writeCache(manifest) {
    try { root.localStorage.setItem(CACHE_KEY, JSON.stringify(manifest)); } catch (e) { /* storage optional */ }
  }

  function fetchManifest(url) {
    return fetch(url).then(function (res) {
      if (!res.ok) throw new Error('Manifest request failed (' + res.status + ')');
      return res.json();
    }).then(function (manifest) { writeCache(manifest); return manifest; })
      .catch(function (err) {
        var cached = readCache();
        if (cached) return cached;
        throw err;
      });
  }

  function loadScript(src) {
    return new Promise(function (resolve, reject) {
      if (document.querySelector('script[data-ppdk-activity="' + src + '"]')) return resolve();
      var script = document.createElement('script');
      script.src = src;
      script.async = false;
      script.setAttribute('data-ppdk-activity', src);
      script.onload = resolve;
      script.onerror = function () { reject(new Error('Could not load ' + src)); };
      document.head.appendChild(script);
    });
  }

  function loadAll(options) {
    var url = (options && options.manifestUrl) || '/api/learning/activities/manifest';
    return fetchManifest(url).then(function (manifest) {
      return manifest.scripts.reduce(function (chain, src) {
        return chain.then(function () { return loadScript(src); });
      }, Promise.resolve());
    }).then(function () { return root.PPDKActivities.list(); });
  }

  root.PPDKLoader = { loadAll: loadAll };
})(typeof window !== 'undefined' ? window : globalThis);
