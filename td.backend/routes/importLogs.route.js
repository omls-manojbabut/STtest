import { Router } from "express";
import { exportRows, findAll, findOne, findRows } from "../controllers/importLogs.controller.js";

const importLogsRouter = Router();

importLogsRouter.get("/", findAll);
importLogsRouter.get("/:id/rows", findRows);
importLogsRouter.get("/:id/export", exportRows);
importLogsRouter.get("/:id", findOne);

export default importLogsRouter;
