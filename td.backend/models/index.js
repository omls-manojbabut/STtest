import { Sequelize, DataTypes } from 'sequelize';
import { DB, USER, PASSWORD, HOST, dialect as _dialect, pool as _pool } from "../config/db.config.js";
import clientsModel from './clients.model.js';
import employeeModel from './employee.model.js';
import casesModel from './cases.model.js';
import clientWorkFlowCases from './clientWorkFlowCases.modal.js';
import importLogModel from './importLog.model.js';
import importLogDetailModel from './importLogDetail.model.js';
import exportJobModel from './exportJob.model.js';
import dotenv from 'dotenv';

dotenv.config();

const sequelize = new Sequelize(DB, USER, PASSWORD,  {
  host: HOST,
  dialect: _dialect,
  logging: false,
  pool: _pool,
  dialectOptions: {
  ssl: {
    require: true,
    rejectUnauthorized: process.env.NODE_APP_DB_SSL_STRICT !== 'false'
  }
}
});

const dB = {};

dB.Sequelize = Sequelize;
dB.sequelize = sequelize;

dB.clients = clientsModel(sequelize, DataTypes);
dB.employeeTracker = employeeModel(sequelize, DataTypes);
dB.cases = casesModel(sequelize, DataTypes);
dB.clientWorkFlowCases = clientWorkFlowCases(sequelize, DataTypes);
dB.importLogs = importLogModel(sequelize, DataTypes);
dB.importLogDetails = importLogDetailModel(sequelize, DataTypes);
dB.exportJobs = exportJobModel(sequelize, DataTypes);

dB.importLogs.belongsTo(dB.clients, { foreignKey: 'clientId', targetKey: 'id', as: 'client' });
dB.importLogs.hasMany(dB.importLogDetails, { foreignKey: 'importLogId', as: 'details' });
dB.importLogDetails.belongsTo(dB.importLogs, { foreignKey: 'importLogId', as: 'importLog' });
dB.importLogDetails.belongsTo(dB.clients, { foreignKey: 'clientId', targetKey: 'id', as: 'client' });

dB.ensureImportLogSchema = async () => {
  const queryInterface = sequelize.getQueryInterface();

  const ensureColumn = async (tableName, columns, columnName, definition) => {
    if (!columns[columnName]) {
      await queryInterface.addColumn(tableName, columnName, definition);
      console.log(`[ImportLogs] Added missing column ${tableName}.${columnName}`);
    }
  };

  const detailColumns = await queryInterface.describeTable('ImportLogDetails');
  await ensureColumn('ImportLogDetails', detailColumns, 'rowNumber', { type: DataTypes.INTEGER, allowNull: true });
  await ensureColumn('ImportLogDetails', detailColumns, 'receiptNumber', { type: DataTypes.STRING, allowNull: true });
  await ensureColumn('ImportLogDetails', detailColumns, 'authorityNumber', { type: DataTypes.STRING, allowNull: true });
  await ensureColumn('ImportLogDetails', detailColumns, 'uniqueReference', { type: DataTypes.STRING, allowNull: true });
  await ensureColumn('ImportLogDetails', detailColumns, 'pageSource', { type: DataTypes.STRING, allowNull: true });
  await ensureColumn('ImportLogDetails', detailColumns, 'workflowActivity', { type: DataTypes.STRING, allowNull: true });
  await ensureColumn('ImportLogDetails', detailColumns, 'fileStatus', { type: DataTypes.STRING, allowNull: true });
  await ensureColumn('ImportLogDetails', detailColumns, 'importResult', { type: DataTypes.STRING, allowNull: true });
  await ensureColumn('ImportLogDetails', detailColumns, 'createdCaseId', { type: DataTypes.INTEGER, allowNull: true });
  await ensureColumn('ImportLogDetails', detailColumns, 'importedBy', { type: DataTypes.STRING, allowNull: true });
  await ensureColumn('ImportLogDetails', detailColumns, 'importedAt', { type: DataTypes.DATE, allowNull: true });
  await ensureColumn('ImportLogDetails', detailColumns, 'columnName', { type: DataTypes.STRING, allowNull: true });
  await ensureColumn('ImportLogDetails', detailColumns, 'currentValue', { type: DataTypes.TEXT, allowNull: true });
  await ensureColumn('ImportLogDetails', detailColumns, 'expectedValue', { type: DataTypes.TEXT, allowNull: true });
  await ensureColumn('ImportLogDetails', detailColumns, 'correctionRequired', { type: DataTypes.TEXT, allowNull: true });
  await ensureColumn('ImportLogDetails', detailColumns, 'errorCategory', { type: DataTypes.STRING, allowNull: true });
  await ensureColumn('ImportLogDetails', detailColumns, 'errorSeverity', { type: DataTypes.STRING, allowNull: true });
  await ensureColumn('ImportLogDetails', detailColumns, 'validationStage', { type: DataTypes.STRING, allowNull: true });
  await ensureColumn('ImportLogDetails', detailColumns, 'allocationAttempted', { type: DataTypes.BOOLEAN, defaultValue: false });
  await ensureColumn('ImportLogDetails', detailColumns, 'allocationFailReason', { type: DataTypes.STRING, allowNull: true });

  const logColumns = await queryInterface.describeTable('ImportLogs');
  await ensureColumn('ImportLogs', logColumns, 'pageSource', { type: DataTypes.STRING, allowNull: true });
  await ensureColumn('ImportLogs', logColumns, 'validRowsProcessed', { type: DataTypes.INTEGER, defaultValue: 0 });
  await ensureColumn('ImportLogs', logColumns, 'updatedRecords', { type: DataTypes.INTEGER, defaultValue: 0 });
  await ensureColumn('ImportLogs', logColumns, 'blankRowsSkipped', { type: DataTypes.INTEGER, defaultValue: 0 });
};

export default dB;
