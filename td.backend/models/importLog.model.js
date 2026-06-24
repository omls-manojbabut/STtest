export default (sequelize, DataTypes) => {
  const ImportLog = sequelize.define("ImportLog", {
    importType: {
      type: DataTypes.STRING,
      allowNull: false
    },
    sourceName: {
      type: DataTypes.STRING,
      allowNull: true
    },
    pageSource: {
      type: DataTypes.STRING,
      allowNull: true
    },
    fileName: {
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
    totalRecordsInFile: {
      type: DataTypes.INTEGER,
      defaultValue: 0
    },
    importedRecords: {
      type: DataTypes.INTEGER,
      defaultValue: 0
    },
    skippedRecords: {
      type: DataTypes.INTEGER,
      defaultValue: 0
    },
    duplicateRecords: {
      type: DataTypes.INTEGER,
      defaultValue: 0
    },
    failedRecords: {
      type: DataTypes.INTEGER,
      defaultValue: 0
    },
    assignedRecords: {
      type: DataTypes.INTEGER,
      defaultValue: 0
    },
    unassignedRecords: {
      type: DataTypes.INTEGER,
      defaultValue: 0
    },
    validRowsProcessed: {
      type: DataTypes.INTEGER,
      defaultValue: 0
    },
    updatedRecords: {
      type: DataTypes.INTEGER,
      defaultValue: 0
    },
    blankRowsSkipped: {
      type: DataTypes.INTEGER,
      defaultValue: 0
    },
    importStatus: {
      type: DataTypes.STRING,
      allowNull: false,
      defaultValue: "Success"
    },
    importedBy: {
      type: DataTypes.STRING,
      allowNull: true
    },
    importedByEmail: {
      type: DataTypes.STRING,
      allowNull: true
    },
    importedAt: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW
    },
    remarks: {
      type: DataTypes.TEXT,
      allowNull: true
    },
    errorSummary: {
      type: DataTypes.TEXT,
      allowNull: true
    }
  }, {
    timestamps: true
  });

  return ImportLog;
};
