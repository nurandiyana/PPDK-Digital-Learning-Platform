// Routes for the Report Generator (Teacher Dashboard).
// The router only handles HTTP (filters from the URL, JSON or CSV download);
// the report rules live in reportService.js and the CSV layout in reportCsv.js.

// Express is the web framework that matches URLs to functions.
const express = require('express');
// The service that builds the reports.
const { createReportService } = require('./reportService');
// The functions that turn reports into CSV files.
const { classReportCsv, studentReportCsv } = require('./reportCsv');

// The formats a teacher can ask for.
const FORMATS = ['json', 'csv'];

// Sends the report as JSON, or as a CSV file download when ?format=csv.
function sendReport(req, res, result, toCsv, fileName) {
  // The format in the URL, or json if none was given.
  const format = req.query.format ?? 'json';
  // Unknown format: reject.
  if (!FORMATS.includes(format)) return res.status(400).json({ error: `format must be one of: ${FORMATS.join(', ')}` });
  // The service failed (bad filters, unknown student): send the error.
  if (!result.ok) return res.status(result.status).json({ error: result.error });
  // CSV wanted: send a file download.
  if (format === 'csv') {
    // The date part of when the report was made, e.g. "2026-12-06".
    const date = result.data.generatedAt.slice(0, 10);
    // Mark it as CSV, tell the browser to download it with a file name, and send the CSV text.
    return res.type('text/csv').attachment(`${fileName}-${date}.csv`).send(toCsv(result.data));
  }
  // Otherwise send the report as JSON.
  return res.json(result.data);
}

// Creates the reports router.
// studentRepo = { list(), get(id) }
// resultRepo  = { list(), listByStudent(studentId) }
function createReportRouter(studentRepo, resultRepo, config) {
  // Make the service that the routes below will call.
  const service = createReportService(studentRepo, resultRepo, config);
  // A router is a small group of routes that is later mounted at /api/reports.
  const router = express.Router();

  // GET /api/reports?classGroup=Morning&from=2026-12-01&to=2026-12-31&format=csv   (teacher): class report.
  router.get('/', (req, res) => sendReport(req, res, service.classReport(req.query), classReportCsv, 'class-report'));

  // GET /api/reports/students/:studentId?from=...&to=...&format=csv   (teacher): one student's report.
  router.get('/students/:studentId', (req, res) =>
    // Build the student's report and send it in the chosen format.
    sendReport(req, res, service.studentReport(req.params.studentId, req.query), studentReportCsv, 'student-report'));

  // Give the router back so the app can mount it.
  return router;
}

// Make the function available to other files.
module.exports = { createReportRouter };
