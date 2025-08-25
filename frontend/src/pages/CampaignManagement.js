import React, { useState, useEffect } from 'react';
import {
  Box,
  Typography,
  Button,
  Card,
  CardContent,
  IconButton,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  Chip,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Switch,
  FormControlLabel,
  Grid,
  Alert,
  Snackbar
} from '@mui/material';
import {
  Add as AddIcon,
  Edit as EditIcon,
  Delete as DeleteIcon,
  PlayArrow as PlayIcon,
  Pause as PauseIcon,
  Visibility as ViewIcon
} from '@mui/icons-material';
import { apiService } from '../services/apiService';
import LoadingSpinner from '../components/LoadingSpinner';

const CampaignManagement = () => {
  const [campaigns, setCampaigns] = useState([]);
  const [bots, setBots] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [selectedCampaign, setSelectedCampaign] = useState(null);
  const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'success' });
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    botId: '',
    contactList: '',
    status: 'active',
    schedule: {
      enabled: false,
      startTime: '',
      endTime: '',
      timezone: 'UTC'
    },
    settings: {
      maxConcurrentCalls: 10,
      callInterval: 30,
      retryAttempts: 3,
      retryDelay: 300
    }
  });

  useEffect(() => {
    fetchCampaigns();
    fetchBots();
  }, []);

  const fetchCampaigns = async () => {
    try {
      const response = await apiService.get('/campaigns');
      setCampaigns(response.data);
    } catch (error) {
      console.error('Error fetching campaigns:', error);
      showSnackbar('Error fetching campaigns', 'error');
    } finally {
      setLoading(false);
    }
  };

  const fetchBots = async () => {
    try {
      const response = await apiService.get('/bots');
      setBots(response.data);
    } catch (error) {
      console.error('Error fetching bots:', error);
    }
  };

  const showSnackbar = (message, severity = 'success') => {
    setSnackbar({ open: true, message, severity });
  };

  const handleCloseSnackbar = () => {
    setSnackbar({ ...snackbar, open: false });
  };

  const handleOpenDialog = (campaign = null) => {
    if (campaign) {
      setSelectedCampaign(campaign);
      setFormData({
        name: campaign.name,
        description: campaign.description || '',
        botId: campaign.botId,
        contactList: campaign.contactList || '',
        status: campaign.status,
        schedule: campaign.schedule || {
          enabled: false,
          startTime: '',
          endTime: '',
          timezone: 'UTC'
        },
        settings: campaign.settings || {
          maxConcurrentCalls: 10,
          callInterval: 30,
          retryAttempts: 3,
          retryDelay: 300
        }
      });
    } else {
      setSelectedCampaign(null);
      setFormData({
        name: '',
        description: '',
        botId: '',
        contactList: '',
        status: 'active',
        schedule: {
          enabled: false,
          startTime: '',
          endTime: '',
          timezone: 'UTC'
        },
        settings: {
          maxConcurrentCalls: 10,
          callInterval: 30,
          retryAttempts: 3,
          retryDelay: 300
        }
      });
    }
    setDialogOpen(true);
  };

  const handleCloseDialog = () => {
    setDialogOpen(false);
    setSelectedCampaign(null);
  };

  const handleSubmit = async () => {
    try {
      if (selectedCampaign) {
        await apiService.put(`/campaigns/${selectedCampaign.id}`, formData);
        showSnackbar('Campaign updated successfully');
      } else {
        await apiService.post('/campaigns', formData);
        showSnackbar('Campaign created successfully');
      }
      handleCloseDialog();
      fetchCampaigns();
    } catch (error) {
      console.error('Error saving campaign:', error);
      showSnackbar('Error saving campaign', 'error');
    }
  };

  const handleDelete = async (campaignId) => {
    if (window.confirm('Are you sure you want to delete this campaign?')) {
      try {
        await apiService.delete(`/campaigns/${campaignId}`);
        showSnackbar('Campaign deleted successfully');
        fetchCampaigns();
      } catch (error) {
        console.error('Error deleting campaign:', error);
        showSnackbar('Error deleting campaign', 'error');
      }
    }
  };

  const handleStatusToggle = async (campaignId, currentStatus) => {
    try {
      const newStatus = currentStatus === 'active' ? 'paused' : 'active';
      await apiService.put(`/campaigns/${campaignId}/status`, { status: newStatus });
      showSnackbar(`Campaign ${newStatus === 'active' ? 'started' : 'paused'} successfully`);
      fetchCampaigns();
    } catch (error) {
      console.error('Error updating campaign status:', error);
      showSnackbar('Error updating campaign status', 'error');
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'active':
        return 'success';
      case 'paused':
        return 'warning';
      case 'completed':
        return 'info';
      default:
        return 'default';
    }
  };

  const getBotName = (botId) => {
    const bot = bots.find(b => b.id === botId);
    return bot ? bot.name : 'Unknown Bot';
  };

  if (loading) {
    return <LoadingSpinner />;
  }

  return (
    <Box sx={{ p: 3 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
        <Typography variant="h4" component="h1">
          Campaign Management
        </Typography>
        <Button
          variant="contained"
          startIcon={<AddIcon />}
          onClick={() => handleOpenDialog()}
        >
          Create Campaign
        </Button>
      </Box>

      <Card>
        <CardContent>
          <TableContainer component={Paper}>
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell>Name</TableCell>
                  <TableCell>Bot</TableCell>
                  <TableCell>Status</TableCell>
                  <TableCell>Contact List</TableCell>
                  <TableCell>Max Concurrent</TableCell>
                  <TableCell>Created</TableCell>
                  <TableCell>Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {campaigns.map((campaign) => (
                  <TableRow key={campaign.id}>
                    <TableCell>
                      <Typography variant="subtitle2">{campaign.name}</Typography>
                      <Typography variant="body2" color="text.secondary">
                        {campaign.description}
                      </Typography>
                    </TableCell>
                    <TableCell>{getBotName(campaign.botId)}</TableCell>
                    <TableCell>
                      <Chip
                        label={campaign.status}
                        color={getStatusColor(campaign.status)}
                        size="small"
                      />
                    </TableCell>
                    <TableCell>{campaign.contactList || 'Not specified'}</TableCell>
                    <TableCell>{campaign.settings?.maxConcurrentCalls || 10}</TableCell>
                    <TableCell>
                      {new Date(campaign.createdAt).toLocaleDateString()}
                    </TableCell>
                    <TableCell>
                      <IconButton
                        color="primary"
                        onClick={() => handleStatusToggle(campaign.id, campaign.status)}
                        disabled={campaign.status === 'completed'}
                      >
                        {campaign.status === 'active' ? <PauseIcon /> : <PlayIcon />}
                      </IconButton>
                      <IconButton
                        color="info"
                        onClick={() => handleOpenDialog(campaign)}
                      >
                        <EditIcon />
                      </IconButton>
                      <IconButton
                        color="error"
                        onClick={() => handleDelete(campaign.id)}
                      >
                        <DeleteIcon />
                      </IconButton>
                    </TableCell>
                  </TableRow>
                ))}
                {campaigns.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={7} sx={{ textAlign: 'center', py: 4 }}>
                      <Typography variant="body2" color="text.secondary">
                        No campaigns found. Create your first campaign to get started.
                      </Typography>
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </TableContainer>
        </CardContent>
      </Card>

      <Dialog open={dialogOpen} onClose={handleCloseDialog} maxWidth="md" fullWidth>
        <DialogTitle>
          {selectedCampaign ? 'Edit Campaign' : 'Create New Campaign'}
        </DialogTitle>
        <DialogContent>
          <Grid container spacing={2} sx={{ mt: 1 }}>
            <Grid item xs={12} md={6}>
              <TextField
                fullWidth
                label="Campaign Name"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                required
              />
            </Grid>
            <Grid item xs={12} md={6}>
              <FormControl fullWidth>
                <InputLabel>Bot</InputLabel>
                <Select
                  value={formData.botId}
                  onChange={(e) => setFormData({ ...formData, botId: e.target.value })}
                  required
                >
                  {bots.map((bot) => (
                    <MenuItem key={bot.id} value={bot.id}>
                      {bot.name}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12}>
              <TextField
                fullWidth
                label="Description"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                multiline
                rows={2}
              />
            </Grid>
            <Grid item xs={12} md={6}>
              <TextField
                fullWidth
                label="Contact List"
                value={formData.contactList}
                onChange={(e) => setFormData({ ...formData, contactList: e.target.value })}
                placeholder="Upload CSV or enter contact info"
              />
            </Grid>
            <Grid item xs={12} md={6}>
              <FormControl fullWidth>
                <InputLabel>Status</InputLabel>
                <Select
                  value={formData.status}
                  onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                >
                  <MenuItem value="active">Active</MenuItem>
                  <MenuItem value="paused">Paused</MenuItem>
                  <MenuItem value="completed">Completed</MenuItem>
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12} md={6}>
              <TextField
                fullWidth
                label="Max Concurrent Calls"
                type="number"
                value={formData.settings.maxConcurrentCalls}
                onChange={(e) => setFormData({
                  ...formData,
                  settings: { ...formData.settings, maxConcurrentCalls: parseInt(e.target.value) }
                })}
              />
            </Grid>
            <Grid item xs={12} md={6}>
              <TextField
                fullWidth
                label="Call Interval (seconds)"
                type="number"
                value={formData.settings.callInterval}
                onChange={(e) => setFormData({
                  ...formData,
                  settings: { ...formData.settings, callInterval: parseInt(e.target.value) }
                })}
              />
            </Grid>
            <Grid item xs={12}>
              <FormControlLabel
                control={
                  <Switch
                    checked={formData.schedule.enabled}
                    onChange={(e) => setFormData({
                      ...formData,
                      schedule: { ...formData.schedule, enabled: e.target.checked }
                    })}
                  />
                }
                label="Enable Scheduling"
              />
            </Grid>
            {formData.schedule.enabled && (
              <>
                <Grid item xs={12} md={4}>
                  <TextField
                    fullWidth
                    label="Start Time"
                    type="time"
                    value={formData.schedule.startTime}
                    onChange={(e) => setFormData({
                      ...formData,
                      schedule: { ...formData.schedule, startTime: e.target.value }
                    })}
                    InputLabelProps={{ shrink: true }}
                  />
                </Grid>
                <Grid item xs={12} md={4}>
                  <TextField
                    fullWidth
                    label="End Time"
                    type="time"
                    value={formData.schedule.endTime}
                    onChange={(e) => setFormData({
                      ...formData,
                      schedule: { ...formData.schedule, endTime: e.target.value }
                    })}
                    InputLabelProps={{ shrink: true }}
                  />
                </Grid>
                <Grid item xs={12} md={4}>
                  <TextField
                    fullWidth
                    label="Timezone"
                    value={formData.schedule.timezone}
                    onChange={(e) => setFormData({
                      ...formData,
                      schedule: { ...formData.schedule, timezone: e.target.value }
                    })}
                  />
                </Grid>
              </>
            )}
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={handleCloseDialog}>Cancel</Button>
          <Button onClick={handleSubmit} variant="contained">
            {selectedCampaign ? 'Update' : 'Create'}
          </Button>
        </DialogActions>
      </Dialog>

      <Snackbar
        open={snackbar.open}
        autoHideDuration={6000}
        onClose={handleCloseSnackbar}
      >
        <Alert onClose={handleCloseSnackbar} severity={snackbar.severity}>
          {snackbar.message}
        </Alert>
      </Snackbar>
    </Box>
  );
};

export default CampaignManagement;
