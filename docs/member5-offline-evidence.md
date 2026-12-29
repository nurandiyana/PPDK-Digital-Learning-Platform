# Member 5: Offline Functionality & Performance evidence

CKS221/CSE341 Assignment 2, Group 14. Quality attributes: **Reliability (offline resilience)** and **Performance**.

## 1. Reliability: offline resilience

**Decision:** every finished activity is saved on the device first, then sent to the server.

| Part | File | Job |
|---|---|---|
| Local store | `frontend/src/offline/localStore.js` | Keeps results in IndexedDB |
| Sync queue | `frontend/src/offline/syncQueue.js` | Marks each result as waiting, synced or rejected |
| Sync manager | `frontend/src/offline/syncManager.js` | Sends waiting results at start, on reconnect and every 30 seconds |
| Service worker | `frontend/sw.js` | Caches the child interface and activities |

How it behaves:

- No connection: the result stays on the device with `synced: false`.
- Connection back and user logged in: it is sent and becomes `synced: true`.
- Sent twice: the server stores it once (same `clientResultId`), tested in `tests/learning-activity.test.js`.
- Refused as invalid (400): marked `rejected: true`, kept on the device and not sent again.

**Evidence** (in this `docs/` folder):

| Screenshot | Shows |
|---|---|
| `evidence-offline-1` to `3` | Results saved on the device with `synced: false`, online and offline |
| `evidence-offline-4` | 4 tests of the batch sync route (`/api/sync`) pass |
| `evidence-offline-5`, `6` | Test page: 3 results pending while offline, 0 pending after reconnect |
| `evidence-offline-7`, `8` | Service worker registered and page loading offline |
| `evidence-offline-11`, `12` | Child screen: saved while offline, then synced |

## 2. Performance: feedback under 100 ms

**Measure:** time from the touch to the next screen frame after feedback is shown (`frontend/src/offline/performance.js`). It does not measure when the sound is heard.

| Test | Taps | Average | 95th percentile | Slowest | Under 100 ms |
|---|---|---|---|---|---|
| Test page (`evidence-offline-9`) | 30 | 1.9 ms | 3.8 ms | 7.3 ms | 30/30 |
| Test page, throttled network (`evidence-offline-10`) | 30 | 3.2 ms | 17.9 ms | 34.0 ms | 30/30 |
| Child screen (`evidence-offline-13`) | 34 | 5.7 ms | 11.1 ms | 14.6 ms | 34/34 |

## 3. Limitations

- The server keeps data and login sessions in memory. After a restart the user must log in again before waiting results are sent.
- Clearing browser data before a sync removes the waiting results.
