import { Op, Sequelize } from "sequelize";
import dB from "../models/index.js";

/**
 * Builds a Sequelize WHERE clause for masterCases queries.
 * Accepts the same payload shape that POST /api/cases/ and POST /api/exports/
 * use so both paths share identical filter semantics.
 *
 * @param {object} params
 * @param {object} [params.filtersToApply]  Normalized column filters ({ field: { value, type, comparator } })
 * @param {string|number} [params.project_id]
 * @param {string} [params.status]          Comma-separated caseStatus values
 * @param {boolean} [params.isOpen]         true → isCaseOpen = true
 * @param {boolean} [params.isClosed]       true → isCaseOpen = false
 * @param {string} [params.bookInType]
 * @param {string} [params.bookInAssignedTo]
 * @returns {object} Sequelize where clause
 */
export function buildCaseWhereClause(params = {}) {
  const { filtersToApply, project_id, status, isOpen, isClosed, bookInType, bookInAssignedTo } = params;

  const Cases = dB.cases;
  let whereClause = {};

  if (project_id) {
    whereClause.project_id = project_id;
  }
  if (status) {
    whereClause.caseStatus = status.includes(',')
      ? status.split(',').map(s => s.trim())
      : status;
  }
  if (isOpen) {
    whereClause.isCaseOpen = true;
  }
  if (isClosed) {
    whereClause.isCaseOpen = false;
  }
  if (bookInType) {
    whereClause.bookInType = bookInType;
  }
  if (bookInAssignedTo) {
    whereClause.bookInAssignedTo = bookInAssignedTo;
    whereClause.bookInCompletedAt = { [Op.is]: null };
  }

  const filters = filtersToApply || {};
  const allowedFields = new Set(Object.keys(Cases.rawAttributes || {}));

  Object.keys(filters).forEach((field) => {
    if (field !== 'casesOpen' && !allowedFields.has(field)) return;

    const { value, comparator, type } = filters[field];

    if (value === undefined || value === null || String(value).trim() === '' || value === 'none') {
      whereClause[field] = {
        [Op.or]: [
          { [Op.is]: null },
          { [Op.eq]: '' },
          { [Op.eq]: 'none' }
        ]
      };
    } else if (type === 'DATE') {
      let start = null;
      let end = null;
      if (value.date?.from) {
        const startParsed = new Date(value.date.from);
        const endParsed = value.date.to ? new Date(value.date.to) : new Date();
        if (isNaN(startParsed.getTime()) || !value.date.from) return;
        start = new Date(startParsed);
        start.setHours(0, 0, 0, 0);
        end = new Date(endParsed);
        end.setHours(23, 59, 59, 999);
      } else {
        const parsedDate = new Date(value.date);
        if (isNaN(parsedDate.getTime()) || !value.date) return;
        start = new Date(parsedDate);
        start.setHours(0, 0, 0, 0);
        end = new Date(parsedDate);
        end.setHours(23, 59, 59, 999);
      }
      if (comparator === 'LIKE') {
        whereClause[field] = { [Op.between]: [start, end] };
      }
    } else if (field === 'casesOpen') {
      whereClause[field] = Sequelize.where(
        Sequelize.cast(
          Sequelize.fn('DATEDIFF', Sequelize.fn('CURDATE'), Sequelize.fn('DATE', Sequelize.col('ird_frd'))),
          'CHAR'
        ),
        { [Op.like]: `%${value}%` }
      );
    } else if (Array.isArray(value) && value.length) {
      if (value.includes('none')) {
        whereClause[field] = {
          [Op.or]: [
            { [Op.in]: [...value, ''] },
            { [Op.is]: null }
          ]
        };
      } else {
        whereClause[field] = { [Op.in]: value };
      }
    } else if (field === 'validity') {
      whereClause[field] = { [Op.eq]: value };
    } else {
      whereClause[field] = { [Op.substring]: value === 'true' ? 1 : value };
    }
  });

  return whereClause;
}
