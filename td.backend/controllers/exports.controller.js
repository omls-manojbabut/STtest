import fs from 'fs';
import dB from "../models/index.js";

const ExportJob = dB.exportJobs;
const VALID_TABS = ['allCases'];

export async function createExportJob(req, res) {
  try {
    const { tab, filters, requestedBy } = req.body;

    if (!VALID_TABS.includes(tab)) {
      return res.status(400).json({
        error: `Invalid tab: '${tab}'. Supported values for Phase 1: ${VALID_TABS.join(', ')}`
      });
    }

    const job = await ExportJob.create({
      tab,
      filters: filters || {},
      requestedBy: requestedBy || null,
      status: 'pending'
    });

    return res.status(202).json({ jobId: job.id });
  } catch (error) {
    console.error("[Exports] Error creating export job:", error);
    res.status(500).send(error.message);
  }
}

export async function getExportJobStatus(req, res) {
  try {
    const job = await ExportJob.findByPk(req.params.id);
    if (!job) return res.status(404).json({ error: 'Export job not found' });

    // Ownership check: if requestedBy is provided, it must match the job
    const { requestedBy } = req.query;
    if (requestedBy && job.requestedBy && job.requestedBy !== requestedBy) {
      return res.status(404).json({ error: 'Export job not found' });
    }

    return res.json({
      id: job.id,
      status: job.status,
      rowCount: job.rowCount,
      errorMessage: job.errorMessage,
      durationMs: job.durationMs
    });
  } catch (error) {
    console.error("[Exports] Error fetching export job status:", error);
    res.status(500).send(error.message);
  }
}

export async function downloadExportFile(req, res) {
  try {
    const job = await ExportJob.findByPk(req.params.id);
    if (!job) return res.status(404).json({ error: 'Export job not found' });

    const { requestedBy } = req.query;
    if (requestedBy && job.requestedBy && job.requestedBy !== requestedBy) {
      return res.status(404).json({ error: 'Export job not found' });
    }

    if (job.status !== 'completed') {
      return res.status(409).json({
        error: `Export is not ready yet. Current status: ${job.status}`,
        status: job.status
      });
    }

    if (!job.filePath || !fs.existsSync(job.filePath)) {
      return res.status(404).json({
        error: 'Export file not found on disk. It may have been cleaned up. Please start a new export.'
      });
    }

    // Atomic: increment downloadCount always; set downloadedAt only on first download
    await dB.sequelize.query(
      'UPDATE exportJobs SET downloadCount = downloadCount + 1, downloadedAt = COALESCE(downloadedAt, NOW()), updatedAt = NOW() WHERE id = :id',
      { replacements: { id: job.id } }
    );

    const dateStr = new Date().toISOString().slice(0, 10);
    const filename = `AllCases_${dateStr}.csv`;

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);

    const fileStream = fs.createReadStream(job.filePath);
    fileStream.on('error', (err) => {
      console.error("[Exports] Stream error during download:", err);
      if (!res.headersSent) res.status(500).send('Error streaming file');
    });
    fileStream.pipe(res);
  } catch (error) {
    console.error("[Exports] Error downloading export file:", error);
    res.status(500).send(error.message);
  }
}
