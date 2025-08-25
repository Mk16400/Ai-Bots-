import React, { useState, useEffect } from 'react';
import {
  Container,
  Grid,
  Paper,
  Typography,
  Card,
  CardContent,
  CardActions,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  TextField,
  Chip,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Box,
  Alert,
  CircularProgress,
  Switch,
  FormControlLabel,
  Tabs,
  Tab,
  IconButton,
  Tooltip,
  Snackbar
} from '@mui/material';
import {
  Add as AddIcon,
  Delete as DeleteIcon,
  Edit as EditIcon,
  PlayArrow as StartIcon,
  Stop as StopIcon,
  Phone as PhoneIcon,
  PhoneDisabled as RejectIcon,
  CallSplit as TransferIcon,
  Settings as SettingsIcon,
  AutoAwesome as QuickAssignIcon,
  SmartToy as RobotIcon
} from '@mui/icons-material';
import { apiService } from '../services/apiService';
import authService from '../services/authService';

const BotAssignments = () => {
  const [assignments, setAssignments] = useState([]);
  const [bots, setBots] = useState([]);
  const [agents, setAgents] = useState([]);
  const [campaigns, setCampaigns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [settingsDialogOpen, setSettingsDialogOpen] = useState(false);
  const [selectedAssignment, setSelectedAssignment] = useState(null);
  const [formData, setFormData] = useState({
    botId: '',
    agentId: '',
    campaignId: ''
  });
  const [settingsData, setSettingsData] = useState({
    autoAnswer: false,
    transferOnTimeout: true,
    timeoutDuration: 30000,
    maxQueuedCalls: 5,
    enableBotFiltering: true
  });
  const [tabValue, setTabValue] = useState(0);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [queuedCalls, setQueuedCalls] = useState([]);
  
  // Quick Assign Bot states
  const [quickAssignDialogOpen, setQuickAssignDialogOpen] = useState(false);
  const [quickAssignFormData, setQuickAssignFormData] = useState({
    agentId: '',
    campaignId: '001' // default campaign
  });
  const [newBotName, setNewBotName] = useState('');
  const [newBotScript, setNewBotScript] = useState('Hello! Welcome to our service. I\'m your AI assistant. How can I help you today? Please let me know what you need assistance with.');
  const [selectedVoice, setSelectedVoice] = useState('en-US-Standard-A');
  const [quickAssignLoading, setQuickAssignLoading] = useState(false);
  const [availableVoices] = useState([
    { id: 'en-US-Standard-A', name: 'US English - Standard A (Female)', language: 'en-US' },
    { id: 'en-US-Standard-B', name: 'US English - Standard B (Male)', language: 'en-US' },
    { id: 'en-US-Standard-C', name: 'US English - Standard C (Female)', language: 'en-US' },
    { id: 'en-US-Standard-D', name: 'US English - Standard D (Male)', language: 'en-US' },
    { id: 'en-US-Neural2-A', name: 'US English - Neural2 A (Female)', language: 'en-US' },
    { id: 'en-US-Neural2-C', name: 'US English - Neural2 C (Female)', language: 'en-US' },
    { id: 'en-US-Neural2-D', name: 'US English - Neural2 D (Male)', language: 'en-US' },
    { id: 'en-US-Neural2-E', name: 'US English - Neural2 E (Female)', language: 'en-US' },
    { id: 'en-US-Neural2-F', name: 'US English - Neural2 F (Female)', language: 'en-US' },
    { id: 'en-US-Neural2-G', name: 'US English - Neural2 G (Female)', language: 'en-US' },
    { id: 'en-US-Neural2-H', name: 'US English - Neural2 H (Female)', language: 'en-US' },
    { id: 'en-US-Neural2-I', name: 'US English - Neural2 I (Male)', language: 'en-US' },
    { id: 'en-US-Neural2-J', name: 'US English - Neural2 J (Male)', language: 'en-US' }
  ]);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [assignmentsRes, botsRes] = await Promise.all([
        apiService.getBotAssignments(),
        apiService.getBots()
      ]);

      setAssignments(assignmentsRes.data.assignments || []);
      setBots(botsRes.data.bots || []);

      // Fetch agents and campaigns from Vicidial
      try {
        const [agentsRes, campaignsRes] = await Promise.all([
          apiService.getAvailableAgents(),
          apiService.getAvailableCampaigns()
        ]);
        setAgents(agentsRes.data.agents || []);
        setCampaigns(campaignsRes.data.campaigns || []);
      } catch (vicidialError) {
        console.warn('Could not fetch Vicidial data:', vicidialError);
        setError('Warning: Could not connect to Vicidial. Some features may be limited.');
      }
    } catch (error) {
      console.error('Error fetching data:', error);
      setError('Failed to fetch assignments data');
    } finally {
      setLoading(false);
    }
  };

  const handleCreateAssignment = async () => {
    try {
      if (!formData.botId || !formData.agentId || !formData.campaignId) {
        setError('Please fill in all required fields');
        return;
      }

      await apiService.assignBotToAgent(formData);
      setSuccess('Bot assigned to agent successfully!');
      setDialogOpen(false);
      setFormData({ botId: '', agentId: '', campaignId: '' });
      fetchData();
    } catch (error) {
      console.error('Error creating assignment:', error);
      setError(error.response?.data?.message || 'Failed to create assignment');
    }
  };

  const handleUnassignBot = async (assignmentId) => {
    try {
      await apiService.unassignBot(assignmentId);
      setSuccess('Bot unassigned successfully!');
      fetchData();
    } catch (error) {
      console.error('Error unassigning bot:', error);
      setError(error.response?.data?.message || 'Failed to unassign bot');
    }
  };

  const handleQuickAssign = async () => {
    if (!quickAssignFormData.agentId || !quickAssignFormData.campaignId || !newBotName || !newBotScript.trim()) {
      setError('Please fill in all required fields including bot script');
      return;
    }

    try {
      setQuickAssignLoading(true);
      
      // Step 1: Create the bot first
      const botData = {
        name: newBotName,
        script: newBotScript,
        voice: selectedVoice,
        description: `AI assistant bot for agent ${quickAssignFormData.agentId}`,
        isActive: true,
        intents: [
          {
            name: 'greeting',
            keywords: ['hello', 'hi', 'hey', 'good morning', 'good afternoon', 'good evening'],
            response: 'Hello! Thank you for calling. How can I assist you today?',
            action: 'continue'
          },
          {
            name: 'help',
            keywords: ['help', 'assist', 'support', 'need help', 'can you help'],
            response: 'I\'m here to help you. Please let me know what specific assistance you need.',
            action: 'continue'
          },
          {
            name: 'goodbye',
            keywords: ['bye', 'goodbye', 'thank you', 'thanks', 'end call'],
            response: 'Thank you for calling. Have a wonderful day!',
            action: 'end_call'
          },
          {
            name: 'repeat',
            keywords: ['repeat', 'say again', 'pardon', 'what'],
            response: 'I apologize, let me repeat that for you.',
            action: 'repeat'
          }
        ],
        callActions: {
          onWelcome: 'continue',
          onNoResponse: 'repeat',
          onUnknownInput: 'clarify',
          maxRetries: 3,
          transferOnTimeout: true,
          autoAnswer: true
        }
      };

      const botResponse = await apiService.createBot(botData);
      
      if (!botResponse.data.success || !botResponse.data.bot) {
        throw new Error('Failed to create bot');
      }
      
      const botId = botResponse.data.bot.id;
      
      // Step 2: Use the quick assign endpoint to assign the bot
      const quickAssignData = {
        botId: botId,
        agentId: quickAssignFormData.agentId,
        campaignId: quickAssignFormData.campaignId
      };
      
      const assignResponse = await apiService.createAndAssignBot(quickAssignData);
      
      if (assignResponse.data.success) {
        setSuccess(`Bot "${newBotName}" created and assigned to agent ${quickAssignFormData.agentId} successfully!`);
        // Reset form
        setNewBotName('');
        setNewBotScript('Hello! Welcome to our service. I\'m your AI assistant. How can I help you today? Please let me know what you need assistance with.');
        setSelectedVoice('en-US-Standard-A');
        setQuickAssignFormData({ agentId: '', campaignId: '001' });
        setQuickAssignDialogOpen(false);
        fetchData();
      } else {
        setError('Failed to assign bot to agent');
      }
    } catch (error) {
      console.error('Error with quick assign:', error);
      setError(error.response?.data?.message || 'Failed to quick assign bot');
    } finally {
      setQuickAssignLoading(false);
    }
  };

  const handleCallAction = async (callId, action) => {
    try {
      await apiService.handleCallAction({ callId, action });
      setSuccess(`Call ${action} performed successfully!`);
      // Remove from queued calls if action was taken
      setQueuedCalls(prev => prev.filter(call => call.callId !== callId));
    } catch (error) {
      console.error('Error performing call action:', error);
      setError(error.response?.data?.message || 'Failed to perform call action');
    }
  };

  const handleSimulateCall = async (botId) => {
    try {
      const result = await apiService.simulateCall({
        botId,
        callData: {
          callerId: '555-TEST',
          callerName: 'Test Simulation',
          campaignId: 'TEST'
        }
      });
      setSuccess(`Test call simulated successfully! Call ID: ${result.data.callId}`);
    } catch (error) {
      console.error('Error simulating call:', error);
      setError(error.response?.data?.message || 'Failed to simulate call');
    }
  };

  const handleUpdateSettings = async () => {
    try {
      if (!selectedAssignment) return;
      
      await apiService.updateAssignmentSettings(selectedAssignment.id, {
        callHandlingSettings: settingsData
      });
      setSuccess('Assignment settings updated successfully!');
      setSettingsDialogOpen(false);
      fetchData();
    } catch (error) {
      console.error('Error updating settings:', error);
      setError(error.response?.data?.message || 'Failed to update settings');
    }
  };

  const openSettingsDialog = (assignment) => {
    setSelectedAssignment(assignment);
    setSettingsData(assignment.callHandlingSettings || {
      autoAnswer: false,
      transferOnTimeout: true,
      timeoutDuration: 30000,
      maxQueuedCalls: 5,
      enableBotFiltering: true
    });
    setSettingsDialogOpen(true);
  };

  const getBotName = (botId) => {
    const bot = bots.find(b => b.id === botId);
    return bot ? bot.name : `Bot ${botId}`;
  };

  const getAgentName = (agentId) => {
    const agent = agents.find(a => a.id === agentId || a.userId === agentId);
    return agent ? agent.fullName || agent.name : `Agent ${agentId}`;
  };

  const getCampaignName = (campaignId) => {
    const campaign = campaigns.find(c => c.id === campaignId);
    return campaign ? campaign.fullName || campaign.name : `Campaign ${campaignId}`;
  };

  const renderAssignmentCard = (assignment) => (
    <Grid item xs={12} md={6} lg={4} key={assignment.id}>
      <Card>
        <CardContent>
          <Typography variant="h6" gutterBottom>
            {getBotName(assignment.botId)}
          </Typography>
          <Typography color="textSecondary" gutterBottom>
            Agent: {getAgentName(assignment.agentId)}
          </Typography>
          <Typography color="textSecondary" gutterBottom>
            Campaign: {getCampaignName(assignment.campaignId)}
          </Typography>
          <Box sx={{ mt: 2, mb: 1 }}>
            <Chip 
              label={assignment.status} 
              color={assignment.status === 'active' ? 'success' : 'default'}
              size="small"
            />
          </Box>
          {assignment.statistics && (
            <Box sx={{ mt: 2 }}>
              <Typography variant="body2" color="textSecondary">
                Total Calls: {assignment.statistics.totalCallsHandled || 0}
              </Typography>
              <Typography variant="body2" color="textSecondary">
                Completed: {assignment.statistics.completedCalls || 0}
              </Typography>
              <Typography variant="body2" color="textSecondary">
                Rejected: {assignment.statistics.rejectedCalls || 0}
              </Typography>
            </Box>
          )}
        </CardContent>
        <CardActions>
          <Button
            size="small"
            startIcon={<SettingsIcon />}
            onClick={() => openSettingsDialog(assignment)}
          >
            Settings
          </Button>
          <Button
            size="small"
            startIcon={<PhoneIcon />}
            onClick={() => handleSimulateCall(assignment.botId)}
          >
            Test Call
          </Button>
          <Button
            size="small"
            color="error"
            startIcon={<DeleteIcon />}
            onClick={() => handleUnassignBot(assignment.id)}
          >
            Unassign
          </Button>
        </CardActions>
      </Card>
    </Grid>
  );

  const renderQueuedCallsTable = () => (
    <TableContainer component={Paper}>
      <Table>
        <TableHead>
          <TableRow>
            <TableCell>Call ID</TableCell>
            <TableCell>Bot</TableCell>
            <TableCell>Caller</TableCell>
            <TableCell>Received At</TableCell>
            <TableCell>Status</TableCell>
            <TableCell>Actions</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {queuedCalls.map((call) => (
            <TableRow key={call.callId}>
              <TableCell>{call.callId}</TableCell>
              <TableCell>{getBotName(call.botId)}</TableCell>
              <TableCell>{call.callData?.callerName || call.callData?.callerId}</TableCell>
              <TableCell>{new Date(call.receivedAt).toLocaleString()}</TableCell>
              <TableCell>
                <Chip 
                  label={call.status} 
                  color={call.status === 'presented_to_agent' ? 'warning' : 'default'}
                  size="small"
                />
              </TableCell>
              <TableCell>
                <Tooltip title="Accept Call">
                  <IconButton 
                    color="success"
                    onClick={() => handleCallAction(call.callId, 'accept')}
                  >
                    <PhoneIcon />
                  </IconButton>
                </Tooltip>
                <Tooltip title="Reject Call">
                  <IconButton 
                    color="error"
                    onClick={() => handleCallAction(call.callId, 'reject')}
                  >
                    <RejectIcon />
                  </IconButton>
                </Tooltip>
                <Tooltip title="Transfer to Bot">
                  <IconButton 
                    color="primary"
                    onClick={() => handleCallAction(call.callId, 'transfer_to_bot')}
                  >
                    <TransferIcon />
                  </IconButton>
                </Tooltip>
              </TableCell>
            </TableRow>
          ))}
          {queuedCalls.length === 0 && (
            <TableRow>
              <TableCell colSpan={6} align="center">
                No queued calls
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
    </TableContainer>
  );

  if (loading) {
    return (
      <Container maxWidth="lg" sx={{ mt: 4, mb: 4, textAlign: 'center' }}>
        <CircularProgress />
        <Typography sx={{ mt: 2 }}>Loading bot assignments...</Typography>
      </Container>
    );
  }

  return (
    <Container maxWidth="lg" sx={{ mt: 4, mb: 4 }}>
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
        <Typography variant="h4" component="h1">
          Bot Assignments
        </Typography>
        <Box sx={{ display: 'flex', gap: 2 }}>
          <Button
            variant="outlined"
            startIcon={<QuickAssignIcon />}
            onClick={() => setQuickAssignDialogOpen(true)}
          >
            Quick Assign Bot
          </Button>
          <Button
            variant="contained"
            startIcon={<AddIcon />}
            onClick={() => setDialogOpen(true)}
          >
            Assign Existing Bot
          </Button>
        </Box>
      </Box>

      {!authService.isVicidialConnected() && (
        <Alert severity="warning" sx={{ mb: 3 }}>
          Vicidial connection not established. Please ensure you're logged in with proper credentials.
        </Alert>
      )}

      <Box sx={{ borderBottom: 1, borderColor: 'divider', mb: 3 }}>
        <Tabs value={tabValue} onChange={(e, newValue) => setTabValue(newValue)}>
          <Tab label="Active Assignments" />
          <Tab label="Queued Calls" />
        </Tabs>
      </Box>

      {tabValue === 0 && (
        <Grid container spacing={3}>
          {assignments.map(renderAssignmentCard)}
          {assignments.length === 0 && (
            <Grid item xs={12}>
              <Paper sx={{ p: 4, textAlign: 'center' }}>
                <Typography variant="h6" color="textSecondary">
                  No bot assignments found
                </Typography>
                <Typography variant="body2" color="textSecondary" sx={{ mt: 1 }}>
                  Create your first assignment by clicking "Assign Bot to Agent"
                </Typography>
              </Paper>
            </Grid>
          )}
        </Grid>
      )}

      {tabValue === 1 && renderQueuedCallsTable()}

      {/* Create Assignment Dialog */}
      <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Assign Bot to Agent</DialogTitle>
        <DialogContent>
          <Grid container spacing={2} sx={{ mt: 1 }}>
            <Grid item xs={12}>
              <FormControl fullWidth>
                <InputLabel>Bot</InputLabel>
                <Select
                  value={formData.botId}
                  onChange={(e) => setFormData(prev => ({ ...prev, botId: e.target.value }))}
                >
                  {bots.filter(bot => bot.isActive && !bot.assignedAgent).map((bot) => (
                    <MenuItem key={bot.id} value={bot.id}>
                      {bot.name}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12}>
              <FormControl fullWidth>
                <InputLabel>Agent</InputLabel>
                <Select
                  value={formData.agentId}
                  onChange={(e) => setFormData(prev => ({ ...prev, agentId: e.target.value }))}
                >
                  {agents.map((agent) => (
                    <MenuItem key={agent.id} value={agent.id}>
                      {agent.fullName || agent.name} ({agent.id})
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12}>
              <FormControl fullWidth>
                <InputLabel>Campaign</InputLabel>
                <Select
                  value={formData.campaignId}
                  onChange={(e) => setFormData(prev => ({ ...prev, campaignId: e.target.value }))}
                >
                  {campaigns.map((campaign) => (
                    <MenuItem key={campaign.id} value={campaign.id}>
                      {campaign.fullName || campaign.name}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDialogOpen(false)}>Cancel</Button>
          <Button onClick={handleCreateAssignment} variant="contained">
            Assign
          </Button>
        </DialogActions>
      </Dialog>

          {/* Quick Assign Bot Dialog */}
          <Dialog open={quickAssignDialogOpen} onClose={() => {
            setQuickAssignDialogOpen(false);
            setNewBotName('');
            setQuickAssignFormData({ agentId: '', campaignId: '001' });
          }} maxWidth="sm" fullWidth>
            <DialogTitle>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <RobotIcon />
                Quick Assign Bot to Agent
              </Box>
            </DialogTitle>
            <DialogContent>
              <Grid container spacing={2} sx={{ mt: 1 }}>
                <Grid item xs={12}>
                  <TextField
                    fullWidth
                    label="Bot Name"
                    value={newBotName}
                    onChange={(e) => setNewBotName(e.target.value)}
                    placeholder="Enter a name for your new bot"
                    helperText="This will create a new bot and assign it to the selected agent"
                  />
                </Grid>
                <Grid item xs={12}>
                  <FormControl fullWidth>
                    <InputLabel>Agent</InputLabel>
                    <Select
                      value={quickAssignFormData.agentId}
                      onChange={(e) => setQuickAssignFormData(prev => ({ ...prev, agentId: e.target.value }))}
                    >
                      {agents.map((agent) => (
                        <MenuItem key={agent.id} value={agent.id}>
                          {agent.fullName || agent.name} ({agent.id})
                        </MenuItem>
                      ))}
                    </Select>
                  </FormControl>
                </Grid>
                <Grid item xs={12}>
                  <FormControl fullWidth>
                    <InputLabel>Campaign</InputLabel>
                    <Select
                      value={quickAssignFormData.campaignId}
                      onChange={(e) => setQuickAssignFormData(prev => ({ ...prev, campaignId: e.target.value }))}
                    >
                      {campaigns.map((campaign) => (
                        <MenuItem key={campaign.id} value={campaign.id}>
                          {campaign.fullName || campaign.name}
                        </MenuItem>
                      ))}
                    </Select>
                  </FormControl>
                </Grid>
                <Grid item xs={12}>
                  <FormControl fullWidth>
                    <InputLabel>Voice</InputLabel>
                    <Select
                      value={selectedVoice}
                      onChange={(e) => setSelectedVoice(e.target.value)}
                    >
                      {availableVoices.map((voice) => (
                        <MenuItem key={voice.id} value={voice.id}>
                          {voice.name}
                        </MenuItem>
                      ))}
                    </Select>
                  </FormControl>
                </Grid>
                <Grid item xs={12}>
                  <TextField
                    fullWidth
                    label="Bot Script"
                    multiline
                    rows={4}
                    value={newBotScript}
                    onChange={(e) => setNewBotScript(e.target.value)}
                    placeholder="Enter the bot's greeting and conversation script"
                    helperText="This is what the bot will say when answering calls"
                  />
                </Grid>
              </Grid>
            </DialogContent>
            <DialogActions>
              <Button 
                onClick={() => {
                  setQuickAssignDialogOpen(false);
                  setNewBotName('');
                  setQuickAssignFormData({ agentId: '', campaignId: '001' });
                }} 
                disabled={quickAssignLoading}
              >
                Cancel
              </Button>
              <Button 
                onClick={handleQuickAssign} 
                variant="contained"
                disabled={quickAssignLoading || !newBotName || !quickAssignFormData.agentId}
                startIcon={quickAssignLoading ? <CircularProgress size={18} /> : <QuickAssignIcon />}
              >
                {quickAssignLoading ? 'Creating...' : 'Quick Assign'}
              </Button>
            </DialogActions>
          </Dialog>
          
      <Dialog open={settingsDialogOpen} onClose={() => setSettingsDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Assignment Settings</DialogTitle>
        <DialogContent>
          <Grid container spacing={2} sx={{ mt: 1 }}>
            <Grid item xs={12}>
              <FormControlLabel
                control={
                  <Switch
                    checked={settingsData.autoAnswer}
                    onChange={(e) => setSettingsData(prev => ({ ...prev, autoAnswer: e.target.checked }))}
                  />
                }
                label="Auto Answer Calls"
              />
            </Grid>
            <Grid item xs={12}>
              <FormControlLabel
                control={
                  <Switch
                    checked={settingsData.transferOnTimeout}
                    onChange={(e) => setSettingsData(prev => ({ ...prev, transferOnTimeout: e.target.checked }))}
                  />
                }
                label="Transfer to Bot on Timeout"
              />
            </Grid>
            <Grid item xs={12}>
              <TextField
                fullWidth
                label="Timeout Duration (ms)"
                type="number"
                value={settingsData.timeoutDuration}
                onChange={(e) => setSettingsData(prev => ({ ...prev, timeoutDuration: parseInt(e.target.value) }))}
              />
            </Grid>
            <Grid item xs={12}>
              <TextField
                fullWidth
                label="Max Queued Calls"
                type="number"
                value={settingsData.maxQueuedCalls}
                onChange={(e) => setSettingsData(prev => ({ ...prev, maxQueuedCalls: parseInt(e.target.value) }))}
              />
            </Grid>
            <Grid item xs={12}>
              <FormControlLabel
                control={
                  <Switch
                    checked={settingsData.enableBotFiltering}
                    onChange={(e) => setSettingsData(prev => ({ ...prev, enableBotFiltering: e.target.checked }))}
                  />
                }
                label="Enable Bot Filtering"
              />
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setSettingsDialogOpen(false)}>Cancel</Button>
          <Button onClick={handleUpdateSettings} variant="contained">
            Save Settings
          </Button>
        </DialogActions>
      </Dialog>

      {/* Success/Error Snackbars */}
      <Snackbar
        open={!!success}
        autoHideDuration={6000}
        onClose={() => setSuccess(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      >
        <Alert severity="success" onClose={() => setSuccess(null)}>
          {success}
        </Alert>
      </Snackbar>

      <Snackbar
        open={!!error}
        autoHideDuration={6000}
        onClose={() => setError(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      >
        <Alert severity="error" onClose={() => setError(null)}>
          {error}
        </Alert>
      </Snackbar>
    </Container>
  );
};

export default BotAssignments;
