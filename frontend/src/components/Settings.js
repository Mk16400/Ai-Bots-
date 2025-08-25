import React, { useState, useEffect } from 'react';
import {
  Container,
  Typography,
  Paper,
  Box,
  Tab,
  Tabs,
  TextField,
  Button,
  Switch,
  FormControlLabel,
  Grid,
  Divider,
  Alert,
  Snackbar,
  Card,
  CardContent,
  CardHeader,
  Select,
  MenuItem,
  FormControl,
  InputLabel,
  Chip,
  IconButton,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  List,
  ListItem,
  ListItemText,
  ListItemSecondaryAction,
  CircularProgress
} from '@mui/material';
import {
  Save as SaveIcon,
  Refresh as RefreshIcon,
  Delete as DeleteIcon,
  Add as AddIcon,
  Edit as EditIcon,
  Security as SecurityIcon,
  Notifications as NotificationsIcon,
  Settings as SettingsIcon,
  Storage as StorageIcon,
  Api as ApiIcon
} from '@mui/icons-material';

function TabPanel(props) {
  const { children, value, index, ...other } = props;

  return (
    <div
      role="tabpanel"
      hidden={value !== index}
      id={`settings-tabpanel-${index}`}
      aria-labelledby={`settings-tab-${index}`}
      {...other}
    >
      {value === index && (
        <Box sx={{ p: 3 }}>
          {children}
        </Box>
      )}
    </div>
  );
}

const Settings = () => {
  const [tabValue, setTabValue] = useState(0);
  const [loading, setLoading] = useState(false);
  const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'info' });
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingApiKey, setEditingApiKey] = useState(null);

  // General Settings
  const [generalSettings, setGeneralSettings] = useState({
    systemName: 'Alphonic Bot System',
    timezone: 'UTC',
    dateFormat: 'YYYY-MM-DD',
    language: 'en',
    autoSave: true,
    debugMode: false,
    maxConcurrentCalls: 10,
    callTimeout: 30,
    retryAttempts: 3
  });

  // API Settings
  const [apiSettings, setApiSettings] = useState({
    baseUrl: 'http://localhost:3001',
    timeout: 5000,
    rateLimitPerMinute: 60,
    enableLogging: true,
    logLevel: 'info'
  });

  // API Keys
  const [apiKeys, setApiKeys] = useState([
    { id: 1, name: 'OpenAI API', key: 'sk-***************************', service: 'OpenAI', status: 'active' },
    { id: 2, name: 'Google Speech API', key: 'AIza***************************', service: 'Google', status: 'active' },
    { id: 3, name: 'Twilio API', key: 'AC***************************', service: 'Twilio', status: 'inactive' }
  ]);

  // Notification Settings
  const [notificationSettings, setNotificationSettings] = useState({
    emailNotifications: true,
    smsNotifications: false,
    pushNotifications: true,
    callFailureAlerts: true,
    campaignCompletionAlerts: true,
    systemMaintenanceAlerts: true,
    emailAddress: 'admin@alphonic.com',
    smsNumber: '+1234567890'
  });

  // Security Settings
  const [securitySettings, setSecuritySettings] = useState({
    sessionTimeout: 30,
    passwordPolicy: 'strong',
    twoFactorAuth: false,
    ipWhitelist: '',
    maxLoginAttempts: 5,
    lockoutDuration: 15,
    encryptionEnabled: true,
    auditLogging: true
  });

  // Database Settings
  const [databaseSettings, setDatabaseSettings] = useState({
    host: 'localhost',
    port: 5432,
    database: 'alphonic_bots',
    username: 'postgres',
    poolSize: 10,
    connectionTimeout: 30,
    queryTimeout: 60,
    enableBackup: true,
    backupFrequency: 'daily',
    retentionDays: 30
  });

  const handleTabChange = (event, newValue) => {
    setTabValue(newValue);
  };

  const handleGeneralChange = (field, value) => {
    setGeneralSettings(prev => ({ ...prev, [field]: value }));
  };

  const handleApiChange = (field, value) => {
    setApiSettings(prev => ({ ...prev, [field]: value }));
  };

  const handleNotificationChange = (field, value) => {
    setNotificationSettings(prev => ({ ...prev, [field]: value }));
  };

  const handleSecurityChange = (field, value) => {
    setSecuritySettings(prev => ({ ...prev, [field]: value }));
  };

  const handleDatabaseChange = (field, value) => {
    setDatabaseSettings(prev => ({ ...prev, [field]: value }));
  };

  const saveSettings = async (settingType) => {
    setLoading(true);
    try {
      let settings;
      switch (settingType) {
        case 'general':
          settings = generalSettings;
          break;
        case 'api':
          settings = apiSettings;
          break;
        case 'notifications':
          settings = notificationSettings;
          break;
        case 'security':
          settings = securitySettings;
          break;
        case 'database':
          settings = databaseSettings;
          break;
        default:
          settings = {};
      }

      const response = await fetch(`${apiSettings.baseUrl}/api/settings/${settingType}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(settings),
      });

      if (response.ok) {
        setSnackbar({ open: true, message: `${settingType} settings saved successfully!`, severity: 'success' });
      } else {
        throw new Error('Failed to save settings');
      }
    } catch (error) {
      setSnackbar({ open: true, message: `Error saving ${settingType} settings: ${error.message}`, severity: 'error' });
    } finally {
      setLoading(false);
    }
  };

  const handleApiKeyEdit = (apiKey) => {
    setEditingApiKey(apiKey);
    setDialogOpen(true);
  };

  const handleApiKeyDelete = async (id) => {
    if (window.confirm('Are you sure you want to delete this API key?')) {
      try {
        const response = await fetch(`${apiSettings.baseUrl}/api/settings/api-keys/${id}`, {
          method: 'DELETE',
        });

        if (response.ok) {
          setApiKeys(prev => prev.filter(key => key.id !== id));
          setSnackbar({ open: true, message: 'API key deleted successfully!', severity: 'success' });
        } else {
          throw new Error('Failed to delete API key');
        }
      } catch (error) {
        setSnackbar({ open: true, message: `Error deleting API key: ${error.message}`, severity: 'error' });
      }
    }
  };

  const handleApiKeySave = async () => {
    try {
      const method = editingApiKey.id ? 'PUT' : 'POST';
      const url = editingApiKey.id 
        ? `${apiSettings.baseUrl}/api/settings/api-keys/${editingApiKey.id}`
        : `${apiSettings.baseUrl}/api/settings/api-keys`;

      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(editingApiKey),
      });

      if (response.ok) {
        const savedKey = await response.json();
        if (editingApiKey.id) {
          setApiKeys(prev => prev.map(key => key.id === editingApiKey.id ? savedKey : key));
        } else {
          setApiKeys(prev => [...prev, { ...savedKey, id: Date.now() }]);
        }
        setDialogOpen(false);
        setEditingApiKey(null);
        setSnackbar({ open: true, message: 'API key saved successfully!', severity: 'success' });
      } else {
        throw new Error('Failed to save API key');
      }
    } catch (error) {
      setSnackbar({ open: true, message: `Error saving API key: ${error.message}`, severity: 'error' });
    }
  };

  const testConnection = async () => {
    setLoading(true);
    try {
      const response = await fetch(`${apiSettings.baseUrl}/api/health`);
      if (response.ok) {
        setSnackbar({ open: true, message: 'Connection test successful!', severity: 'success' });
      } else {
        throw new Error('Connection test failed');
      }
    } catch (error) {
      setSnackbar({ open: true, message: `Connection test failed: ${error.message}`, severity: 'error' });
    } finally {
      setLoading(false);
    }
  };

  const resetToDefaults = async (settingType) => {
    if (window.confirm(`Are you sure you want to reset ${settingType} settings to defaults?`)) {
      try {
        const response = await fetch(`${apiSettings.baseUrl}/api/settings/${settingType}/reset`, {
          method: 'POST',
        });

        if (response.ok) {
          // Reset to default values
          switch (settingType) {
            case 'general':
              setGeneralSettings({
                systemName: 'Alphonic Bot System',
                timezone: 'UTC',
                dateFormat: 'YYYY-MM-DD',
                language: 'en',
                autoSave: true,
                debugMode: false,
                maxConcurrentCalls: 10,
                callTimeout: 30,
                retryAttempts: 3
              });
              break;
            // Add other cases as needed
          }
          setSnackbar({ open: true, message: `${settingType} settings reset to defaults!`, severity: 'success' });
        } else {
          throw new Error('Failed to reset settings');
        }
      } catch (error) {
        setSnackbar({ open: true, message: `Error resetting ${settingType} settings: ${error.message}`, severity: 'error' });
      }
    }
  };

  return (
    <Container maxWidth="lg" sx={{ mt: 4, mb: 4 }}>
      <Typography variant="h4" component="h1" gutterBottom>
        System Settings
      </Typography>

      <Paper sx={{ width: '100%', mb: 2 }}>
        <Box sx={{ borderBottom: 1, borderColor: 'divider' }}>
          <Tabs value={tabValue} onChange={handleTabChange} aria-label="settings tabs">
            <Tab icon={<SettingsIcon />} label="General" />
            <Tab icon={<ApiIcon />} label="API & Integration" />
            <Tab icon={<NotificationsIcon />} label="Notifications" />
            <Tab icon={<SecurityIcon />} label="Security" />
            <Tab icon={<StorageIcon />} label="Database" />
          </Tabs>
        </Box>

        {/* General Settings Tab */}
        <TabPanel value={tabValue} index={0}>
          <Card>
            <CardHeader title="General Configuration" />
            <CardContent>
              <Grid container spacing={3}>
                <Grid item xs={12} md={6}>
                  <TextField
                    fullWidth
                    label="System Name"
                    value={generalSettings.systemName}
                    onChange={(e) => handleGeneralChange('systemName', e.target.value)}
                  />
                </Grid>
                <Grid item xs={12} md={6}>
                  <FormControl fullWidth>
                    <InputLabel>Timezone</InputLabel>
                    <Select
                      value={generalSettings.timezone}
                      onChange={(e) => handleGeneralChange('timezone', e.target.value)}
                    >
                      <MenuItem value="UTC">UTC</MenuItem>
                      <MenuItem value="America/New_York">Eastern Time</MenuItem>
                      <MenuItem value="America/Chicago">Central Time</MenuItem>
                      <MenuItem value="America/Denver">Mountain Time</MenuItem>
                      <MenuItem value="America/Los_Angeles">Pacific Time</MenuItem>
                    </Select>
                  </FormControl>
                </Grid>
                <Grid item xs={12} md={6}>
                  <FormControl fullWidth>
                    <InputLabel>Date Format</InputLabel>
                    <Select
                      value={generalSettings.dateFormat}
                      onChange={(e) => handleGeneralChange('dateFormat', e.target.value)}
                    >
                      <MenuItem value="YYYY-MM-DD">YYYY-MM-DD</MenuItem>
                      <MenuItem value="MM/DD/YYYY">MM/DD/YYYY</MenuItem>
                      <MenuItem value="DD/MM/YYYY">DD/MM/YYYY</MenuItem>
                    </Select>
                  </FormControl>
                </Grid>
                <Grid item xs={12} md={6}>
                  <FormControl fullWidth>
                    <InputLabel>Language</InputLabel>
                    <Select
                      value={generalSettings.language}
                      onChange={(e) => handleGeneralChange('language', e.target.value)}
                    >
                      <MenuItem value="en">English</MenuItem>
                      <MenuItem value="es">Spanish</MenuItem>
                      <MenuItem value="fr">French</MenuItem>
                      <MenuItem value="de">German</MenuItem>
                    </Select>
                  </FormControl>
                </Grid>
                <Grid item xs={12} md={4}>
                  <TextField
                    fullWidth
                    type="number"
                    label="Max Concurrent Calls"
                    value={generalSettings.maxConcurrentCalls}
                    onChange={(e) => handleGeneralChange('maxConcurrentCalls', parseInt(e.target.value))}
                  />
                </Grid>
                <Grid item xs={12} md={4}>
                  <TextField
                    fullWidth
                    type="number"
                    label="Call Timeout (seconds)"
                    value={generalSettings.callTimeout}
                    onChange={(e) => handleGeneralChange('callTimeout', parseInt(e.target.value))}
                  />
                </Grid>
                <Grid item xs={12} md={4}>
                  <TextField
                    fullWidth
                    type="number"
                    label="Retry Attempts"
                    value={generalSettings.retryAttempts}
                    onChange={(e) => handleGeneralChange('retryAttempts', parseInt(e.target.value))}
                  />
                </Grid>
                <Grid item xs={12}>
                  <FormControlLabel
                    control={
                      <Switch
                        checked={generalSettings.autoSave}
                        onChange={(e) => handleGeneralChange('autoSave', e.target.checked)}
                      />
                    }
                    label="Auto Save"
                  />
                  <FormControlLabel
                    control={
                      <Switch
                        checked={generalSettings.debugMode}
                        onChange={(e) => handleGeneralChange('debugMode', e.target.checked)}
                      />
                    }
                    label="Debug Mode"
                  />
                </Grid>
              </Grid>
              <Box sx={{ mt: 3, display: 'flex', gap: 2 }}>
                <Button
                  variant="contained"
                  startIcon={<SaveIcon />}
                  onClick={() => saveSettings('general')}
                  disabled={loading}
                >
                  Save General Settings
                </Button>
                <Button
                  variant="outlined"
                  startIcon={<RefreshIcon />}
                  onClick={() => resetToDefaults('general')}
                >
                  Reset to Defaults
                </Button>
              </Box>
            </CardContent>
          </Card>
        </TabPanel>

        {/* API & Integration Tab */}
        <TabPanel value={tabValue} index={1}>
          <Grid container spacing={3}>
            <Grid item xs={12}>
              <Card>
                <CardHeader title="API Configuration" />
                <CardContent>
                  <Grid container spacing={3}>
                    <Grid item xs={12} md={6}>
                      <TextField
                        fullWidth
                        label="Base URL"
                        value={apiSettings.baseUrl}
                        onChange={(e) => handleApiChange('baseUrl', e.target.value)}
                      />
                    </Grid>
                    <Grid item xs={12} md={6}>
                      <TextField
                        fullWidth
                        type="number"
                        label="Timeout (ms)"
                        value={apiSettings.timeout}
                        onChange={(e) => handleApiChange('timeout', parseInt(e.target.value))}
                      />
                    </Grid>
                    <Grid item xs={12} md={6}>
                      <TextField
                        fullWidth
                        type="number"
                        label="Rate Limit (per minute)"
                        value={apiSettings.rateLimitPerMinute}
                        onChange={(e) => handleApiChange('rateLimitPerMinute', parseInt(e.target.value))}
                      />
                    </Grid>
                    <Grid item xs={12} md={6}>
                      <FormControl fullWidth>
                        <InputLabel>Log Level</InputLabel>
                        <Select
                          value={apiSettings.logLevel}
                          onChange={(e) => handleApiChange('logLevel', e.target.value)}
                        >
                          <MenuItem value="debug">Debug</MenuItem>
                          <MenuItem value="info">Info</MenuItem>
                          <MenuItem value="warn">Warning</MenuItem>
                          <MenuItem value="error">Error</MenuItem>
                        </Select>
                      </FormControl>
                    </Grid>
                    <Grid item xs={12}>
                      <FormControlLabel
                        control={
                          <Switch
                            checked={apiSettings.enableLogging}
                            onChange={(e) => handleApiChange('enableLogging', e.target.checked)}
                          />
                        }
                        label="Enable API Logging"
                      />
                    </Grid>
                  </Grid>
                  <Box sx={{ mt: 3, display: 'flex', gap: 2 }}>
                    <Button
                      variant="contained"
                      startIcon={<SaveIcon />}
                      onClick={() => saveSettings('api')}
                      disabled={loading}
                    >
                      Save API Settings
                    </Button>
                    <Button
                      variant="outlined"
                      onClick={testConnection}
                      disabled={loading}
                    >
                      Test Connection
                    </Button>
                  </Box>
                </CardContent>
              </Card>
            </Grid>

            <Grid item xs={12}>
              <Card>
                <CardHeader 
                  title="API Keys Management" 
                  action={
                    <Button
                      startIcon={<AddIcon />}
                      onClick={() => {
                        setEditingApiKey({ name: '', key: '', service: '', status: 'active' });
                        setDialogOpen(true);
                      }}
                    >
                      Add API Key
                    </Button>
                  }
                />
                <CardContent>
                  <List>
                    {apiKeys.map((apiKey) => (
                      <ListItem key={apiKey.id} divider>
                        <ListItemText
                          primary={apiKey.name}
                          secondary={
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 1 }}>
                              <Typography variant="body2" color="text.secondary">
                                {apiKey.service}
                              </Typography>
                              <Chip
                                label={apiKey.status}
                                color={apiKey.status === 'active' ? 'success' : 'default'}
                                size="small"
                              />
                            </Box>
                          }
                        />
                        <ListItemSecondaryAction>
                          <IconButton
                            edge="end"
                            aria-label="edit"
                            onClick={() => handleApiKeyEdit(apiKey)}
                            sx={{ mr: 1 }}
                          >
                            <EditIcon />
                          </IconButton>
                          <IconButton
                            edge="end"
                            aria-label="delete"
                            onClick={() => handleApiKeyDelete(apiKey.id)}
                          >
                            <DeleteIcon />
                          </IconButton>
                        </ListItemSecondaryAction>
                      </ListItem>
                    ))}
                  </List>
                </CardContent>
              </Card>
            </Grid>
          </Grid>
        </TabPanel>

        {/* Notifications Tab */}
        <TabPanel value={tabValue} index={2}>
          <Card>
            <CardHeader title="Notification Settings" />
            <CardContent>
              <Grid container spacing={3}>
                <Grid item xs={12}>
                  <Typography variant="h6" gutterBottom>
                    Notification Channels
                  </Typography>
                  <FormControlLabel
                    control={
                      <Switch
                        checked={notificationSettings.emailNotifications}
                        onChange={(e) => handleNotificationChange('emailNotifications', e.target.checked)}
                      />
                    }
                    label="Email Notifications"
                  />
                  <FormControlLabel
                    control={
                      <Switch
                        checked={notificationSettings.smsNotifications}
                        onChange={(e) => handleNotificationChange('smsNotifications', e.target.checked)}
                      />
                    }
                    label="SMS Notifications"
                  />
                  <FormControlLabel
                    control={
                      <Switch
                        checked={notificationSettings.pushNotifications}
                        onChange={(e) => handleNotificationChange('pushNotifications', e.target.checked)}
                      />
                    }
                    label="Push Notifications"
                  />
                </Grid>
                <Grid item xs={12}>
                  <Divider sx={{ my: 2 }} />
                  <Typography variant="h6" gutterBottom>
                    Alert Types
                  </Typography>
                  <FormControlLabel
                    control={
                      <Switch
                        checked={notificationSettings.callFailureAlerts}
                        onChange={(e) => handleNotificationChange('callFailureAlerts', e.target.checked)}
                      />
                    }
                    label="Call Failure Alerts"
                  />
                  <FormControlLabel
                    control={
                      <Switch
                        checked={notificationSettings.campaignCompletionAlerts}
                        onChange={(e) => handleNotificationChange('campaignCompletionAlerts', e.target.checked)}
                      />
                    }
                    label="Campaign Completion Alerts"
                  />
                  <FormControlLabel
                    control={
                      <Switch
                        checked={notificationSettings.systemMaintenanceAlerts}
                        onChange={(e) => handleNotificationChange('systemMaintenanceAlerts', e.target.checked)}
                      />
                    }
                    label="System Maintenance Alerts"
                  />
                </Grid>
                <Grid item xs={12} md={6}>
                  <TextField
                    fullWidth
                    label="Email Address"
                    type="email"
                    value={notificationSettings.emailAddress}
                    onChange={(e) => handleNotificationChange('emailAddress', e.target.value)}
                    disabled={!notificationSettings.emailNotifications}
                  />
                </Grid>
                <Grid item xs={12} md={6}>
                  <TextField
                    fullWidth
                    label="SMS Number"
                    value={notificationSettings.smsNumber}
                    onChange={(e) => handleNotificationChange('smsNumber', e.target.value)}
                    disabled={!notificationSettings.smsNotifications}
                  />
                </Grid>
              </Grid>
              <Box sx={{ mt: 3 }}>
                <Button
                  variant="contained"
                  startIcon={<SaveIcon />}
                  onClick={() => saveSettings('notifications')}
                  disabled={loading}
                >
                  Save Notification Settings
                </Button>
              </Box>
            </CardContent>
          </Card>
        </TabPanel>

        {/* Security Tab */}
        <TabPanel value={tabValue} index={3}>
          <Card>
            <CardHeader title="Security Configuration" />
            <CardContent>
              <Grid container spacing={3}>
                <Grid item xs={12} md={6}>
                  <TextField
                    fullWidth
                    type="number"
                    label="Session Timeout (minutes)"
                    value={securitySettings.sessionTimeout}
                    onChange={(e) => handleSecurityChange('sessionTimeout', parseInt(e.target.value))}
                  />
                </Grid>
                <Grid item xs={12} md={6}>
                  <FormControl fullWidth>
                    <InputLabel>Password Policy</InputLabel>
                    <Select
                      value={securitySettings.passwordPolicy}
                      onChange={(e) => handleSecurityChange('passwordPolicy', e.target.value)}
                    >
                      <MenuItem value="weak">Weak (6+ characters)</MenuItem>
                      <MenuItem value="medium">Medium (8+ characters, mixed case)</MenuItem>
                      <MenuItem value="strong">Strong (12+ characters, mixed case, numbers, symbols)</MenuItem>
                    </Select>
                  </FormControl>
                </Grid>
                <Grid item xs={12} md={6}>
                  <TextField
                    fullWidth
                    type="number"
                    label="Max Login Attempts"
                    value={securitySettings.maxLoginAttempts}
                    onChange={(e) => handleSecurityChange('maxLoginAttempts', parseInt(e.target.value))}
                  />
                </Grid>
                <Grid item xs={12} md={6}>
                  <TextField
                    fullWidth
                    type="number"
                    label="Lockout Duration (minutes)"
                    value={securitySettings.lockoutDuration}
                    onChange={(e) => handleSecurityChange('lockoutDuration', parseInt(e.target.value))}
                  />
                </Grid>
                <Grid item xs={12}>
                  <TextField
                    fullWidth
                    label="IP Whitelist (comma-separated)"
                    value={securitySettings.ipWhitelist}
                    onChange={(e) => handleSecurityChange('ipWhitelist', e.target.value)}
                    placeholder="192.168.1.0/24, 10.0.0.0/8"
                  />
                </Grid>
                <Grid item xs={12}>
                  <FormControlLabel
                    control={
                      <Switch
                        checked={securitySettings.twoFactorAuth}
                        onChange={(e) => handleSecurityChange('twoFactorAuth', e.target.checked)}
                      />
                    }
                    label="Enable Two-Factor Authentication"
                  />
                  <FormControlLabel
                    control={
                      <Switch
                        checked={securitySettings.encryptionEnabled}
                        onChange={(e) => handleSecurityChange('encryptionEnabled', e.target.checked)}
                      />
                    }
                    label="Enable Data Encryption"
                  />
                  <FormControlLabel
                    control={
                      <Switch
                        checked={securitySettings.auditLogging}
                        onChange={(e) => handleSecurityChange('auditLogging', e.target.checked)}
                      />
                    }
                    label="Enable Audit Logging"
                  />
                </Grid>
              </Grid>
              <Box sx={{ mt: 3 }}>
                <Button
                  variant="contained"
                  startIcon={<SaveIcon />}
                  onClick={() => saveSettings('security')}
                  disabled={loading}
                >
                  Save Security Settings
                </Button>
              </Box>
            </CardContent>
          </Card>
        </TabPanel>

        {/* Database Tab */}
        <TabPanel value={tabValue} index={4}>
          <Card>
            <CardHeader title="Database Configuration" />
            <CardContent>
              <Grid container spacing={3}>
                <Grid item xs={12} md={6}>
                  <TextField
                    fullWidth
                    label="Host"
                    value={databaseSettings.host}
                    onChange={(e) => handleDatabaseChange('host', e.target.value)}
                  />
                </Grid>
                <Grid item xs={12} md={6}>
                  <TextField
                    fullWidth
                    type="number"
                    label="Port"
                    value={databaseSettings.port}
                    onChange={(e) => handleDatabaseChange('port', parseInt(e.target.value))}
                  />
                </Grid>
                <Grid item xs={12} md={6}>
                  <TextField
                    fullWidth
                    label="Database Name"
                    value={databaseSettings.database}
                    onChange={(e) => handleDatabaseChange('database', e.target.value)}
                  />
                </Grid>
                <Grid item xs={12} md={6}>
                  <TextField
                    fullWidth
                    label="Username"
                    value={databaseSettings.username}
                    onChange={(e) => handleDatabaseChange('username', e.target.value)}
                  />
                </Grid>
                <Grid item xs={12} md={4}>
                  <TextField
                    fullWidth
                    type="number"
                    label="Pool Size"
                    value={databaseSettings.poolSize}
                    onChange={(e) => handleDatabaseChange('poolSize', parseInt(e.target.value))}
                  />
                </Grid>
                <Grid item xs={12} md={4}>
                  <TextField
                    fullWidth
                    type="number"
                    label="Connection Timeout (s)"
                    value={databaseSettings.connectionTimeout}
                    onChange={(e) => handleDatabaseChange('connectionTimeout', parseInt(e.target.value))}
                  />
                </Grid>
                <Grid item xs={12} md={4}>
                  <TextField
                    fullWidth
                    type="number"
                    label="Query Timeout (s)"
                    value={databaseSettings.queryTimeout}
                    onChange={(e) => handleDatabaseChange('queryTimeout', parseInt(e.target.value))}
                  />
                </Grid>
                <Grid item xs={12}>
                  <Divider sx={{ my: 2 }} />
                  <Typography variant="h6" gutterBottom>
                    Backup Settings
                  </Typography>
                  <FormControlLabel
                    control={
                      <Switch
                        checked={databaseSettings.enableBackup}
                        onChange={(e) => handleDatabaseChange('enableBackup', e.target.checked)}
                      />
                    }
                    label="Enable Automatic Backups"
                  />
                </Grid>
                <Grid item xs={12} md={6}>
                  <FormControl fullWidth disabled={!databaseSettings.enableBackup}>
                    <InputLabel>Backup Frequency</InputLabel>
                    <Select
                      value={databaseSettings.backupFrequency}
                      onChange={(e) => handleDatabaseChange('backupFrequency', e.target.value)}
                    >
                      <MenuItem value="hourly">Hourly</MenuItem>
                      <MenuItem value="daily">Daily</MenuItem>
                      <MenuItem value="weekly">Weekly</MenuItem>
                      <MenuItem value="monthly">Monthly</MenuItem>
                    </Select>
                  </FormControl>
                </Grid>
                <Grid item xs={12} md={6}>
                  <TextField
                    fullWidth
                    type="number"
                    label="Retention Days"
                    value={databaseSettings.retentionDays}
                    onChange={(e) => handleDatabaseChange('retentionDays', parseInt(e.target.value))}
                    disabled={!databaseSettings.enableBackup}
                  />
                </Grid>
              </Grid>
              <Box sx={{ mt: 3 }}>
                <Button
                  variant="contained"
                  startIcon={<SaveIcon />}
                  onClick={() => saveSettings('database')}
                  disabled={loading}
                >
                  Save Database Settings
                </Button>
              </Box>
            </CardContent>
          </Card>
        </TabPanel>
      </Paper>

      {/* API Key Dialog */}
      <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>
          {editingApiKey?.id ? 'Edit API Key' : 'Add API Key'}
        </DialogTitle>
        <DialogContent>
          <Grid container spacing={2} sx={{ mt: 1 }}>
            <Grid item xs={12}>
              <TextField
                fullWidth
                label="Name"
                value={editingApiKey?.name || ''}
                onChange={(e) => setEditingApiKey(prev => ({ ...prev, name: e.target.value }))}
              />
            </Grid>
            <Grid item xs={12}>
              <TextField
                fullWidth
                label="API Key"
                value={editingApiKey?.key || ''}
                onChange={(e) => setEditingApiKey(prev => ({ ...prev, key: e.target.value }))}
                type="password"
              />
            </Grid>
            <Grid item xs={12} md={6}>
              <FormControl fullWidth>
                <InputLabel>Service</InputLabel>
                <Select
                  value={editingApiKey?.service || ''}
                  onChange={(e) => setEditingApiKey(prev => ({ ...prev, service: e.target.value }))}
                >
                  <MenuItem value="OpenAI">OpenAI</MenuItem>
                  <MenuItem value="Google">Google</MenuItem>
                  <MenuItem value="Twilio">Twilio</MenuItem>
                  <MenuItem value="Azure">Azure</MenuItem>
                  <MenuItem value="AWS">AWS</MenuItem>
                  <MenuItem value="Other">Other</MenuItem>
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12} md={6}>
              <FormControl fullWidth>
                <InputLabel>Status</InputLabel>
                <Select
                  value={editingApiKey?.status || 'active'}
                  onChange={(e) => setEditingApiKey(prev => ({ ...prev, status: e.target.value }))}
                >
                  <MenuItem value="active">Active</MenuItem>
                  <MenuItem value="inactive">Inactive</MenuItem>
                </Select>
              </FormControl>
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDialogOpen(false)}>Cancel</Button>
          <Button onClick={handleApiKeySave} variant="contained">
            Save
          </Button>
        </DialogActions>
      </Dialog>

      {/* Snackbar for notifications */}
      <Snackbar
        open={snackbar.open}
        autoHideDuration={6000}
        onClose={() => setSnackbar({ ...snackbar, open: false })}
      >
        <Alert
          onClose={() => setSnackbar({ ...snackbar, open: false })}
          severity={snackbar.severity}
          sx={{ width: '100%' }}
        >
          {snackbar.message}
        </Alert>
      </Snackbar>

      {/* Loading overlay */}
      {loading && (
        <Box
          sx={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: 'rgba(0,0,0,0.5)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 9999
          }}
        >
          <CircularProgress />
        </Box>
      )}
    </Container>
  );
};

export default Settings;
