const mongoose = require('mongoose');

const siteAnalyticsSchema = new mongoose.Schema({
  page_visited: {
    type: String,
    required: true
  },
  visit_date: {
    type: Date,
    default: Date.now
  },
  time_spent: {
    type: Number // in seconds
  },
  ip_address: {
    type: String
  },
  user_agent: {
    type: String
  },
  device_info: {
    type: String
  },
  browser_info: {
    type: String
  }
}, {
  timestamps: true
});

module.exports = mongoose.model('SiteAnalytics', siteAnalyticsSchema);
