import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { Op } from 'sequelize';
import dB from '../models/index.js';
import { buildCaseWhereClause } from '../helpers/buildCaseWhereClause.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Generated files go here. Gitignored. TODO: add a cleanup job to purge files
// older than 48 hours (not implemented in Phase 1).
const EXPORTS_DIR = process.env.EXPORT_FILES_DIR
  ? path.resolve(process.env.EXPORT_FILES_DIR)
  : path.resolve(__dirname, '..', 'exports');

const CHUNK_SIZE = 5000;
const POLL_INTERVAL_MS = 4000;

const EXCLUDED_COLUMNS = new Set([
  'deStatus', 'qrStatus', 'mrStatus', 'bookInWorkStatus', 'reportingStatus', 'frd'
]);

// ── date helpers ─────────────────────────────────────────────────────────────
const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

function formatDateDDMonYYYY(d) {
  if (!d) return '';
  const date = new Date(d);
  if (isNaN(date.getTime())) return '';
  const day = String(date.getDate()).padStart(2, '0');
  return `${day}-${MONTHS[date.getMonth()]}-${date.getFullYear()}`;
}

function getDaysOpen(row) {
  const ref = row.frd || row.ird_frd;
  if (!ref) return '';
  const today = new Date();
  const refDate = new Date(ref);
  const todayMidnight = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const refMidnight = new Date(refDate.getFullYear(), refDate.getMonth(), refDate.getDate());
  return Math.floor((todayMidnight - refMidnight) / (1000 * 60 * 60 * 24));
}

// ── CSV helpers ───────────────────────────────────────────────────────────────
function escapeCSV(val) {
  const s = String(val ?? '');
  if (s.includes(',') || s.includes('"') || s.includes('\n') || s.includes('\r')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

function rowToCSVLine(values) {
  return values.map(escapeCSV).join(',');
}

// ── column metadata (resolved once after models are ready) ───────────────────
let _columns = null;
let _dateFields = null;

function resolveColumns() {
  if (_columns) return { columns: _columns, dateFields: _dateFields };

  const Cases = dB.cases;
  const attrs = Cases.rawAttributes;
  _columns = Object.keys(attrs).filter(col => !EXCLUDED_COLUMNS.has(col));
  _dateFields = new Set(
    Object.entries(attrs)
      .filter(([, def]) => {
        const typeName = def.type?.constructor?.name || '';
        return typeName === 'DATE' || typeName === 'DATEONLY';
      })
      .map(([key]) => key)
  );
  return { columns: _columns, dateFields: _dateFields };
}

// ── row transformer ───────────────────────────────────────────────────────────
function transformRow(row, columns, dateFields) {
  return columns.map(col => {
    if (col === 'id') return `OM_${row[col] ?? ''}`;
    if (col === 'casesOpen') return getDaysOpen(row);
    if (dateFields.has(col)) return formatDateDDMonYYYY(row[col]);
    const val = row[col];
    if (val === null || val === undefined) return '';
    if (typeof val === 'object') return JSON.stringify(val);
    return val;
  });
}

// ── per-job processing ────────────────────────────────────────────────────────
async function processJob(job) {
  const ExportJob = dB.exportJobs;
  const Cases = dB.cases;
  const { columns, dateFields } = resolveColumns();

  const filePath = path.join(EXPORTS_DIR, `export_${job.id}_${Date.now()}.csv`);
  const writeStream = fs.createWriteStream(filePath);

  let totalRows = 0;
  let lastId = 0;
  const startedAt = Date.now();

  try {
    // Write CSV header
    writeStream.write(rowToCSVLine(columns) + '\n');

    const baseWhere = buildCaseWhereClause(job.filters || {});

    while (true) {
      const rows = await Cases.findAll({
        where: { ...baseWhere, id: { [Op.gt]: lastId } },
        order: [['id', 'ASC']],
        limit: CHUNK_SIZE,
        raw: true
      });

      if (!rows.length) break;

      for (const row of rows) {
        const csvLine = rowToCSVLine(transformRow(row, columns, dateFields));
        writeStream.write(csvLine + '\n');
      }

      totalRows += rows.length;
      lastId = rows[rows.length - 1].id;
      console.log(`[ExportWorker] job=${job.id} chunk written, rows so far: ${totalRows}`);

      if (rows.length < CHUNK_SIZE) break;
    }

    // Flush and close the stream
    await new Promise((resolve, reject) => {
      writeStream.end();
      writeStream.on('finish', resolve);
      writeStream.on('error', reject);
    });

    const durationMs = Date.now() - startedAt;
    await ExportJob.update(
      { status: 'completed', rowCount: totalRows, filePath, completedAt: new Date(), durationMs },
      { where: { id: job.id } }
    );
    console.log(`[ExportWorker] job=${job.id} completed — ${totalRows} rows in ${(durationMs / 1000).toFixed(1)}s → ${filePath}`);
  } catch (err) {
    const durationMs = Date.now() - startedAt;
    console.error(`[ExportWorker] job=${job.id} failed after ${(durationMs / 1000).toFixed(1)}s:`, err);

    // Best-effort cleanup of partial file
    try {
      writeStream.destroy();
      if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    } catch (_) { /* ignore */ }

    await ExportJob.update(
      { status: 'failed', errorMessage: err.message },
      { where: { id: job.id } }
    ).catch(e => console.error('[ExportWorker] Failed to mark job as failed:', e));
  }
}

// ── poller ────────────────────────────────────────────────────────────────────
let isProcessing = false;

async function pollForJobs() {
  if (isProcessing) return;

  const ExportJob = dB.exportJobs;

  let job = null;
  try {
    job = await ExportJob.findOne({
      where: { status: 'pending' },
      order: [['createdAt', 'ASC']]
    });
    if (!job) return;

    // Claim the job atomically — guard against concurrent picks if Node ever
    // runs multiple ticks before isProcessing is set (shouldn't happen in
    // single-process Node but defensive)
    const [updated] = await ExportJob.update(
      { status: 'processing' },
      { where: { id: job.id, status: 'pending' } }
    );
    if (!updated) return; // Another tick already claimed it

    isProcessing = true;
    console.log(`[ExportWorker] picked up job=${job.id} (tab=${job.tab}, requestedBy=${job.requestedBy})`);
  } catch (err) {
    console.error('[ExportWorker] Poll error (claim phase):', err);
    return;
  }

  try {
    await processJob(job);
  } finally {
    isProcessing = false;
  }
}

export function startExportWorker() {
  if (!fs.existsSync(EXPORTS_DIR)) {
    fs.mkdirSync(EXPORTS_DIR, { recursive: true });
  }
  console.log(`[ExportWorker] started — polling every ${POLL_INTERVAL_MS}ms, output dir: ${EXPORTS_DIR}`);
  setInterval(pollForJobs, POLL_INTERVAL_MS);
}
