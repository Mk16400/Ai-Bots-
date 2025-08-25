import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Container,
  Box,
  Typography,
  Button,
  TextField,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Switch,
  FormControlLabel,
  Grid,
  Card,
  CardContent,
  Alert,
  Snackbar,
  CircularProgress,
  Divider,
  Chip
} from '@mui/material';
import { ArrowBack as ArrowBackIcon, Save as SaveIcon } from '@mui/icons-material';
import { collection, doc, getDoc, updateDoc } from 'firebase/firestore';
import { db } from '../config/firebase';
import { apiService } from '../services/apiService';

const EditBot = () => {
  const navigate = useNavigate();
  const { id } = useParams();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [bot, setBot] = useState(null);
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    voice: 'en-US-Wavenet-D',
    language: 'en-US',
    script: '',
    isActive: false,
    intents: [],
    assignedAgent: null,
    campaign: null,
    settings: {
      autoAnswer: false,
      transferOnTimeout: true,
      timeoutDuration: 30000,
      maxConcurrentCalls: 1
    }
  });
  const [voices] = useState([
    { name: 'en-US-Wavenet-D', languageCode: 'en-US', description: 'US English Female (Premium)' },
    { name: 'en-US-Wavenet-A', languageCode: 'en-US', description: 'US English Male (Premium)' },
    { name: 'en-US-Standard-A', languageCode: 'en-US', description: 'US English Female' },
    { name: 'en-US-Standard-B', languageCode: 'en-US', description: 'US English Male' },
    { name: 'en-GB-Wavenet-A', languageCode: 'en-GB', description: 'UK English Female (Premium)' },
    { name: 'en-GB-Standard-A', languageCode: 'en-GB', description: 'UK English Female' },
    { name: 'es-US-Wavenet-A', languageCode: 'es-US', description: 'Spanish Female (Premium)' },
    { name: 'fr-CA-Wavenet-A', languageCode: 'fr-CA', description: 'French Canadian Female (Premium)' }
  ]);
  const [languages] = useState([
    { code: 'en-US', name: 'English (US)' },
    { code: 'en-GB', name: 'English (UK)' },
    { code: 'es-US', name: 'Spanish (US)' },
    { code: 'fr-CA', name: 'French (Canada)' },
    { code: 'de-DE', name: 'German' },
    { code: 'it-IT', name: 'Italian' }
  ]);
  const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'success' });
  const [agents, setAgents] = useState([]);
  const [campaigns, setCampaigns] = useState([]);

  useEffect(() => {
    if (id) {
      fetchBot();
      fetchAgentsAndCampaigns();
    }
  }, [id]);

  const fetchBot = async () => {
    try {
      setLoading(true);
      // Try API first, then Firebase as fallback
      try {
        const response = await apiService.getBot(id);
        if (response.data.success && response.data.bot) {
          const botData = response.data.bot;
          setBot(botData);
          setFormData({
            name: botData.name || '',
            description: botData.description || '',
            voice: botData.voice || 'en-US-Wavenet-D',
            language: botData.language || 'en-US',
            script: botData.script || '',
            isActive: botData.isActive || false,
            intents: botData.intents || [],
            assignedAgent: botData.assignedAgent || null,
            campaign: botData.campaign || null,
            settings: botData.settings || {
              autoAnswer: false,
              transferOnTimeout: true,
              timeoutDuration: 30000,
              maxConcurrentCalls: 1
            }
          });
          return;
        }
      } catch (apiError) {
        console.warn('API fetch failed, trying Firebase:', apiError);
      }

      // Fallback to Firebase
      const docRef = doc(db, 'bots', id);
      const docSnap = await getDoc(docRef);
      
      if (docSnap.exists()) {
        const botData = { id: docSnap.id, ...docSnap.data() };
        setBot(botData);
        setFormData({
          name: botData.name || '',
          description: botData.description || '',
          voice: botData.voice || 'en-US-Wavenet-D',
          language: botData.language || 'en-US',
          script: botData.script || '',
          isActive: botData.isActive || false,
          intents: botData.intents || [],
          assignedAgent: botData.assignedAgent || null,
          campaign: botData.campaign || null,
          settings: botData.settings || {
            autoAnswer: false,
            transferOnTimeout: true,
            timeoutDuration: 30000,
            maxConcurrentCalls: 1
          }
        });
      } else {
        showSnackbar('Bot not found', 'error');
        navigate('/bots');
      }
    } catch (error) {
      console.error('Error fetching bot:', error);
      showSnackbar('Error loading bot data', 'error');
      navigate('/bots');
    } finally {
      setLoading(false);
    }
  };

  const fetchAgentsAndCampaigns = async () => {
    try {
      const [agentsRes, campaignsRes] = await Promise.all([
        apiService.getAvailableAgents(),
        apiService.getAvailableCampaigns()
      ]);
      setAgents(agentsRes.data.agents || []);
      setCampaigns(campaignsRes.data.campaigns || []);
    } catch (error) {
      console.warn('Could not fetch agents/campaigns:', error);
    }
  };

  const showSnackbar = (message, severity = 'success') => {
    setSnackbar({ open: true, message, severity });
  };

  const handleCloseSnackbar = () => {
    setSnackbar({ ...snackbar, open: false });
  };

  const handleFormChange = (field, value) => {
    if (field.includes('.')) {
      const [parent, child] = field.split('.');
      setFormData(prev => ({
        ...prev,
        [parent]: {
          ...prev[parent],
          [child]: value
        }
      }));
    } else {
      setFormData({ ...formData, [field]: value });
    }
  };

  const handleSaveBot = async () => {
    if (!formData.name.trim()) {
      showSnackbar('Bot name is required', 'error');
      return;
    }

    setSaving(true);
    try {
      const updateData = {
        ...formData,
        updatedAt: new Date().toISOString()
      };

      // Try API first
      try {
        const response = await apiService.updateBot(id, updateData);
        if (response.data.success) {
          showSnackbar('Bot updated successfully!');
          setTimeout(() => {
            navigate('/bots');
          }, 2000);
          return;
        }
      } catch (apiError) {
        console.warn('API update failed, trying Firebase:', apiError);
      }

      // Fallback to Firebase
      await updateDoc(doc(db, 'bots', id), updateData);
      showSnackbar('Bot updated successfully!');
      setTimeout(() => {
        navigate('/bots');
      }, 2000);
    } catch (error) {
      console.error('Error updating bot:', error);
      showSnackbar('Error updating bot', 'error');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <Container maxWidth="lg" sx={{ mt: 4, mb: 4 }}>
        <Box display="flex" justifyContent="center" alignItems="center" minHeight="400px">
          <CircularProgress size={60} />
          <Typography variant="h6" sx={{ ml: 2 }}>Loading bot data...</Typography>
        </Box>
      </Container>
    );
  }

  if (!bot) {
    return (
      <Container maxWidth="lg" sx={{ mt: 4, mb: 4 }}>
        <Alert severity="error">Bot not found</Alert>
      </Container>
    );
  }

  return (
    <Container maxWidth="lg" sx={{ mt: 4, mb: 4 }}>
      <Box display="flex" alignItems="center" mb={3}>
        <Button
          startIcon={<ArrowBackIcon />}
          onClick={() => navigate('/bots')}
          sx={{ mr: 2 }}
        >
          Back to Bots
        </Button>
        <Typography variant="h4" component="h1">
          Edit Bot: {bot.name}
        </Typography>
        <Chip 
          label={bot.isActive ? 'Active' : 'Inactive'} 
          color={bot.isActive ? 'success' : 'default'} 
          sx={{ ml: 2 }}
        />
      </Box>

      <Grid container spacing={3}>
        {/* Basic Information */}
        <Grid item xs={12} md={8}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Basic Information
              </Typography>
              <Grid container spacing={3}>
                <Grid item xs={12}>
                  <TextField
                    fullWidth
                    label="Bot Name"
                    value={formData.name}
                    onChange={(e) => handleFormChange('name', e.target.value)}
                    required
                    error={!formData.name.trim()}
                    helperText={!formData.name.trim() ? 'Bot name is required' : ''}
                  />
                </Grid>

                <Grid item xs={12}>
                  <TextField
                    fullWidth
                    label="Description"
                    value={formData.description}
                    onChange={(e) => handleFormChange('description', e.target.value)}
                    multiline
                    rows={3}
                    placeholder="Describe what this bot does..."
                  />
                </Grid>

                <Grid item xs={12} sm={6}>
                  <FormControl fullWidth>
                    <InputLabel>Voice</InputLabel>
                    <Select
                      value={formData.voice}
                      onChange={(e) => handleFormChange('voice', e.target.value)}
                      label="Voice"
                    >
                      {voices.map((voice) => (
                        <MenuItem key={voice.name} value={voice.name}>
                          {voice.description}
                        </MenuItem>
                      ))}
                    </Select>
                  </FormControl>
                </Grid>

                <Grid item xs={12} sm={6}>
                  <FormControl fullWidth>
                    <InputLabel>Language</InputLabel>
                    <Select
                      value={formData.language}
                      onChange={(e) => handleFormChange('language', e.target.value)}
                      label="Language"
                    >
                      {languages.map((lang) => (
                        <MenuItem key={lang.code} value={lang.code}>
                          {lang.name}
                        </MenuItem>
                      ))}
                    </Select>
                  </FormControl>
                </Grid>

                <Grid item xs={12}>
                  <TextField
                    fullWidth
                    label="Bot Script"
                    value={formData.script}
                    onChange={(e) => handleFormChange('script', e.target.value)}
                    multiline
                    rows={4}
                    placeholder="Enter the script that the bot will use..."
                    helperText="This is what your bot will say to callers"
                  />
                </Grid>
              </Grid>
            </CardContent>
          </Card>
        </Grid>

        {/* Assignment & Settings */}
        <Grid item xs={12} md={4}>
          <Card sx={{ mb: 2 }}>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Assignment
              </Typography>
              <Grid container spacing={2}>
                <Grid item xs={12}>
                  <FormControl fullWidth>
                    <InputLabel>Assigned Agent</InputLabel>
                    <Select
                      value={formData.assignedAgent || ''}
                      onChange={(e) => handleFormChange('assignedAgent', e.target.value)}
                      label="Assigned Agent"
                    >
                      <MenuItem value="">None</MenuItem>
                      {agents.map((agent) => (
                        <MenuItem key={agent.id} value={agent.id}>
                          {agent.id} - {agent.name}
                        </MenuItem>
                      ))}
                    </Select>
                  </FormControl>
                </Grid>

                <Grid item xs={12}>
                  <FormControl fullWidth>
                    <InputLabel>Campaign</InputLabel>
                    <Select
                      value={formData.campaign || ''}
                      onChange={(e) => handleFormChange('campaign', e.target.value)}
                      label="Campaign"
                    >
                      <MenuItem value="">None</MenuItem>
                      {campaigns.map((campaign) => (
                        <MenuItem key={campaign.id} value={campaign.id}>
                          {campaign.id} - {campaign.name}
                        </MenuItem>
                      ))}
                    </Select>
                  </FormControl>
                </Grid>
              </Grid>
            </CardContent>
          </Card>

          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Settings
              </Typography>
              <Grid container spacing={2}>
                <Grid item xs={12}>
                  <FormControlLabel
                    control={
                      <Switch
                        checked={formData.isActive}
                        onChange={(e) => handleFormChange('isActive', e.target.checked)}
                      />
                    }
                    label="Active (Bot is ready to handle calls)"
                  />
                </Grid>

                <Grid item xs={12}>
                  <FormControlLabel
                    control={
                      <Switch
                        checked={formData.settings.autoAnswer}
                        onChange={(e) => handleFormChange('settings.autoAnswer', e.target.checked)}
                      />
                    }
                    label="Auto Answer Calls"
                  />
                </Grid>

                <Grid item xs={12}>
                  <FormControlLabel
                    control={
                      <Switch
                        checked={formData.settings.transferOnTimeout}
                        onChange={(e) => handleFormChange('settings.transferOnTimeout', e.target.checked)}
                      />
                    }
                    label="Transfer on Timeout"
                  />
                </Grid>

                <Grid item xs={12}>
                  <TextField
                    fullWidth
                    label="Timeout Duration (ms)"
                    type="number"
                    value={formData.settings.timeoutDuration}
                    onChange={(e) => handleFormChange('settings.timeoutDuration', parseInt(e.target.value))}
                    helperText="Time before transferring call to agent"
                  />
                </Grid>

                <Grid item xs={12}>
                  <TextField
                    fullWidth
                    label="Max Concurrent Calls"
                    type="number"
                    value={formData.settings.maxConcurrentCalls}
                    onChange={(e) => handleFormChange('settings.maxConcurrentCalls', parseInt(e.target.value))}
                    helperText="Maximum simultaneous calls this bot can handle"
                  />
                </Grid>
              </Grid>
            </CardContent>
          </Card>
        </Grid>

        {/* Action Buttons */}
        <Grid item xs={12}>
          <Divider sx={{ my: 2 }} />
          <Box display="flex" gap={2} justifyContent="flex-end">
            <Button
              variant="outlined"
              onClick={() => navigate('/bots')}
              disabled={saving}
            >
              Cancel
            </Button>
            <Button
              variant="contained"
              startIcon={saving ? <CircularProgress size={20} /> : <SaveIcon />}
              onClick={handleSaveBot}
              disabled={saving || !formData.name.trim()}
            >
              {saving ? 'Saving...' : 'Save Changes'}
            </Button>
          </Box>
        </Grid>
      </Grid>

      <Snackbar
        open={snackbar.open}
        autoHideDuration={6000}
        onClose={handleCloseSnackbar}
      >
        <Alert onClose={handleCloseSnackbar} severity={snackbar.severity}>
          {snackbar.message}
        </Alert>
      </Snackbar>
    </Container>
  );
};

export default EditBot;
