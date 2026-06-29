import { Router } from "express";
import { listExportJobs, createExportJob, getExportJobStatus, downloadExportFile } from "../controllers/exports.controller.js";

const exportsRouter = Router();

exportsRouter.get("/", listExportJobs);
exportsRouter.post("/", createExportJob);
exportsRouter.get("/:id/status", getExportJobStatus);
exportsRouter.get("/:id/download", downloadExportFile);

export default exportsRouter;
