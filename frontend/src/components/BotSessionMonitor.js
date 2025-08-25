import React, { useState, useEffect } from 'react';
import {
  Box,
  Card,
  CardContent,
  Typography,
  Button,
  Grid,
  Chip,
  LinearProgress,
  List,
  ListItem,
  ListItemText,
  ListItemIcon,
  Divider,
  IconButton,
  Tooltip,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper
} from '@mui/material';
import {
  RecordVoiceOver as VoiceIcon,
  Hearing as ListenIcon,
  CallEnd as EndCallIcon,
  Visibility as ViewIcon,
  Timeline as AnalyticsIcon,
  VolumeUp as SpeakingIcon,
  Stop as StopIcon,
  PlayArrow as PlayIcon
} from '@mui/icons-material';
import botService from '../services/botService';

const BotSessionMonitor = ({ sessionId, onClose }) => {
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [refreshInterval, setRefreshInterval] = useState(null);

  // Fetch session details
  const fetchSessionDetails = async () => {
    try {
      const sessionDetails = await botService.getSessionDetails(sessionId);
      setSession(sessionDetails);
      setError(null);
    } catch (err) {
      setError(err.message);
      console.error('Error fetching session details:', err);
    } finally {
      setLoading(false);
    }
  };

  // Auto-refresh session details
  useEffect(() => {
    fetchSessionDetails();
    
    const interval = setInterval(fetchSessionDetails, 5000); // Refresh every 5 seconds
    setRefreshInterval(interval);
    
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [sessionId]);

  // Handle ending the session
  const handleEndSession = async () => {
    try {
      await botService.endSession(sessionId);
      onClose();
    } catch (err) {
      setError(err.message);
    }
  };

  // Format duration
  const formatDuration = (startTime) => {
    const duration = new Date().getTime() - new Date(startTime).getTime();
    const minutes = Math.floor(duration / 60000);
    const seconds = Math.floor((duration % 60000) / 1000);
    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
  };

  if (loading) {
    return (
      <Box p={3} textAlign="center">
        <LinearProgress />
        <Typography variant="body2" sx={{ mt: 2 }}>
          Loading session details...
        </Typography>
      </Box>
    );
  }

  if (error) {
    return (
      <Box p={3} textAlign="center">
        <Typography color="error" variant="h6">
          Error loading session
        </Typography>
        <Typography variant="body2" color="text.secondary">
          {error}
        </Typography>
      </Box>
    );
  }

  if (!session) {
    return (
      <Box p={3} textAlign="center">
        <Typography variant="h6" color="text.secondary">
          Session not found
        </Typography>
      </Box>
    );
  }

  return (
    <Box>
      {/* Session Overview */}
      <Card elevation={2} sx={{ mb: 2 }}>
        <CardContent>
          <Box display="flex" justifyContent="space-between" alignItems="center" mb={2}>
            <Typography variant="h6">
              Live Bot Session
            </Typography>
            <Box>
              <Chip
                label={session.status}
                color={session.status === 'active' ? 'success' : 'default'}
                icon={session.status === 'active' ? <VoiceIcon /> : <StopIcon />}
                sx={{ mr: 1 }}
              />
              <Chip
                label={`Duration: ${formatDuration(session.startTime)}`}
                color="primary"
                variant="outlined"
              />
            </Box>
          </Box>
          
          <Grid container spacing={2}>
            <Grid item xs={6} md={3}>
              <Typography variant="body2" color="text.secondary">Session ID</Typography>
              <Typography variant="body1">{session.sessionId}</Typography>
            </Grid>
            <Grid item xs={6} md={3}>
              <Typography variant="body2" color="text.secondary">Bot Name</Typography>
              <Typography variant="body1">{session.botConfig?.name || 'Unknown Bot'}</Typography>
            </Grid>
            <Grid item xs={6} md={3}>
              <Typography variant="body2" color="text.secondary">Agent ID</Typography>
              <Typography variant="body1">{session.agentId}</Typography>
            </Grid>
            <Grid item xs={6} md={3}>
              <Typography variant="body2" color="text.secondary">Voice</Typography>
              <Typography variant="body1">{session.botConfig?.voice || 'Default'}</Typography>
            </Grid>
          </Grid>
        </CardContent>
      </Card>

      {/* Real-time Status */}
      <Grid container spacing={2}>
        <Grid item xs={12} md={6}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                <SpeakingIcon sx={{ mr: 1 }} />
                Current Activity
              </Typography>
              
              <Box mb={2}>
                <Chip
                  label={session.isPlaying ? 'Bot Speaking' : 'Idle'}
                  color={session.isPlaying ? 'primary' : 'default'}
                  icon={session.isPlaying ? <PlayIcon /> : <StopIcon />}
                  sx={{ mr: 1 }}
                />
                <Chip
                  label={session.isListening ? 'Listening' : 'Not Listening'}
                  color={session.isListening ? 'secondary' : 'default'}
                  icon={<ListenIcon />}
                />
              </Box>

              <Typography variant="body2" color="text.secondary" gutterBottom>
                Conversation State: {session.conversationState}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Script Step: {session.currentScriptStep} / {session.scriptSteps?.length || 0}
              </Typography>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} md={6}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                <AnalyticsIcon sx={{ mr: 1 }} />
                Session Stats
              </Typography>
              
              <Box mb={1}>
                <Typography variant="body2" color="text.secondary">
                  Customer Responses: {session.customerResponses?.length || 0}
                </Typography>
              </Box>
              <Box mb={1}>
                <Typography variant="body2" color="text.secondary">
                  Audio Queue: {session.audioQueue?.length || 0} items
                </Typography>
              </Box>
              <Box mb={1}>
                <Typography variant="body2" color="text.secondary">
                  Last Activity: {session.lastActivity ? new Date(session.lastActivity).toLocaleTimeString() : 'N/A'}
                </Typography>
              </Box>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Script Progress */}
      {session.scriptSteps && session.scriptSteps.length > 0 && (
        <Card sx={{ mt: 2 }}>
          <CardContent>
            <Typography variant="h6" gutterBottom>
              Script Progress
            </Typography>
            
            <LinearProgress 
              variant="determinate" 
              value={(session.currentScriptStep / session.scriptSteps.length) * 100}
              sx={{ mb: 2, height: 8, borderRadius: 4 }}
            />
            
            <List dense>
              {session.scriptSteps.slice(0, 5).map((step, index) => (
                <ListItem 
                  key={step.id} 
                  sx={{ 
                    bgcolor: index === session.currentScriptStep ? 'action.selected' : 'transparent',
                    borderRadius: 1,
                    mb: 1
                  }}
                >
                  <ListItemIcon>
                    <Chip
                      label={step.id}
                      size="small"
                      color={index === session.currentScriptStep ? 'primary' : 'default'}
                    />
                  </ListItemIcon>
                  <ListItemText
                    primary={step.message}
                    secondary={`Expected: ${step.expectedResponse}`}
                  />
                </ListItem>
              ))}
              {session.scriptSteps.length > 5 && (
                <Typography variant="body2" color="text.secondary" align="center">
                  ... and {session.scriptSteps.length - 5} more steps
                </Typography>
              )}
            </List>
          </CardContent>
        </Card>
      )}

      {/* Customer Responses */}
      {session.customerResponses && session.customerResponses.length > 0 && (
        <Card sx={{ mt: 2 }}>
          <CardContent>
            <Typography variant="h6" gutterBottom>
              Recent Customer Responses
            </Typography>
            
            <TableContainer>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>Time</TableCell>
                    <TableCell>Response</TableCell>
                    <TableCell>Confidence</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {session.customerResponses.slice(-5).map((response, index) => (
                    <TableRow key={index}>
                      <TableCell>
                        {new Date(response.timestamp).toLocaleTimeString()}
                      </TableCell>
                      <TableCell>{response.text}</TableCell>
                      <TableCell>
                        <Chip
                          label={`${Math.round(response.confidence * 100)}%`}
                          size="small"
                          color={response.confidence > 0.8 ? 'success' : response.confidence > 0.6 ? 'warning' : 'error'}
                        />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          </CardContent>
        </Card>
      )}

      {/* Action Buttons */}
      <Box display="flex" justifyContent="flex-end" gap={2} mt={3}>
        <Button
          variant="outlined"
          onClick={onClose}
        >
          Close Monitor
        </Button>
        <Button
          variant="contained"
          color="error"
          startIcon={<EndCallIcon />}
          onClick={handleEndSession}
        >
          End Session
        </Button>
      </Box>
    </Box>
  );
};

export default BotSessionMonitor;
