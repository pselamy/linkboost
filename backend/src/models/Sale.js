module.exports = (sequelize, DataTypes) => {
  const Sale = sequelize.define('Sale', {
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
    saleAmount: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: true,
      field: 'sale_amount'
    },
    orderId: {
      type: DataTypes.STRING,
      allowNull: true,
      unique: true,
      field: 'order_id'
    },
    customerEmail: {
      type: DataTypes.STRING,
      allowNull: true,
      field: 'customer_email'
    },
    ipAddress: {
      type: DataTypes.STRING,
      allowNull: true,
      field: 'ip_address'
    },
    status: {
      type: DataTypes.ENUM('pending', 'confirmed', 'cancelled', 'refunded'),
      defaultValue: 'pending'
    },
    confirmedAt: {
      type: DataTypes.DATE,
      allowNull: true,
      field: 'confirmed_at'
    },
    conversionTime: {
      type: DataTypes.INTEGER,
      allowNull: true,
      field: 'conversion_time',
      comment: 'Time in seconds from click to sale'
    }
  }, {
    tableName: 'sales',
    underscored: true,
    timestamps: true,
    indexes: [
      {
        fields: ['assignment_id', 'created_at']
      },
      {
        fields: ['order_id']
      }
    ]
  });

  return Sale;
};