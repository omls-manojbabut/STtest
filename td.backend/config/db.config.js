import dotenv from "dotenv";
dotenv.config();
export const HOST = process.env.NODE_APP_AZURE_MYSQL_HOST || "localhost";
export const PORT = process.env.NODE_APP_AZURE_MYSQL_PORT || "3306";
export const USER = process.env.NODE_APP_AZURE_MYSQL_USER || "root";
export const PASSWORD = process.env.NODE_APP_AZURE_MYSQL_PASSWORD;
export const DB = process.env.NODE_APP_AZURE_MYSQL_DATABASE;
export const dialect = "mysql";
export const pool = {
  max: 25,
  min: 0,
  acquire: 60000,
  idle: 10000
};