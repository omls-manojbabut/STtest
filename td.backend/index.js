import express from 'express';
import cors from 'cors';
import dB from './models/index.js';
import clientsRouter from './routes/clients.route.js';
import employeeRouter from './routes/employees.route.js';
import casesRouter from './routes/cases.routes.js';
import clientWorkFlowCasesRouter from './routes/clientWorkFlowCases.route.js';
import importLogsRouter from './routes/importLogs.route.js';
import exportsRouter from './routes/exports.routes.js';
import { startScheduler } from './controllers/autoFetchEmails.js';
import { startExportWorker } from './services/exportWorker.js';
import pkg from 'body-parser';
const { json } = pkg;
import dotenv from 'dotenv';

dotenv.config();

const app = express();
app.use(cors());
app.use(json({ limit: '50mb' }));


app.use('/api/cases', casesRouter);
app.use('/api/employee', employeeRouter);
app.use('/api/clients', clientsRouter)
app.use('/api/clientWorkFlowCases', clientWorkFlowCasesRouter);
app.use('/api/import-logs', importLogsRouter);
app.use('/api/exports', exportsRouter);
// app.use('/', 'hello')

// Sync models and start server - and set { alter: true } in sync to updated when models are updated

dB.sequelize.sync().then(async () => {
  await dB.ensureImportLogSchema();
  console.log(process.env.NODE_APP_AZURE_MYSQL_DATABASE?.toLocaleUpperCase() + ": Database synced✅ (tables created if not existing)");
  startScheduler();
  startExportWorker();
  const PORT = process.env.PORT || 5000;
  app.listen(PORT, () => console.log(`🚀 Server running at http://localhost:${PORT}`));
});
