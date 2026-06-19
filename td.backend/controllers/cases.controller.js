import { Op, Sequelize } from "sequelize";
import dB from "../models/index.js";
import fs from 'fs';
import csv from "csv-parser";
import { processCaseData } from "../utility.js";

const Clients = dB.clients;

const Cases = dB.cases;

export async function create(req, res) {
  try {
    const {applyFilters, sortField, sortOrder, 
      filtersToApply, project_id, status, isOpen, bookInType, 
      isAll, bookInAssignedTo} = req.body;
    
    if((applyFilters && filtersToApply) || (sortField && sortOrder)){
      const { page, sizePerPage } = req.body;
      const offset = page && sizePerPage ? (parseInt(page) - 1) * parseInt(sizePerPage) : 0;
      const limit = sizePerPage ? parseInt(sizePerPage) : 100;
      
      let whereClause = {project_id : project_id};
      if (status) {
        const statusArray = status.includes(',')
          ? status.split(',').map(s => s.trim())
          : status;        
        whereClause.caseStatus = statusArray
      }
      if(isOpen){
        whereClause.isCaseOpen = true;
      }
      if(bookInType){
        whereClause.bookInType = bookInType;
      }
      if(bookInAssignedTo){
        whereClause.bookInAssignedTo = bookInAssignedTo;
      }
      // Apply filters
      const filters = filtersToApply ? filtersToApply : {};
      const allowedFields = new Set(Object.keys(Cases.rawAttributes || {}));
      Object.keys(filters).forEach((field) => {
        if (field !== 'casesOpen' && !allowedFields.has(field)) {
          return;
        }
        const { value, comparator, type } = filters[field];        
        if (value === undefined || value === null || String(value).trim() === '' || value === 'none') {          
           whereClause[field] = {
            [Op.or]: [
              { [Op.is]: null},
              { [Op.eq]: '' },
              { [Op.eq]: 'none'}
            ]
          };
        }else if(type === 'DATE'){
          let start = null;
          let end = null;
          if(value.date?.from){
            const startParsed = new Date(value.date.from);
            const endParsed = value.date.to ? new Date(value.date.to) : new Date();

            if (isNaN(startParsed.getTime()) || !value.date.from) return;
            start = new Date(startParsed);
            start.setHours(0, 0, 0, 0);

            end = new Date(endParsed);
            end.setHours(23, 59, 59, 999);

          }else{          
            const parsedDate = new Date(value.date);
            
            if (isNaN(parsedDate.getTime()) || !value.date) return;
            start = new Date(parsedDate);
            start.setHours(0, 0, 0, 0);

            end = new Date(parsedDate);
            end.setHours(23, 59, 59, 999);
          }
          if(comparator === 'LIKE'){
            whereClause[field] = { 
              [Op.between]: [start, end]
            };
          }
        }else if(field === 'casesOpen'){            
            // casesOpen is calculated from ird and today's date
            whereClause[field] = Sequelize.where(
              Sequelize.cast(
                Sequelize.fn(
                  'DATEDIFF',
                  Sequelize.fn('CURDATE'),
                  Sequelize.fn('DATE', Sequelize.col('ird_frd'))
                ),
                'CHAR'
              ),
              { [Op.like]: `%${value}%` }
            );
        }else if(Array.isArray(value) && value && value.length){
          if(value.includes('none')){
            whereClause[field] = {
              [Op.or]: [
                { [Op.in]: [...value, ''] },
                { [Op.is]: null }
              ]
            };
          }else{
            whereClause[field] = {
              [Op.in]: value
            }
          }
        }else if(field === 'validity'){
          whereClause[field] = {
            [Op.eq] : value
          }
        }else {
          whereClause[field] = {
            [Op.substring]: value === 'true' ? 1 : value// handle boolean fields
          }
        }
      });
      let order = [];
      if (sortField && sortOrder) {
        order = [[sortField, sortOrder === 'desc' ? 'DESC' : 'ASC']];
      }else{
        order = [['createdAt', 'ASC']]
      }
      const { count, rows } = await Cases.findAndCountAll({
        where: whereClause,
        order: order,
        ...(!isAll ? { limit: limit } : {}),
        ...(!isAll ? { offset: offset } : {})
      });
      console.log("filtered/sorted rows fetched", count);
      res.status(201).json({
        total: count,
        page: page || 1,
        pageSize: limit,
        data: rows,
      });
      return;
    }else if (Array.isArray(req.body)) {
      if (req.body.length === 0) {
        return res.status(400).json({ error: 'Cases array is required' });
      }
      const cases = await Cases.bulkCreate(req.body);
      res.status(201).json(cases);
    } else {
      const createdCase = await Cases.create(req.body);
      res.status(201).json(createdCase);
    }
  } catch (error) {
    console.error("Error creating case:", error);
    res.status(500).send(error.message);
  }
}

export async function findAll(req, res) {
  try {
    let where = {};
    if (req.query.isOpen) {
      where.isCaseOpen = true;
    }
    if(req.query.isClosed){
      where.isCaseOpen = false
    }
    if (req.query.project_id) {
      where.project_id = req.query.project_id;
    }
    if (req.query.status) {
      const statusArray = req.query.status.includes(',')
        ? req.query.status.split(',').map(s => s.trim())
        : req.query.status;        
      where.caseStatus = statusArray
    }

    if(req.query.bookInType){
      where.bookInType = req.query.bookInType;
    }
    if(req.query.bookInAssignedTo){
      where.bookInAssignedTo = req.query.bookInAssignedTo;
      where.bookInCompletedAt = {
        [Op.is]: null
      }
    }

    if(req.query.triage){
      where.caseStatus = req.query.triage;
    }
    if(req.query.triageAssignedTo){
      where.triageAssignedTo = req.query.triageAssignedTo;
    }
     if(req.query.assignedTo && req.query.key){
      where[req.query.key] = req.query.assignedTo;
    }
    if(req.query.page && req.query.size){
      const limit = parseInt(req.query.size) || 500;  // default 50 per page
      const page = parseInt(req.query.page) || 1;
      const offset = (page - 1) * limit;
      const { count, rows } = await Cases.findAndCountAll({
        where,
        limit,
        offset,
        order: [["createdAt", "ASC"]],
      });
     res.json({
      total: count,
      page,
      pageSize: limit,
      data: rows,
    });
  }else{
    const cases = await Cases.findAll({ where });
    res.json(cases);
  }
  } catch (error) {
    res.status(500).send(error);
  }
}

export async function findByProject(req, res) {
  try {
    const { project_id } = req.params;    
    let where = {
      project_id
    };

    if(req.query.me){
      const me = req.query.me;
      where.isCaseOpen = true;
      where.project_id = project_id;     
      where[Op.or] = [
        { reportingAssignedTo: me },
        { de: me },
        { qr: me },
        { mr: me },
        { triageAssignedTo: me },
        { bookInAssignedTo: me }
      ];
    }
    if (!project_id) {
      return res.status(400).json({ error: 'project_id is required' });
    }
    const cases = await Cases.findAll({ where });
    res.json(cases);
  } catch (error) {
    res.status(500).send(error.message);
  }
}

export async function findOne(req, res) {
  try {
    const id = req.params.id;
    const foundCase = await Cases.findByPk(id);
    if (foundCase) {
      res.json(foundCase);
    } else {
      res.status(404).json({ error: 'Case not found' });
    }
  } catch (error) {
    res.status(500).send(error.message);
  }
}

export async function findByCaseNumber(req, res) { 
  try {
    const {caseNumber} = req.params
    let where = { caseNumber }
    if(req.query.project_id){
      where.project_id = req.query.project_id;
    }
    if(req.query.isOpen){
      where.isCaseOpen = true;
    }

    const foundCases = await Cases.findAll({ where });
    if (foundCases) {
      res.json(foundCases);
    } else {
      res.json({ message: 'Case not found', status: 404});
    }
  } catch (error) {
    res.status(500).send(error.message);
  }
}

export async function update(req, res) {
  if (Array.isArray(req.body)) {
    await bulkUpdate(req, res);
  }else{
  try {
    const id = req.params.id;
    const [updated] = await Cases.update(req.body, { where: { id } });
    const updatedCase = await Cases.findByPk(id);
    if (updatedCase) {
      res.json(updatedCase);
    } else {
      res.status(404).json({ error: 'Case not found' });
    }
  } catch (error) {
    res.status(500).send(error.message);
  }
}
}

export async function deleteMany(req, res) {
  try {
    if (Array.isArray(req.body.ids)) {
      const ids = req.body.ids;
      if (!ids.length) {
        return res.status(400).json({ error: 'No ids provided' });
      }
      const deleted = await Cases.destroy({ where: { id: ids }, force: true  });
      if (deleted === 0) {
        return res.status(404).json({ error: 'No cases found for deletion' });
      }
      res.json({ deleted });
    } else {
      const id = req.body.id;
      if (!id) {
        return res.status(400).json({ error: 'ID is required for deletion' });
      }
      const deleted = await Cases.destroy({ where: { id }, force: true  });
      if (deleted === 0) {
        return res.status(404).json({ error: 'Case not found' });
      }
      res.json({ deleted });
    }
  } catch (error) {
    res.status(500).send(error.message);
  }
}


export const bulkUpdate = async (req, res) => {
  const casesToUpdate = req.body;  
  if (!Array.isArray(casesToUpdate) && res) {
    return res.status(400).json({ error: 'Request body must be an array of cases' });
  }

  try {
    const results = [];

    for (const caseData of casesToUpdate) {
      const { id, ...updateFields } = caseData;

      if (!id) {
        results.push({ error: 'Missing ID', caseData });
        continue;
      }

      const [updated] = await Cases.update(updateFields, { where: { id } });
      const updatedCase = await Cases.findByPk(id);

      if (updatedCase) {
        results.push(updatedCase);
      } else {
        results.push({ error: 'Case not found for', id });
      }
    }
    if(res){
      res.status(200).json(results);
    }else{
      return results
    }
  } catch (error) {
    console.error('Bulk update error:', error);
    res.status(500).send(error);
  }
};

export const uploadFileData = async (req, res) =>{
  try {
    // const file = req.file
    const { clientId, createdBy } = req.body;

    if(!clientId)return res.status(400).json({ message: "Client Id is not found" });
    if(!req.file)return res.status(400).json({ message: "CSV file required" });

    const client = await Clients.findByPk(clientId);
    if(!client)return res.status(404).json({ message: "Client not found" });

    const file = req.file    
    const results = [];
    fs.createReadStream(file.path).pipe(csv())
    .on("data", (row) => results.push(row))
    .on("end", async() => {
       try {
        fs.unlinkSync(file.path); //delete temp file
        console.log("Total rows:", results.length);

        const response = await processCaseData(results, createdBy, client);
        console.log("response of posted cases", response);
        
        res.status(200).json({ message: "CSV processed", rows: results.length, data : response });
      } catch (error) {
        console.error("Error processing CSV", error)
        res.status(500).json({ message: "Error processing CSV", error: err.message })
      }
    })

  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Internal server error", error: error.message });
  }
}
