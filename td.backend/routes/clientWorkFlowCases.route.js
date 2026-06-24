import { Router } from "express";
const clientWorkFlowCasesRouter = Router();
import { create, findAll, findOne, update, deleteMany } from "../controllers/clientWorkFlowCases.controller.js";
clientWorkFlowCasesRouter.post("/", create);
clientWorkFlowCasesRouter.get("/", findAll);
clientWorkFlowCasesRouter.get("/:id", findOne);
clientWorkFlowCasesRouter.put("/:id", update);
clientWorkFlowCasesRouter.delete("/", deleteMany);

export default clientWorkFlowCasesRouter