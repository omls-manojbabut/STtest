export default (sequelize, DataTypes) => {
  const ExportJob = sequelize.define("exportJobs", {
    tab: {
      type: DataTypes.STRING,
      allowNull: false
    },
    filters: {
      type: DataTypes.JSON,
      allowNull: true
    },
    requestedBy: {
      type: DataTypes.STRING,
      allowNull: true
    },
    status: {
      type: DataTypes.ENUM('pending', 'processing', 'completed', 'failed'),
      allowNull: false,
      defaultValue: 'pending'
    },
    rowCount: {
      type: DataTypes.INTEGER,
      allowNull: true
    },
    filePath: {
      type: DataTypes.STRING,
      allowNull: true
    },
    errorMessage: {
      type: DataTypes.TEXT,
      allowNull: true
    },
    completedAt: {
      type: DataTypes.DATE,
      allowNull: true
    },
    downloadedAt: {
      type: DataTypes.DATE,
      allowNull: true
    },
    downloadCount: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0
    },
    durationMs: {
      type: DataTypes.INTEGER,
      allowNull: true
    }
  }, {
    timestamps: true,
    indexes: [
      { fields: ['status'] },
      { fields: ['requestedBy', 'createdAt'] }
    ]
  });

  return ExportJob;
};
