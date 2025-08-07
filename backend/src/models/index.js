const { Sequelize } = require('sequelize');
const dotenv = require('dotenv');

dotenv.config();

const sequelize = new Sequelize(process.env.DATABASE_URL, {
  dialect: 'postgres',
  logging: process.env.NODE_ENV === 'development' ? console.log : false,
  pool: {
    max: 5,
    min: 0,
    acquire: 30000,
    idle: 10000
  }
});

const db = {};

db.Sequelize = Sequelize;
db.sequelize = sequelize;

db.User = require('./User')(sequelize, Sequelize);
db.Campaign = require('./Campaign')(sequelize, Sequelize);
db.CampaignAssignment = require('./CampaignAssignment')(sequelize, Sequelize);
db.Click = require('./Click')(sequelize, Sequelize);
db.Sale = require('./Sale')(sequelize, Sequelize);
db.Transaction = require('./Transaction')(sequelize, Sequelize);

// Associations
db.User.hasMany(db.Campaign, { foreignKey: 'customerId', as: 'campaigns' });
db.Campaign.belongsTo(db.User, { foreignKey: 'customerId', as: 'customer' });

db.Campaign.hasMany(db.CampaignAssignment, { foreignKey: 'campaignId', as: 'assignments' });
db.CampaignAssignment.belongsTo(db.Campaign, { foreignKey: 'campaignId', as: 'campaign' });

db.User.hasMany(db.CampaignAssignment, { foreignKey: 'workerId', as: 'assignments' });
db.CampaignAssignment.belongsTo(db.User, { foreignKey: 'workerId', as: 'worker' });

db.CampaignAssignment.hasMany(db.Click, { foreignKey: 'assignmentId', as: 'clickRecords' });
db.Click.belongsTo(db.CampaignAssignment, { foreignKey: 'assignmentId', as: 'assignment' });

db.CampaignAssignment.hasMany(db.Sale, { foreignKey: 'assignmentId', as: 'saleRecords' });
db.Sale.belongsTo(db.CampaignAssignment, { foreignKey: 'assignmentId', as: 'assignment' });

db.User.hasMany(db.Transaction, { foreignKey: 'userId', as: 'transactions' });
db.Transaction.belongsTo(db.User, { foreignKey: 'userId', as: 'user' });

module.exports = db;