module.exports = (sequelize, DataTypes) => {
  const Click = sequelize.define('Click', {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true
    },
    assignmentId: {
      type: DataTypes.UUID,
      allowNull: false,
      field: 'assignment_id',
      references: {
        model: 'campaign_assignments',
        key: 'id'
      }
    },
    ipAddress: {
      type: DataTypes.STRING,
      allowNull: true,
      field: 'ip_address'
    },
    userAgent: {
      type: DataTypes.TEXT,
      allowNull: true,
      field: 'user_agent'
    },
    referrer: {
      type: DataTypes.STRING,
      allowNull: true
    },
    country: {
      type: DataTypes.STRING,
      allowNull: true
    },
    city: {
      type: DataTypes.STRING,
      allowNull: true
    },
    deviceType: {
      type: DataTypes.STRING,
      allowNull: true,
      field: 'device_type'
    },
    clickedAt: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW,
      field: 'clicked_at'
    }
  }, {
    tableName: 'clicks',
    underscored: true,
    timestamps: true,
    indexes: [
      {
        fields: ['assignment_id', 'clicked_at']
      },
      {
        fields: ['ip_address', 'assignment_id']
      }
    ]
  });

  return Click;
};