const express = require('express');
const { authenticate, requireAdmin } = require('../middleware/auth');
const logger = require('../utils/logger');

// Use mock service if configured
const vicidialService = process.env.USE_MOCK_VICIDIAL === 'true' 
  ? require('../services/mockVicidialService')
  : require('../services/vicidialService');

const router = express.Router();

// Apply authentication middleware to all routes
router.use(authenticate);

// Get all campaigns (proxy to vicidial service)
router.get('/', requireAdmin, async (req, res) => {
  try {
    const campaigns = await vicidialService.getCampaigns(req.user.sessionId);
    
    res.json({
      success: true,
      campaigns: campaigns
    });
  } catch (error) {
    logger.error('Failed to get campaigns:', error);
    res.status(500).json({
      error: 'Failed to retrieve campaigns',
      message: error.message
    });
  }
});

// Get campaign by ID
router.get('/:id', requireAdmin, async (req, res) => {
  try {
    const campaigns = await vicidialService.getCampaigns(req.user.sessionId);
    const campaign = campaigns.find(c => c.id === req.params.id);
    
    if (!campaign) {
      return res.status(404).json({
        error: 'Campaign not found',
        message: 'Campaign with the specified ID does not exist'
      });
    }

    res.json({
      success: true,
      campaign: campaign
    });
  } catch (error) {
    logger.error('Failed to get campaign:', error);
    res.status(500).json({
      error: 'Failed to retrieve campaign',
      message: error.message
    });
  }
});

// Get campaigns summary
router.get('/summary/stats', requireAdmin, async (req, res) => {
  try {
    const campaigns = await vicidialService.getCampaigns(req.user.sessionId);
    
    const summary = {
      totalCampaigns: campaigns.length,
      campaigns: campaigns.map(campaign => ({
        id: campaign.id,
        name: campaign.name,
        status: 'active' // This would need to be enhanced based on actual Vicidial data
      }))
    };
    
    res.json({
      success: true,
      summary: summary
    });
  } catch (error) {
    logger.error('Failed to get campaigns summary:', error);
    res.status(500).json({
      error: 'Failed to retrieve campaigns summary',
      message: error.message
    });
  }
});

module.exports = router;
