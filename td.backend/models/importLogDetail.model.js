export default (sequelize, DataTypes) => {
  const ImportLogDetail = sequelize.define("ImportLogDetail", {
    importLogId: {
      type: DataTypes.INTEGER,
      allowNull: false
    },
    rowNumber: {
      type: DataTypes.INTEGER,
      allowNull: true
    },
    receiptNumber: {
      type: DataTypes.STRING,
      allowNull: true
    },
    caseNumber: {
      type: DataTypes.STRING,
      allowNull: true
    },
    authorityNumber: {
      type: DataTypes.STRING,
      allowNull: true
    },
    safetyReportId: {
      type: DataTypes.STRING,
      allowNull: true
    },
    uniqueReference: {
      type: DataTypes.STRING,
      allowNull: true
    },
    projectId: {
      type: DataTypes.INTEGER,
      allowNull: true
    },
    clientId: {
      type: DataTypes.INTEGER,
      allowNull: true
    },
    source: {
      type: DataTypes.STRING,
      allowNull: true
    },
    pageSource: {
      type: DataTypes.STRING,
      allowNull: true
    },
    workflowActivity: {
      type: DataTypes.STRING,
      allowNull: true
    },
    fileStatus: {
      type: DataTypes.STRING,
      allowNull: true
    },
    importResult: {
      type: DataTypes.STRING,
      allowNull: true
    },
    status: {
      type: DataTypes.STRING,
      allowNull: false
    },
    assignedTo: {
      type: DataTypes.STRING,
      allowNull: true
    },
    assignedWorkflow: {
      type: DataTypes.STRING,
      allowNull: true
    },
    reason: {
      type: DataTypes.TEXT,
      allowNull: true
    },
    errorMessage: {
      type: DataTypes.TEXT,
      allowNull: true
    },
    columnName: {
      type: DataTypes.STRING,
      allowNull: true
    },
    currentValue: {
      type: DataTypes.TEXT,
      allowNull: true
    },
    expectedValue: {
      type: DataTypes.TEXT,
      allowNull: true
    },
    correctionRequired: {
      type: DataTypes.TEXT,
      allowNull: true
    },
    rawReference: {
      type: DataTypes.TEXT,
      allowNull: true
    },
    createdCaseId: {
      type: DataTypes.INTEGER,
      allowNull: true
    },
    importedBy: {
      type: DataTypes.STRING,
      allowNull: true
    },
    importedAt: {
      type: DataTypes.DATE,
      allowNull: true
    },
    errorCategory: {
      type: DataTypes.STRING,
      allowNull: true
    },
    errorSeverity: {
      type: DataTypes.STRING,
      allowNull: true
    },
    validationStage: {
      type: DataTypes.STRING,
      allowNull: true
    },
    allocationAttempted: {
      type: DataTypes.BOOLEAN,
      defaultValue: false
    },
    allocationFailReason: {
      type: DataTypes.STRING,
      allowNull: true
    }
  }, {
    timestamps: true
  });

  return ImportLogDetail;
};
