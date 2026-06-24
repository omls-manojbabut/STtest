import { Op, Sequelize } from "sequelize";
import dB from "../models/index.js";
import { formattedIST } from "../common.js";

const ClientWorkFlowCases = dB.clientWorkFlowCases;

export const create = async (req, res) => {
  try {
    const createdOn = formattedIST();
    if(req.body && Array.isArray(req.body)){
      const casesToCreate = req.body;
      const newCases = await ClientWorkFlowCases.bulkCreate(casesToCreate);
      return res.status(201).json(newCases);
    }else {
      const { clientId, caseNumber, caseType, caseStatus, comments, casePullDate, ird_frd, initial_followUp, createdBy } = req.body;
      const newCase = await ClientWorkFlowCases.create({
        caseNumber: caseNumber,
        projectId: clientId,
        caseType, 
        caseStatus,
        comments,
        casePullDate,
        ird_frd,
        initial_followUp,
        isCaseOpen: true,
        createdOn: createdOn,
        createdBy: createdBy
      });
      res.status(201).json(newCase);
    }
  } catch (error) {
    console.error("Error creating case:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};

export const findAll = async (req, res) => {
  try {
    let where = {};
    const { projectId, isCaseOpen } = req.query;
    console.log("Query params:", req.query);
    if(projectId){
      where.projectId = Number(projectId);
    }
    if(isCaseOpen){
      where.isCaseOpen = isCaseOpen === 'true';
    }
    console.log("Where clause:", where);
    if(req.query.casePullDateFrom || req.query.casePullDateTo){
      where.casePullDate = {
        [Op.between]: [
          req.query.casePullDateFrom ? new Date(req.query.casePullDateFrom) : new Date('1970-01-01'),
          req.query.casePullDateTo ? new Date(req.query.casePullDateTo) : new Date()
        ]
      }
    }
    const cases = await ClientWorkFlowCases.findAll({ where });
    res.status(200).json(cases);
  } catch (error) {
    console.error("Error fetching cases:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};

export const findOne = async (req, res) => {
  try {
    const { id } = req.params;  
    const caseData = await ClientWorkFlowCases.findByPk(id);
    if (!caseData) {
      return res.status(404).json({ message: "Case not found" });
    }
    res.status(200).json(caseData);
  } catch (error) {
    console.error("Error fetching case:", error);
    res.status(500).json({ message: "Internal server error" });
  } 
};

export const update = async (req, res) => {
  try {
    const { id } = req.params;
    const { clientId, caseNumber, caseType, caseStatus, comments, casePullDate, ird_frd, initial_followUp, modifiedBy, isCaseOpen } = req.body;
    const caseData = await ClientWorkFlowCases.findByPk(id);
    if (!caseData) {
      return res.status(404).json({ message: "Case not found" });
    }
    await caseData.update({
      caseNumber,
      projectId: clientId,
      caseType,
      caseStatus,
      comments,
      casePullDate,
      ird_frd,
      initial_followUp,
      isCaseOpen,
      modifiedOn: formattedIST(),
      modifiedBy: modifiedBy
    });
    res.status(200).json(caseData);
  } catch (error) {
    console.error("Error updating case:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};

export const deleteMany = async (req, res) => { 
  try {
    const { ids } = req.body;
    await ClientWorkFlowCases.destroy({
      where: {
        id: {
          [Op.in]: ids
        }
      }
    });
    res.status(200).json({ message: "Cases deleted successfully", status: 200 });
  } catch (error) {
    console.error("Error deleting cases:", error);
    res.status(500).json({ message: "Internal server error", status: 500 });
  }
};

export const bulkUpdateClientWorkFlowCases = async (data, modifiedBy) => {
  try {
    for (const caseData of data) {
      const { id, ...updateFields } = caseData;
      updateFields.modifiedBy = modifiedBy;
      updateFields.modifiedOn = formattedIST();
      
      await ClientWorkFlowCases.update(updateFields, { where: { id } });
    }
    return { message: "Cases updated successfully", status: 200 };
  } catch (error) {
    console.error("Error updating cases:", error);
    res.status(500).json({ message: "Internal server error", status: 500 });
  }
};