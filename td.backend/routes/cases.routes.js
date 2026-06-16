import { Router } from "express";
import { create, findAll, findByProject, findOne, update, deleteMany, findByCaseNumber, uploadFileData } from "../controllers/cases.controller.js";
import multer from "multer";

const casesRouter = Router();
const upload = multer({ 
  dest: "uploads/",
  // fileFilter: (req, file, cb) => {
  //   const allowedTypes = [
  //     "text/csv",
  //     "application/vnd.ms-excel", // .xls
  //     "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" // .xlsx
  //   ];

  //   if (allowedTypes.includes(file.mimetype)) {
  //     cb(null, true);
  //   } else {
  //     cb(new Error("Only CSV, XLS, XLSX files are allowed"));
  //   }
  // }
});

casesRouter.post("/", create);
casesRouter.get("/", findAll);
casesRouter.get("/by-project/:project_id", findByProject);
casesRouter.get("/:id", findOne);
casesRouter.put("/:id", update);
casesRouter.delete("/", deleteMany);
casesRouter.get("/by-number/:caseNumber", findByCaseNumber);
casesRouter.post("/upload-csv", upload.single("csvFile"), uploadFileData);

export default casesRouter;