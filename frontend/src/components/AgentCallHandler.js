import React, { useState, useEffect } from 'react';
import {
  Card,
  CardContent,
  CardActions,
  Typography,
  Button,
  Box,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Chip,
  Grid,
  Alert,
  IconButton,
  Tooltip
} from '@mui/material';
import {
  Phone as PhoneIcon,
  PhoneDisabled as RejectIcon,
  CallSplit as TransferIcon,
  SmartToy as BotIcon,
  PhoneDisabled
} from '@mui/icons-material';
import { apiService } from '../services/apiService';
import authService from '../services/authService';

const AgentCallHandler = ({ assignment, onCallAction }) => {
  const [incomingCalls, setIncomingCalls] = useState([]);
  const [activeCall, setActiveCall] = useState(null);
  const [callDetailsOpen, setCallDetailsOpen] = useState(false);
  const [selectedCall, setSelectedCall] = useState(null);

  // Simulate incoming calls for demo - in real implementation, this would come from WebSocket
  useEffect(() => {
    if (assignment) {
      const interval = setInterval(() => {
        // Simulate random incoming calls
        if (Math.random() < 0.1) { // 10% chance every 5 seconds
          const mockCall = {
            callId: `call_${Date.now()}`,
            botId: assignment.botId,
            agentId: assignment.agentId,
            callerInfo: {
              callerId: `555-${Math.floor(Math.random() * 9000) + 1000}`,
              callerName: `Caller ${Math.floor(Math.random() * 100)}`,
              campaignId: assignment.campaignId
            },
            receivedAt: new Date(),
            status: 'presented_to_agent',
            timeRemaining: 30 // 30 seconds to respond
          };
          
          setIncomingCalls(prev => {
            // Only add if not already exists
            const exists = prev.find(call => call.callId === mockCall.callId);
            return exists ? prev : [...prev, mockCall];
          });
        }
      }, 5000);

      return () => clearInterval(interval);
    }
  }, [assignment]);

  // Handle call timeout
  useEffect(() => {
    const interval = setInterval(() => {
      setIncomingCalls(prev => {
        return prev.map(call => {
          if (call.timeRemaining > 0) {
            return { ...call, timeRemaining: call.timeRemaining - 1 };
          } else {
            // Auto-transfer to bot on timeout
            handleCallAction(call.callId, 'transfer_to_bot');
            return null;
          }
        }).filter(Boolean);
      });
    }, 1000);

    return () => clearInterval(interval);
  }, []);

  const handleCallAction = async (callId, action) => {
    try {
      await apiService.handleCallAction({ callId, action });
      
      // Remove call from incoming calls
      setIncomingCalls(prev => prev.filter(call => call.callId !== callId));
      
      if (action === 'accept') {
        const call = incomingCalls.find(c => c.callId === callId);
        setActiveCall({ ...call, status: 'accepted', startTime: new Date() });
      }
      
      // Notify parent component
      if (onCallAction) {
        onCallAction(callId, action);
      }
    } catch (error) {
      console.error('Error performing call action:', error);
    }
  };

  const handleEndActiveCall = () => {
    setActiveCall(null);
  };

  const openCallDetails = (call) => {
    setSelectedCall(call);
    setCallDetailsOpen(true);
  };

  const renderIncomingCall = (call) => (
    <Card key={call.callId} sx={{ mb: 2, border: '2px solid #ff9800' }}>
      <CardContent>
        <Box display="flex" justifyContent="space-between" alignItems="center">
          <Box>
            <Typography variant="h6" color="primary">
              Incoming Call
            </Typography>
            <Typography variant="body2" color="textSecondary">
              From: {call.callerInfo.callerName || call.callerInfo.callerId}
            </Typography>
            <Typography variant="body2" color="textSecondary">
              Bot: {assignment?.botName || 'Assigned Bot'}
            </Typography>
            <Box sx={{ mt: 1 }}>
              <Chip 
                label={`${call.timeRemaining}s remaining`}
                color={call.timeRemaining <= 10 ? 'error' : 'warning'}
                size="small"
              />
            </Box>
          </Box>
          <Box display="flex" flexDirection="column" gap={1}>
            <Tooltip title="Accept Call">
              <IconButton 
                color="success"
                onClick={() => handleCallAction(call.callId, 'accept')}
                size="large"
              >
                <PhoneIcon />
              </IconButton>
            </Tooltip>
            <Tooltip title="Reject Call - Send to Bot">
              <IconButton 
                color="error"
                onClick={() => handleCallAction(call.callId, 'reject')}
                size="large"
              >
                <RejectIcon />
              </IconButton>
            </Tooltip>
            <Tooltip title="Transfer to Bot">
              <IconButton 
                color="primary"
                onClick={() => handleCallAction(call.callId, 'transfer_to_bot')}
                size="large"
              >
                <BotIcon />
              </IconButton>
            </Tooltip>
          </Box>
        </Box>
      </CardContent>
      <CardActions>
        <Button 
          size="small" 
          onClick={() => openCallDetails(call)}
        >
          View Details
        </Button>
      </CardActions>
    </Card>
  );

  const renderActiveCall = () => (
    <Card sx={{ mb: 2, border: '2px solid #4caf50' }}>
      <CardContent>
        <Box display="flex" justifyContent="space-between" alignItems="center">
          <Box>
            <Typography variant="h6" color="success.main">
              Active Call
            </Typography>
            <Typography variant="body1">
              {activeCall.callerInfo.callerName || activeCall.callerInfo.callerId}
            </Typography>
            <Typography variant="body2" color="textSecondary">
              Duration: {Math.floor((new Date() - activeCall.startTime) / 1000)}s
            </Typography>
          </Box>
          <Box display="flex" gap={1}>
            <Button 
              variant="contained" 
              color="error"
              startIcon={<PhoneDisabled />}
              onClick={handleEndActiveCall}
            >
              End Call
            </Button>
            <Button 
              variant="outlined"
              startIcon={<TransferIcon />}
              onClick={() => handleCallAction(activeCall.callId, 'transfer_to_bot')}
            >
              Transfer to Bot
            </Button>
          </Box>
        </Box>
      </CardContent>
    </Card>
  );

  if (!assignment) {
    return (
      <Alert severity="info">
        No bot assignment found. Please ensure you have an active bot assignment.
      </Alert>
    );
  }

  return (
    <Box>
      <Typography variant="h6" gutterBottom>
        Call Handler - Bot: {assignment.botName}
      </Typography>
      
      {/* Active Call */}
      {activeCall && renderActiveCall()}
      
      {/* Incoming Calls */}
      {incomingCalls.map(renderIncomingCall)}
      
      {incomingCalls.length === 0 && !activeCall && (
        <Card sx={{ textAlign: 'center', p: 4 }}>
          <BotIcon sx={{ fontSize: 64, color: 'text.secondary', mb: 2 }} />
          <Typography variant="h6" color="textSecondary">
            Ready to receive calls
          </Typography>
          <Typography variant="body2" color="textSecondary">
            Bot "{assignment.botName}" is ready to handle incoming calls
          </Typography>
        </Card>
      )}

      {/* Call Details Dialog */}
      <Dialog open={callDetailsOpen} onClose={() => setCallDetailsOpen(false)}>
        <DialogTitle>Call Details</DialogTitle>
        <DialogContent>
          {selectedCall && (
            <Grid container spacing={2}>
              <Grid item xs={12}>
                <Typography><strong>Call ID:</strong> {selectedCall.callId}</Typography>
              </Grid>
              <Grid item xs={12}>
                <Typography><strong>Caller:</strong> {selectedCall.callerInfo.callerName}</Typography>
              </Grid>
              <Grid item xs={12}>
                <Typography><strong>Phone:</strong> {selectedCall.callerInfo.callerId}</Typography>
              </Grid>
              <Grid item xs={12}>
                <Typography><strong>Campaign:</strong> {selectedCall.callerInfo.campaignId}</Typography>
              </Grid>
              <Grid item xs={12}>
                <Typography><strong>Received:</strong> {selectedCall.receivedAt.toLocaleString()}</Typography>
              </Grid>
              <Grid item xs={12}>
                <Typography><strong>Status:</strong> {selectedCall.status}</Typography>
              </Grid>
            </Grid>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setCallDetailsOpen(false)}>Close</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default AgentCallHandler;
