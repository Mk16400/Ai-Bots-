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
  Grid,
  Alert,
  Snackbar,
  Avatar,
  Tabs,
  Tab,
  List,
  ListItem,
  ListItemText,
  ListItemAvatar,
  ListItemSecondaryAction,
  Switch,
  FormControlLabel
} from '@mui/material';
import {
  Add as AddIcon,
  Edit as EditIcon,
  Delete as DeleteIcon,
  Person as PersonIcon,
  SmartToy as BotIcon,
  Phone as PhoneIcon,
  Refresh as RefreshIcon,
  Assignment as AssignmentIcon
} from '@mui/icons-material';
import { apiService } from '../services/apiService';
import LoadingSpinner from '../components/LoadingSpinner';

const AgentManagement = () => {
  const [agents, setAgents] = useState([]);
  const [bots, setBots] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tabValue, setTabValue] = useState(0);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [assignmentDialogOpen, setAssignmentDialogOpen] = useState(false);
  const [selectedAgent, setSelectedAgent] = useState(null);
  const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'success' });
  const [formData, setFormData] = useState({
    name: '',
    username: '',
    email: '',
    phone: '',
    department: '',
    role: 'agent',
    status: 'active',
    skills: [],
    assignedBots: []
  });
  const [assignmentData, setAssignmentData] = useState({
    agentId: '',
    botId: '',
    priority: 'normal',
    enabled: true
  });

  useEffect(() => {
    fetchAgents();
    fetchBots();
  }, []);

  const fetchAgents = async () => {
    try {
      const response = await apiService.get('/agents');
      setAgents(response.data);
    } catch (error) {
      console.error('Error fetching agents:', error);
      showSnackbar('Error fetching agents', 'error');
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

  const handleOpenDialog = (agent = null) => {
    if (agent) {
      setSelectedAgent(agent);
      setFormData({
        name: agent.name,
        username: agent.username,
        email: agent.email || '',
        phone: agent.phone || '',
        department: agent.department || '',
        role: agent.role || 'agent',
        status: agent.status || 'active',
        skills: agent.skills || [],
        assignedBots: agent.assignedBots || []
      });
    } else {
      setSelectedAgent(null);
      setFormData({
        name: '',
        username: '',
        email: '',
        phone: '',
        department: '',
        role: 'agent',
        status: 'active',
        skills: [],
        assignedBots: []
      });
    }
    setDialogOpen(true);
  };

  const handleCloseDialog = () => {
    setDialogOpen(false);
    setSelectedAgent(null);
  };

  const handleOpenAssignmentDialog = (agent = null) => {
    if (agent) {
      setAssignmentData({
        agentId: agent.id,
        botId: '',
        priority: 'normal',
        enabled: true
      });
    } else {
      setAssignmentData({
        agentId: '',
        botId: '',
        priority: 'normal',
        enabled: true
      });
    }
    setAssignmentDialogOpen(true);
  };

  const handleCloseAssignmentDialog = () => {
    setAssignmentDialogOpen(false);
  };

  const handleSubmit = async () => {
    try {
      if (selectedAgent) {
        await apiService.put(`/agents/${selectedAgent.id}`, formData);
        showSnackbar('Agent updated successfully');
      } else {
        await apiService.post('/agents', formData);
        showSnackbar('Agent created successfully');
      }
      handleCloseDialog();
      fetchAgents();
    } catch (error) {
      console.error('Error saving agent:', error);
      showSnackbar('Error saving agent', 'error');
    }
  };

  const handleAssignBot = async () => {
    try {
      await apiService.post('/agents/assign-bot', assignmentData);
      showSnackbar('Bot assigned successfully');
      handleCloseAssignmentDialog();
      fetchAgents();
    } catch (error) {
      console.error('Error assigning bot:', error);
      showSnackbar('Error assigning bot', 'error');
    }
  };

  const handleUnassignBot = async (agentId, botId) => {
    try {
      await apiService.delete(`/agents/${agentId}/bots/${botId}`);
      showSnackbar('Bot unassigned successfully');
      fetchAgents();
    } catch (error) {
      console.error('Error unassigning bot:', error);
      showSnackbar('Error unassigning bot', 'error');
    }
  };

  const handleDelete = async (agentId) => {
    if (window.confirm('Are you sure you want to delete this agent?')) {
      try {
        await apiService.delete(`/agents/${agentId}`);
        showSnackbar('Agent deleted successfully');
        fetchAgents();
      } catch (error) {
        console.error('Error deleting agent:', error);
        showSnackbar('Error deleting agent', 'error');
      }
    }
  };

  const handleStatusToggle = async (agentId, currentStatus) => {
    try {
      const newStatus = currentStatus === 'active' ? 'inactive' : 'active';
      await apiService.put(`/agents/${agentId}/status`, { status: newStatus });
      showSnackbar(`Agent ${newStatus === 'active' ? 'activated' : 'deactivated'} successfully`);
      fetchAgents();
    } catch (error) {
      console.error('Error updating agent status:', error);
      showSnackbar('Error updating agent status', 'error');
    }
  };

  const refreshAgents = async () => {
    setLoading(true);
    await fetchAgents();
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'active':
        return 'success';
      case 'inactive':
        return 'default';
      case 'busy':
        return 'warning';
      default:
        return 'default';
    }
  };

  const getBotName = (botId) => {
    const bot = bots.find(b => b.id === botId);
    return bot ? bot.name : 'Unknown Bot';
  };

  const getAssignedBots = (agent) => {
    return agent.assignedBots || [];
  };

  const TabPanel = ({ children, value, index }) => (
    <div hidden={value !== index}>
      {value === index && <Box sx={{ p: 3 }}>{children}</Box>}
    </div>
  );

  if (loading) {
    return <LoadingSpinner />;
  }

  return (
    <Box sx={{ p: 3 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
        <Typography variant="h4" component="h1">
          Agent Management
        </Typography>
        <Box sx={{ display: 'flex', gap: 2 }}>
          <Button
            variant="outlined"
            startIcon={<RefreshIcon />}
            onClick={refreshAgents}
          >
            Refresh
          </Button>
          <Button
            variant="contained"
            startIcon={<AssignmentIcon />}
            onClick={() => handleOpenAssignmentDialog()}
          >
            Assign Bot
          </Button>
          <Button
            variant="contained"
            startIcon={<AddIcon />}
            onClick={() => handleOpenDialog()}
          >
            Add Agent
          </Button>
        </Box>
      </Box>

      <Box sx={{ borderBottom: 1, borderColor: 'divider' }}>
        <Tabs value={tabValue} onChange={(e, newValue) => setTabValue(newValue)}>
          <Tab label="All Agents" />
          <Tab label="Bot Assignments" />
        </Tabs>
      </Box>

      <TabPanel value={tabValue} index={0}>
        <Card>
          <CardContent>
            <TableContainer component={Paper}>
              <Table>
                <TableHead>
                  <TableRow>
                    <TableCell>Agent</TableCell>
                    <TableCell>Username</TableCell>
                    <TableCell>Role</TableCell>
                    <TableCell>Status</TableCell>
                    <TableCell>Department</TableCell>
                    <TableCell>Assigned Bots</TableCell>
                    <TableCell>Actions</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {agents.map((agent) => (
                    <TableRow key={agent.id}>
                      <TableCell>
                        <Box sx={{ display: 'flex', alignItems: 'center' }}>
                          <Avatar sx={{ mr: 2 }}>
                            <PersonIcon />
                          </Avatar>
                          <Box>
                            <Typography variant="subtitle2">{agent.name}</Typography>
                            <Typography variant="body2" color="text.secondary">
                              {agent.email}
                            </Typography>
                          </Box>
                        </Box>
                      </TableCell>
                      <TableCell>{agent.username}</TableCell>
                      <TableCell>
                        <Chip
                          label={agent.role}
                          color={agent.role === 'supervisor' ? 'secondary' : 'primary'}
                          size="small"
                        />
                      </TableCell>
                      <TableCell>
                        <Chip
                          label={agent.status}
                          color={getStatusColor(agent.status)}
                          size="small"
                        />
                      </TableCell>
                      <TableCell>{agent.department || 'N/A'}</TableCell>
                      <TableCell>
                        <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                          {getAssignedBots(agent).map((botId) => (
                            <Chip
                              key={botId}
                              label={getBotName(botId)}
                              size="small"
                              variant="outlined"
                              icon={<BotIcon />}
                            />
                          ))}
                          {getAssignedBots(agent).length === 0 && (
                            <Typography variant="body2" color="text.secondary">
                              No bots assigned
                            </Typography>
                          )}
                        </Box>
                      </TableCell>
                      <TableCell>
                        <IconButton
                          color="primary"
                          onClick={() => handleOpenAssignmentDialog(agent)}
                        >
                          <AssignmentIcon />
                        </IconButton>
                        <IconButton
                          color="info"
                          onClick={() => handleOpenDialog(agent)}
                        >
                          <EditIcon />
                        </IconButton>
                        <IconButton
                          color="error"
                          onClick={() => handleDelete(agent.id)}
                        >
                          <DeleteIcon />
                        </IconButton>
                      </TableCell>
                    </TableRow>
                  ))}
                  {agents.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={7} sx={{ textAlign: 'center', py: 4 }}>
                        <Typography variant="body2" color="text.secondary">
                          No agents found. Add your first agent to get started.
                        </Typography>
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </TableContainer>
          </CardContent>
        </Card>
      </TabPanel>

      <TabPanel value={tabValue} index={1}>
        <Grid container spacing={3}>
          {bots.map((bot) => (
            <Grid item xs={12} md={6} lg={4} key={bot.id}>
              <Card>
                <CardContent>
                  <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
                    <Avatar sx={{ mr: 2, bgcolor: 'primary.main' }}>
                      <BotIcon />
                    </Avatar>
                    <Box>
                      <Typography variant="h6">{bot.name}</Typography>
                      <Typography variant="body2" color="text.secondary">
                        {bot.language} - {bot.voice}
                      </Typography>
                    </Box>
                  </Box>
                  <Typography variant="subtitle2" gutterBottom>
                    Assigned Agents:
                  </Typography>
                  <List dense>
                    {agents
                      .filter(agent => getAssignedBots(agent).includes(bot.id))
                      .map((agent) => (
                        <ListItem key={agent.id} divider>
                          <ListItemAvatar>
                            <Avatar size="small">
                              <PersonIcon />
                            </Avatar>
                          </ListItemAvatar>
                          <ListItemText
                            primary={agent.name}
                            secondary={agent.username}
                          />
                          <ListItemSecondaryAction>
                            <IconButton
                              edge="end"
                              onClick={() => handleUnassignBot(agent.id, bot.id)}
                              size="small"
                            >
                              <DeleteIcon />
                            </IconButton>
                          </ListItemSecondaryAction>
                        </ListItem>
                      ))}
                    {agents.filter(agent => getAssignedBots(agent).includes(bot.id)).length === 0 && (
                      <ListItem>
                        <ListItemText
                          primary="No agents assigned"
                          primaryTypographyProps={{ color: 'text.secondary' }}
                        />
                      </ListItem>
                    )}
                  </List>
                </CardContent>
              </Card>
            </Grid>
          ))}
        </Grid>
      </TabPanel>

      {/* Agent Form Dialog */}
      <Dialog open={dialogOpen} onClose={handleCloseDialog} maxWidth="md" fullWidth>
        <DialogTitle>
          {selectedAgent ? 'Edit Agent' : 'Add New Agent'}
        </DialogTitle>
        <DialogContent>
          <Grid container spacing={2} sx={{ mt: 1 }}>
            <Grid item xs={12} md={6}>
              <TextField
                fullWidth
                label="Full Name"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                required
              />
            </Grid>
            <Grid item xs={12} md={6}>
              <TextField
                fullWidth
                label="Username"
                value={formData.username}
                onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                required
              />
            </Grid>
            <Grid item xs={12} md={6}>
              <TextField
                fullWidth
                label="Email"
                type="email"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              />
            </Grid>
            <Grid item xs={12} md={6}>
              <TextField
                fullWidth
                label="Phone"
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
              />
            </Grid>
            <Grid item xs={12} md={6}>
              <TextField
                fullWidth
                label="Department"
                value={formData.department}
                onChange={(e) => setFormData({ ...formData, department: e.target.value })}
              />
            </Grid>
            <Grid item xs={12} md={6}>
              <FormControl fullWidth>
                <InputLabel>Role</InputLabel>
                <Select
                  value={formData.role}
                  onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                >
                  <MenuItem value="agent">Agent</MenuItem>
                  <MenuItem value="supervisor">Supervisor</MenuItem>
                  <MenuItem value="manager">Manager</MenuItem>
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12} md={6}>
              <FormControl fullWidth>
                <InputLabel>Status</InputLabel>
                <Select
                  value={formData.status}
                  onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                >
                  <MenuItem value="active">Active</MenuItem>
                  <MenuItem value="inactive">Inactive</MenuItem>
                  <MenuItem value="busy">Busy</MenuItem>
                </Select>
              </FormControl>
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={handleCloseDialog}>Cancel</Button>
          <Button onClick={handleSubmit} variant="contained">
            {selectedAgent ? 'Update' : 'Create'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Bot Assignment Dialog */}
      <Dialog open={assignmentDialogOpen} onClose={handleCloseAssignmentDialog} maxWidth="sm" fullWidth>
        <DialogTitle>Assign Bot to Agent</DialogTitle>
        <DialogContent>
          <Grid container spacing={2} sx={{ mt: 1 }}>
            <Grid item xs={12}>
              <FormControl fullWidth>
                <InputLabel>Agent</InputLabel>
                <Select
                  value={assignmentData.agentId}
                  onChange={(e) => setAssignmentData({ ...assignmentData, agentId: e.target.value })}
                  required
                >
                  {agents.map((agent) => (
                    <MenuItem key={agent.id} value={agent.id}>
                      {agent.name} ({agent.username})
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12}>
              <FormControl fullWidth>
                <InputLabel>Bot</InputLabel>
                <Select
                  value={assignmentData.botId}
                  onChange={(e) => setAssignmentData({ ...assignmentData, botId: e.target.value })}
                  required
                >
                  {bots.map((bot) => (
                    <MenuItem key={bot.id} value={bot.id}>
                      {bot.name} ({bot.language} - {bot.voice})
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12}>
              <FormControl fullWidth>
                <InputLabel>Priority</InputLabel>
                <Select
                  value={assignmentData.priority}
                  onChange={(e) => setAssignmentData({ ...assignmentData, priority: e.target.value })}
                >
                  <MenuItem value="low">Low</MenuItem>
                  <MenuItem value="normal">Normal</MenuItem>
                  <MenuItem value="high">High</MenuItem>
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12}>
              <FormControlLabel
                control={
                  <Switch
                    checked={assignmentData.enabled}
                    onChange={(e) => setAssignmentData({ ...assignmentData, enabled: e.target.checked })}
                  />
                }
                label="Enable Assignment"
              />
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={handleCloseAssignmentDialog}>Cancel</Button>
          <Button onClick={handleAssignBot} variant="contained">
            Assign Bot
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

export default AgentManagement;
