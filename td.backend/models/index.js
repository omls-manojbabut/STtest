import { Sequelize, DataTypes } from 'sequelize';
import { DB, USER, PASSWORD, HOST, dialect as _dialect, pool as _pool } from "../config/db.config.js";
import clientsModel from './clients.model.js';
import employeeModel from './employee.model.js';
import casesModel from './cases.model.js';
import clientWorkFlowCases from './clientWorkFlowCases.modal.js';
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
    rejectUnauthorized: false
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

export default dB;
