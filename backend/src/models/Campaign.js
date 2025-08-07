module.exports = (sequelize, DataTypes) => {
  const Campaign = sequelize.define('Campaign', {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true
    },
    customerId: {
      type: DataTypes.UUID,
      allowNull: false,
      field: 'customer_id',
      references: {
        model: 'users',
        key: 'id'
      }
    },
    title: {
      type: DataTypes.STRING,
      allowNull: false
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: true
    },
    trackingType: {
      type: DataTypes.ENUM('click', 'sale', 'both'),
      allowNull: false,
      defaultValue: 'both',
      field: 'tracking_type'
    },
    paymentModel: {
      type: DataTypes.ENUM('per_click', 'per_sale', 'both'),
      allowNull: false,
      defaultValue: 'both',
      field: 'payment_model'
    },
    pricePerClick: {
      type: DataTypes.DECIMAL(10, 2),
      defaultValue: 0.00,
      field: 'price_per_click'
    },
    pricePerSale: {
      type: DataTypes.DECIMAL(10, 2),
      defaultValue: 0.00,
      field: 'price_per_sale'
    },
    targetUrl: {
      type: DataTypes.STRING,
      allowNull: false,
      field: 'target_url',
      validate: {
        isUrl: true
      }
    },
    budget: {
      type: DataTypes.DECIMAL(10, 2),
      defaultValue: 0.00
    },
    spentAmount: {
      type: DataTypes.DECIMAL(10, 2),
      defaultValue: 0.00,
      field: 'spent_amount'
    },
    status: {
      type: DataTypes.ENUM('active', 'paused', 'completed', 'draft'),
      defaultValue: 'draft'
    },
    totalClicks: {
      type: DataTypes.INTEGER,
      defaultValue: 0,
      field: 'total_clicks'
    },
    totalSales: {
      type: DataTypes.INTEGER,
      defaultValue: 0,
      field: 'total_sales'
    }
  }, {
    tableName: 'campaigns',
    underscored: true,
    timestamps: true
  });

  return Campaign;
};