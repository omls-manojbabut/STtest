export default (sequelize, DataTypes) => {
  const ClientWorkFlowCases = sequelize.define("clientWorkFlowCases", {
    caseNumber: {
      type: DataTypes.STRING,
      allowNull: false
    },
    projectId: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: {
        model: 'clients',
        key: 'id'
      },
    },
    casePullDate: {
      type: DataTypes.DATE,
      defaultValue: null,
      allowNull: true
    },
    ird_frd: {
      type: DataTypes.DATE,
      defaultValue: null,
      allowNull: true
    },
    initial_followUp: {
      type: DataTypes.STRING,
      allowNull: true
    },
    caseType: {
      type: DataTypes.STRING,
      allowNull: true
    },
    caseStatus: {
      type: DataTypes.STRING,
      allowNull: true
    },
    comments: {
      type: DataTypes.STRING,
      allowNull: true
    },
    isCaseOpen: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: true
    },
    createdOn: {
      type: DataTypes.DATE,
      defaultValue: null,
      allowNull: true
    },
    createdBy: {
      type: DataTypes.STRING,
      defaultValue: null,
      allowNull: true
    },
    modifiedBy: {
      type: DataTypes.STRING,
      defaultValue: null,
      allowNull: true
    },
    modifiedOn: {
      type: DataTypes.DATE,
      defaultValue: null,
      allowNull: true
    },
  });
  return ClientWorkFlowCases;
};