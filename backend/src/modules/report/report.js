// Routes for the Report Generator (Teacher Dashboard).
// The router only handles HTTP (filters from the URL, JSON or CSV download);
// the report rules live in reportService.js and the CSV layout in reportCsv.js.
const express = require('express');
const { createReportService } = require('./reportService');
const { classReportCsv, studentReportCsv } = require('./reportCsv');

const FORMATS = ['json', 'csv'];

// Sends the report as JSON, or as a CSV file download when ?format=csv.
function sendReport(req, res, result, toCsv, fileName) {
  const format = req.query.format ?? 'json';
  if (!FORMATS.includes(format)) return res.status(400).json({ error: `format must be one of: ${FORMATS.join(', ')}` });
  if (!result.ok) return res.status(result.status).json({ error: result.error });
  if (format === 'csv') {
    const date = result.data.generatedAt.slice(0, 10);
    return res.type('text/csv').attachment(`${fileName}-${date}.csv`).send(toCsv(result.data));
  }
  return res.json(result.data);
}

// studentRepo = { list(), get(id) }
// resultRepo  = { list(), listByStudent(studentId) }
function createReportRouter(studentRepo, resultRepo, config) {
  const service = createReportService(studentRepo, resultRepo, config);
  const router = express.Router();

  // GET /api/reports?classGroup=Morning&from=2026-12-01&to=2026-12-31&format=csv   (teacher)
  router.get('/', (req, res) => sendReport(req, res, service.classReport(req.query), classReportCsv, 'class-report'));

  // GET /api/reports/students/:studentId?from=...&to=...&format=csv   (teacher)
  router.get('/students/:studentId', (req, res) =>
    sendReport(req, res, service.studentReport(req.params.studentId, req.query), studentReportCsv, 'student-report'));

  return router;
}

module.exports = { createReportRouter };
