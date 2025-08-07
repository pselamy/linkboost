module.exports = (sequelize, DataTypes) => {
  const CampaignAssignment = sequelize.define('CampaignAssignment', {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true
    },
    campaignId: {
      type: DataTypes.UUID,
      allowNull: false,
      field: 'campaign_id',
      references: {
        model: 'campaigns',
        key: 'id'
      }
    },
    workerId: {
      type: DataTypes.UUID,
      allowNull: false,
      field: 'worker_id',
      references: {
        model: 'users',
        key: 'id'
      }
    },
    uniqueCode: {
      type: DataTypes.STRING,
      allowNull: false,
      unique: true,
      field: 'unique_code'
    },
    clicks: {
      type: DataTypes.INTEGER,
      defaultValue: 0
    },
    sales: {
      type: DataTypes.INTEGER,
      defaultValue: 0
    },
    earnings: {
      type: DataTypes.DECIMAL(10, 2),
      defaultValue: 0.00
    },
    isActive: {
      type: DataTypes.BOOLEAN,
      defaultValue: true,
      field: 'is_active'
    }
  }, {
    tableName: 'campaign_assignments',
    underscored: true,
    timestamps: true,
    indexes: [
      {
        unique: true,
        fields: ['campaign_id', 'worker_id']
      }
    ]
  });

  return CampaignAssignment;
};