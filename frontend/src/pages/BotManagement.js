import React, { useState, useEffect } from 'react';
import {
  Container,
  Typography,
  Button,
  Grid,
  Card,
  CardContent,
  CardActions,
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
  Box,
  IconButton,
  Tooltip,
  Chip,
  Alert,
  Snackbar,
  Tabs,
  Tab,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  Badge,
  Slider
} from '@mui/material';
import {
  Add as AddIcon,
  Edit as EditIcon,
  Delete as DeleteIcon,
  PlayArrow as PlayIcon,
  Stop as StopIcon,
  Settings as SettingsIcon,
  Mic as MicIcon,
  RecordVoiceOver as VoiceIcon,
  CallEnd as EndCallIcon,
  Visibility as ViewIcon
} from '@mui/icons-material';
import { collection, getDocs, doc, deleteDoc, updateDoc, addDoc } from 'firebase/firestore';
import { db } from '../config/firebase';
import botService from '../services/botService';
import firebaseBotService from '../services/firebaseBotService';
import BotSessionMonitor from '../components/BotSessionMonitor';

const BotManagement = () => {
  const [bots, setBots] = useState([]);
  const [loading, setLoading] = useState(true);
  const [openDialog, setOpenDialog] = useState(false);
  const [selectedBot, setSelectedBot] = useState(null);
  const [activeSessions, setActiveSessions] = useState([]);
  const [currentTab, setCurrentTab] = useState(0);
  const [openSessionsDialog, setOpenSessionsDialog] = useState(false);
  const [selectedSession, setSelectedSession] = useState(null);
  const [sessionMonitorOpen, setSessionMonitorOpen] = useState(false);
  const [monitoringSessionId, setMonitoringSessionId] = useState(null);
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    voice: 'en-US-Standard-A',
    language: 'en-US',
    script: '',
    isActive: false,
    intents: [],
    assignedAgent: null,
    campaign: null,
    // Enhanced bot session settings
    speakingRate: 0.9,
    pitch: 0.0,
    volumeGainDb: 2.0,
    speechSettings: {
      pauseBetweenSentences: 500,
      enableSTT: true,
      sttConfidenceThreshold: 0.7
    }
  });
  // Working Google Cloud voices (matching the ones in Quick Assign)
  const [voices] = useState([
    { name: "en-US-Standard-A", gender: "FEMALE", languageCode: "en-US", description: "US English - Standard A (Female)" },
    { name: "en-US-Standard-B", gender: "MALE", languageCode: "en-US", description: "US English - Standard B (Male)" },
    { name: "en-US-Standard-C", gender: "FEMALE", languageCode: "en-US", description: "US English - Standard C (Female)" },
    { name: "en-US-Standard-D", gender: "MALE", languageCode: "en-US", description: "US English - Standard D (Male)" },
    { name: "en-US-Neural2-A", gender: "FEMALE", languageCode: "en-US", description: "US English - Neural2 A (Female)" },
    { name: "en-US-Neural2-C", gender: "FEMALE", languageCode: "en-US", description: "US English - Neural2 C (Female)" },
    { name: "en-US-Neural2-D", gender: "MALE", languageCode: "en-US", description: "US English - Neural2 D (Male)" },
    { name: "en-US-Neural2-E", gender: "FEMALE", languageCode: "en-US", description: "US English - Neural2 E (Female)" },
    { name: "en-US-Neural2-F", gender: "FEMALE", languageCode: "en-US", description: "US English - Neural2 F (Female)" },
    { name: "en-US-Neural2-G", gender: "FEMALE", languageCode: "en-US", description: "US English - Neural2 G (Female)" },
    { name: "en-US-Neural2-H", gender: "FEMALE", languageCode: "en-US", description: "US English - Neural2 H (Female)" },
    { name: "en-US-Neural2-I", gender: "MALE", languageCode: "en-US", description: "US English - Neural2 I (Male)" },
    { name: "en-US-Neural2-J", gender: "MALE", languageCode: "en-US", description: "US English - Neural2 J (Male)" }
  ]);
  const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'success' });

  useEffect(() => {
    fetchBots();
    fetchActiveSessions();
  }, []);

  // Auto-refresh active sessions every 30 seconds
  useEffect(() => {
    const interval = setInterval(() => {
      fetchActiveSessions();
    }, 30000);
    
    return () => clearInterval(interval);
  }, []);

const fetchBots = async () => {
    try {
      // Try Firebase service first, fallback to direct Firestore
      let botsData;
      try {
        botsData = await firebaseBotService.getAllBots();
      } catch (firebaseError) {
        console.warn('Firebase service failed, falling back to direct Firestore:', firebaseError);
        const querySnapshot = await getDocs(collection(db, 'bots'));
        botsData = querySnapshot.docs.map(doc => ({ ...doc.data(), id: doc.id }));
      }
      setBots(botsData);
    } catch (error) {
      console.error('Error fetching bots:', error);
      showSnackbar('Error fetching bots', 'error');
    } finally {
      setLoading(false);
    }
  };
  
  const fetchActiveSessions = async () => {
    try {
      // Try both services for active sessions
      let sessions = [];
      
      try {
        // Try Firebase service first
        sessions = await firebaseBotService.getActiveSessions();
      } catch (firebaseError) {
        console.warn('Firebase active sessions failed, trying bot service:', firebaseError);
        try {
          sessions = await botService.getActiveSessions();
        } catch (botServiceError) {
          console.warn('Bot service active sessions also failed:', botServiceError);
        }
      }
      
      setActiveSessions(sessions || []);
    } catch (error) {
      console.error('Error fetching active sessions:', error);
      // Don't show error snackbar for failed session fetch as it's not critical
    }
  };

  const showSnackbar = (message, severity = 'success') => {
    setSnackbar({ open: true, message, severity });
  };

  const handleCloseSnackbar = () => {
    setSnackbar({ ...snackbar, open: false });
  };

  const handleCreateBot = () => {
    setSelectedBot(null);
    setFormData({
      name: '',
      description: '',
      voice: 'en-US-Standard-A',
      language: 'en-US',
      script: '',
      isActive: false,
      intents: [],
      assignedAgent: null,
      campaign: null,
      speakingRate: 0.9,
      pitch: 0.0,
      volumeGainDb: 2.0,
      speechSettings: {
        pauseBetweenSentences: 500,
        enableSTT: true,
        sttConfidenceThreshold: 0.7
      }
    });
    setOpenDialog(true);
  };

  const handleEditBot = (bot) => {
    setSelectedBot(bot);
    setFormData({
      name: bot.name || '',
      description: bot.description || '',
      voice: bot.voice || 'en-US-Standard-A',
      language: bot.language || 'en-US',
      script: typeof bot.script === 'object' && bot.script.steps ? 
        bot.script.steps.map(step => step.message).join('\n') : 
        (bot.script || ''),
      isActive: bot.isActive || false,
      intents: bot.intents || [],
      assignedAgent: bot.assignedAgent || null,
      campaign: bot.campaign || null,
      speakingRate: bot.speakingRate || 0.9,
      pitch: bot.pitch || 0.0,
      volumeGainDb: bot.volumeGainDb || 2.0,
      speechSettings: bot.speechSettings || {
        pauseBetweenSentences: 500,
        enableSTT: true,
        sttConfidenceThreshold: 0.7
      }
    });
    setOpenDialog(true);
  };

  const handleDeleteBot = async (botId) => {
    if (window.confirm('Are you sure you want to delete this bot?')) {
      try {
        await deleteDoc(doc(db, 'bots', botId));
        fetchBots();
        showSnackbar('Bot deleted successfully');
      } catch (error) {
        console.error('Error deleting bot:', error);
        showSnackbar('Error deleting bot', 'error');
      }
    }
  };

  const handleToggleBot = async (botId, isActive) => {
    try {
      await updateDoc(doc(db, 'bots', botId), { isActive: !isActive });
      fetchBots();
      showSnackbar(`Bot ${!isActive ? 'activated' : 'deactivated'} successfully`);
    } catch (error) {
      console.error('Error toggling bot:', error);
      showSnackbar('Error updating bot status', 'error');
    }
  };

  const handleSaveBot = async () => {
    try {
      if (selectedBot) {
        // Try Firebase service first, fallback to direct Firestore
        try {
          await firebaseBotService.updateBot(selectedBot.id, formData);
        } catch (firebaseError) {
          console.warn('Firebase update failed, using direct Firestore:', firebaseError);
          await updateDoc(doc(db, 'bots', selectedBot.id), formData);
        }
        showSnackbar('Bot updated successfully');
      } else {
        // Try Firebase service first, fallback to direct Firestore
        try {
          await firebaseBotService.createBot(formData);
        } catch (firebaseError) {
          console.warn('Firebase create failed, using direct Firestore:', firebaseError);
          await addDoc(collection(db, 'bots'), {
            ...formData,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
          });
        }
        showSnackbar('Bot created successfully');
      }
      setOpenDialog(false);
      fetchBots();
    } catch (error) {
      console.error('Error saving bot:', error);
      showSnackbar('Error saving bot', 'error');
    }
  };

  const handleFormChange = (field, value) => {
    if (field.includes('.')) {
      // Handle nested fields like 'speechSettings.enableSTT'
      const [parent, child] = field.split('.');
      setFormData({
        ...formData,
        [parent]: {
          ...formData[parent],
          [child]: value
        }
      });
    } else {
      setFormData({ ...formData, [field]: value });
    }
  };

  const handleSessionsView = () => {
    setOpenSessionsDialog(true);
  };

  const handleEndSession = async (sessionId) => {
    try {
      await botService.endSession(sessionId);
      showSnackbar('Session ended successfully');
      fetchActiveSessions();
    } catch (error) {
      console.error('Error ending session:', error);
      showSnackbar('Error ending session', 'error');
    }
  };

  const handleViewSessionDetails = async (sessionId) => {
    try {
      const session = await botService.getSessionDetails(sessionId);
      setSelectedSession(session);
    } catch (error) {
      console.error('Error fetching session details:', error);
      showSnackbar('Error fetching session details', 'error');
    }
  };

  const handleOpenSessionMonitor = (sessionId) => {
    setMonitoringSessionId(sessionId);
    setSessionMonitorOpen(true);
  };

  const handleCloseSessionMonitor = () => {
    setSessionMonitorOpen(false);
    setMonitoringSessionId(null);
    fetchActiveSessions(); // Refresh sessions after closing monitor
  };

  if (loading) {
    return (
      <Container maxWidth="lg" sx={{ mt: 4, mb: 4 }}>
        <Typography variant="h4">Loading bots...</Typography>
      </Container>
    );
  }

  return (
    <Container maxWidth="lg" sx={{ mt: 4, mb: 4 }}>
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
        <Typography variant="h4" component="h1">
          Bot Management
        </Typography>
        <Box>
          <Badge badgeContent={activeSessions.length} color="error" sx={{ mr: 2 }}>
            <Button
              variant="outlined"
              startIcon={<VoiceIcon />}
              onClick={handleSessionsView}
            >
              Active Sessions
            </Button>
          </Badge>
          <Button
            variant="contained"
            startIcon={<AddIcon />}
            onClick={handleCreateBot}
          >
            Create New Bot
          </Button>
        </Box>
      </Box>

      <Tabs value={currentTab} onChange={(e, newValue) => setCurrentTab(newValue)} sx={{ mb: 2 }}>
        <Tab label="Bot Library" />
        <Tab label="Active Sessions" />
        <Tab label="Analytics" />
      </Tabs>

      {/* Tab Content */}
      {currentTab === 0 && (
        <Grid container spacing={3}>
          {bots.map((bot) => {
            const botActiveSessions = activeSessions.filter(session => session.botId === bot.id);
            return (
              <Grid item xs={12} sm={6} md={4} key={bot.id}>
                <Card>
                  <CardContent>
                    <Box display="flex" justifyContent="space-between" alignItems="flex-start" mb={2}>
                      <Typography variant="h6" component="h2">
                        {bot.name}
                      </Typography>
                      <Box>
                      {botActiveSessions.length > 0 && (
                          <Chip
                            label={`${botActiveSessions.length} sessions`}
                            color="primary"
                            size="small"
                            icon={<VoiceIcon />}
                            sx={{ mr: 1 }}
                          />
                        )}
                        <Chip
                          label={bot.isActive ? 'Active' : 'Inactive'}
                          color={bot.isActive ? 'success' : 'default'}
                          size="small"
                        />
                      </Box>
                    </Box>
                    <Typography variant="body2" color="text.secondary" gutterBottom>
                      {bot.description}
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      Voice: {bot.voice}
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      Language: {bot.language}
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      Script Steps: {bot.script?.steps?.length || 'Simple'}
                    </Typography>
                  </CardContent>
                  <CardActions>
                    <Tooltip title={bot.isActive ? 'Deactivate' : 'Activate'}>
                      <IconButton
                        color={bot.isActive ? 'error' : 'success'}
                        onClick={() => handleToggleBot(bot.id, bot.isActive)}
                      >
                        {bot.isActive ? <StopIcon /> : <PlayIcon />}
                      </IconButton>
                    </Tooltip>
                    <Tooltip title="Edit">
                      <IconButton color="primary" onClick={() => handleEditBot(bot)}>
                        <EditIcon />
                      </IconButton>
                    </Tooltip>
                    <Tooltip title="Settings">
                      <IconButton color="default">
                        <SettingsIcon />
                      </IconButton>
                    </Tooltip>
                    <Tooltip title="Delete">
                      <IconButton color="error" onClick={() => handleDeleteBot(bot.id)}>
                        <DeleteIcon />
                      </IconButton>
                    </Tooltip>
                  </CardActions>
                </Card>
              </Grid>
            )}
          )}
        </Grid>
      )}

      {/* Active Sessions Tab */}
      {currentTab === 1 && (
        <TableContainer component={Paper}>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>Session ID</TableCell>
                <TableCell>Bot Name</TableCell>
                <TableCell>Agent ID</TableCell>
                <TableCell>Status</TableCell>
                <TableCell>Start Time</TableCell>
                <TableCell>Duration</TableCell>
                <TableCell>Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {activeSessions.map((session) => {
                const bot = bots.find(b => b.id === session.botId);
                const duration = new Date().getTime() - new Date(session.startTime).getTime();
                const durationMinutes = Math.floor(duration / 60000);
                
                return (
                  <TableRow key={session.sessionId}>
                    <TableCell>{session.sessionId}</TableCell>
                    <TableCell>{bot?.name || 'Unknown Bot'}</TableCell>
                    <TableCell>{session.agentId}</TableCell>
                    <TableCell>
                      <Chip
                        label={session.status}
                        color={session.status === 'active' ? 'success' : 'default'}
                        size="small"
                      />
                    </TableCell>
                    <TableCell>
                      {new Date(session.startTime).toLocaleString()}
                    </TableCell>
                    <TableCell>{durationMinutes}m</TableCell>
                    <TableCell>
                      <Tooltip title="Monitor Session">
                        <IconButton
                          color="primary"
                          onClick={() => handleOpenSessionMonitor(session.sessionId)}
                        >
                          <ViewIcon />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title="End Session">
                        <IconButton
                          color="error"
                          onClick={() => handleEndSession(session.sessionId)}
                        >
                          <EndCallIcon />
                        </IconButton>
                      </Tooltip>
                    </TableCell>
                  </TableRow>
                )}
              )}
              {activeSessions.length === 0 && (
                <TableRow>
                  <TableCell colSpan={7} align="center">
                    No active bot sessions
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </TableContainer>
      )}

      {/* Analytics Tab */}
      {currentTab === 2 && (
        <Box>
          <Typography variant="h6" gutterBottom>
            Bot Performance Analytics
          </Typography>
          <Typography variant="body1" color="text.secondary">
            Analytics features coming soon...
          </Typography>
        </Box>
      )}

      {/* Create/Edit Bot Dialog */}
      <Dialog open={openDialog} onClose={() => setOpenDialog(false)} maxWidth="md" fullWidth>
        <DialogTitle>
          {selectedBot ? 'Edit Bot' : 'Create New Bot'}
        </DialogTitle>
        <DialogContent>
          <Grid container spacing={2} sx={{ mt: 1 }}>
            <Grid item xs={12}>
              <TextField
                fullWidth
                label="Bot Name"
                value={formData.name}
                onChange={(e) => handleFormChange('name', e.target.value)}
                required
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
                      {voice.name} ({voice.languageCode})
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                label="Language"
                value={formData.language}
                onChange={(e) => handleFormChange('language', e.target.value)}
                required
              />
            </Grid>
            <Grid item xs={12}>
              <TextField
                fullWidth
                label="Bot Script"
                value={formData.script}
                onChange={(e) => handleFormChange('script', e.target.value)}
                multiline
                rows={4}
                placeholder="Hello! How can I help you today?\nWhat can I assist you with today?\nI can help you with your inquiry."
                helperText="Enter the bot's conversation script for speaking sessions, one line per prompt"
              />
            </Grid>
            
            {/* Enhanced Speech Settings */}
            <Grid item xs={12}>
              <Typography variant="h6" gutterBottom>
                Speech Configuration
              </Typography>
            </Grid>
            <Grid item xs={12} sm={4}>
              <Box>
                <Typography gutterBottom>Speaking Rate: {formData.speakingRate}</Typography>
                <Slider
                  value={formData.speakingRate}
                  onChange={(e, value) => handleFormChange('speakingRate', value)}
                  min={0.25}
                  max={4.0}
                  step={0.1}
                  marks={[
                    { value: 0.25, label: '0.25x' },
                    { value: 1.0, label: '1.0x' },
                    { value: 4.0, label: '4.0x' }
                  ]}
                />
              </Box>
            </Grid>
            <Grid item xs={12} sm={4}>
              <Box>
                <Typography gutterBottom>Pitch: {formData.pitch}</Typography>
                <Slider
                  value={formData.pitch}
                  onChange={(e, value) => handleFormChange('pitch', value)}
                  min={-20.0}
                  max={20.0}
                  step={0.5}
                  marks={[
                    { value: -20, label: '-20' },
                    { value: 0, label: '0' },
                    { value: 20, label: '+20' }
                  ]}
                />
              </Box>
            </Grid>
            <Grid item xs={12} sm={4}>
              <Box>
                <Typography gutterBottom>Volume: {formData.volumeGainDb} dB</Typography>
                <Slider
                  value={formData.volumeGainDb}
                  onChange={(e, value) => handleFormChange('volumeGainDb', value)}
                  min={-96.0}
                  max={16.0}
                  step={0.5}
                  marks={[
                    { value: -96, label: '-96dB' },
                    { value: 0, label: '0dB' },
                    { value: 16, label: '+16dB' }
                  ]}
                />
              </Box>
            </Grid>
            
            {/* Session Settings */}
            <Grid item xs={12}>
              <Typography variant="h6" gutterBottom>
                Session Settings
              </Typography>
            </Grid>
            <Grid item xs={12} sm={6}>
              <FormControlLabel
                control={
                  <Switch
                    checked={formData.speechSettings.enableSTT}
                    onChange={(e) => handleFormChange('speechSettings.enableSTT', e.target.checked)}
                  />
                }
                label="Enable Speech-to-Text (STT)"
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                type="number"
                label="STT Confidence Threshold"
                value={formData.speechSettings.sttConfidenceThreshold}
                onChange={(e) => handleFormChange('speechSettings.sttConfidenceThreshold', parseFloat(e.target.value))}
                inputProps={{ min: 0.1, max: 1.0, step: 0.1 }}
                disabled={!formData.speechSettings.enableSTT}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                type="number"
                label="Pause Between Sentences (ms)"
                value={formData.speechSettings.pauseBetweenSentences}
                onChange={(e) => handleFormChange('speechSettings.pauseBetweenSentences', parseInt(e.target.value))}
                inputProps={{ min: 100, max: 5000, step: 100 }}
              />
            </Grid>
            <Grid item xs={12}>
              <FormControlLabel
                control={
                  <Switch
                    checked={formData.isActive}
                    onChange={(e) => handleFormChange('isActive', e.target.checked)}
                  />
                }
                label="Active"
              />
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpenDialog(false)}>Cancel</Button>
          <Button onClick={handleSaveBot} variant="contained">
            {selectedBot ? 'Update' : 'Create'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Active Sessions Dialog */}
      <Dialog 
        open={openSessionsDialog} 
        onClose={() => setOpenSessionsDialog(false)} 
        maxWidth="lg" 
        fullWidth
      >
        <DialogTitle>
          Active Bot Sessions
          <Badge badgeContent={activeSessions.length} color="primary" sx={{ ml: 2 }}>
            <VoiceIcon />
          </Badge>
        </DialogTitle>
        <DialogContent>
          <TableContainer>
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell>Session ID</TableCell>
                  <TableCell>Bot</TableCell>
                  <TableCell>Agent</TableCell>
                  <TableCell>Status</TableCell>
                  <TableCell>Duration</TableCell>
                  <TableCell>Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {activeSessions.map((session) => {
                  const bot = bots.find(b => b.id === session.botId);
                  const duration = new Date().getTime() - new Date(session.startTime).getTime();
                  const durationMinutes = Math.floor(duration / 60000);
                  
                  return (
                    <TableRow key={session.sessionId}>
                      <TableCell>
                        <Typography variant="caption">
                          {session.sessionId}
                        </Typography>
                      </TableCell>
                      <TableCell>{bot?.name || 'Unknown'}</TableCell>
                      <TableCell>{session.agentId}</TableCell>
                      <TableCell>
                        <Chip
                          label={session.status}
                          color={session.status === 'active' ? 'success' : 'default'}
                          size="small"
                          icon={<MicIcon />}
                        />
                      </TableCell>
                      <TableCell>{durationMinutes}m</TableCell>
                      <TableCell>
                        <Tooltip title="Monitor Session">
                          <IconButton
                            color="info"
                            onClick={() => handleOpenSessionMonitor(session.sessionId)}
                          >
                            <ViewIcon />
                          </IconButton>
                        </Tooltip>
                        <Tooltip title="End Session">
                          <IconButton
                            color="error"
                            onClick={() => handleEndSession(session.sessionId)}
                          >
                            <EndCallIcon />
                          </IconButton>
                        </Tooltip>
                      </TableCell>
                    </TableRow>
                  )}
                )}
                {activeSessions.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={6} align="center">
                      <Typography color="text.secondary">
                        No active bot sessions
                      </Typography>
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </TableContainer>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpenSessionsDialog(false)}>Close</Button>
        </DialogActions>
      </Dialog>

      {/* Session Monitor Dialog */}
      <Dialog 
        open={sessionMonitorOpen} 
        onClose={handleCloseSessionMonitor} 
        maxWidth="lg" 
        fullWidth
      >
        <DialogTitle>
          Live Bot Session Monitor
        </DialogTitle>
        <DialogContent>
          {monitoringSessionId && (
            <BotSessionMonitor 
              sessionId={monitoringSessionId}
              onClose={handleCloseSessionMonitor}
            />
          )}
        </DialogContent>
      </Dialog>

      {/* Snackbar for notifications */}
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

export default BotManagement;
