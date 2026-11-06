const authValidators = require('./authValidators');
const propertyValidators = require('./propertyValidators');
const adminValidators = require('./adminValidators');
const savedPropertyValidators = require('./savedPropertyValidators');

module.exports = {
  ...authValidators,
  ...propertyValidators,
  ...adminValidators,
  ...savedPropertyValidators
};
