import React, { useState, useEffect } from 'react';
import {
  Container,
  Grid,
  Paper,
  Typography,
  Card,
  CardContent,
  Box,
  Button,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow
} from '@mui/material';
import { styled } from '@mui/material/styles';
import { useNavigate } from 'react-router-dom';
import { collection, getDocs, query, where } from 'firebase/firestore';
import { db } from '../config/firebase';
import { apiService } from '../services/apiService';

const StyledCard = styled(Card)(({ theme }) => ({
  height: '100%',
  display: 'flex',
  flexDirection: 'column',
  transition: 'transform 0.2s',
  '&:hover': {
    transform: 'translateY(-4px)',
  },
}));

const StatCard = ({ title, value, color = 'primary' }) => (
  <StyledCard>
    <CardContent>
      <Typography variant="h6" component="h2" color="textSecondary" gutterBottom>
        {title}
      </Typography>
      <Typography variant="h4" component="p" color={color}>
        {value}
      </Typography>
    </CardContent>
  </StyledCard>
);

const Dashboard = () => {
  const navigate = useNavigate();
  const [stats, setStats] = useState({
    totalBots: 0,
    activeBots: 0,
    totalCalls: 0,
    successfulCalls: 0
  });
  const [recentActivity, setRecentActivity] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        // Fetch bot statistics from Firebase
        const botsSnapshot = await getDocs(collection(db, 'bots'));
        const bots = botsSnapshot.docs.map(doc => doc.data());
        const activeBots = bots.filter(bot => bot.isActive).length;

        // Update stats with Firebase data
        setStats(prevStats => ({
          ...prevStats,
          totalBots: bots.length,
          activeBots: activeBots
        }));

        // Try to fetch call statistics from API (if available)
        try {
          const statsResponse = await apiService.getDashboardStats();
          // Only use call-related stats from API, ignore campaign/agent stats
          const callStats = {
            totalCalls: statsResponse.data.totalCalls || 0,
            successfulCalls: statsResponse.data.successfulCalls || 0
          };
          setStats(prevStats => ({
            ...prevStats,
            ...callStats,
            totalBots: bots.length,
            activeBots: activeBots
          }));
        } catch (apiError) {
          console.log('API stats not available, using Firebase data only');
        }

        // Generate bot-focused recent activity
        const botActivities = [];
        
        // Add recent bot creation activity
        if (bots.length > 0) {
          botActivities.push({
            timestamp: new Date().toISOString(),
            type: 'System Status',
            status: 'success',
            details: `${bots.length} total bots configured in system`
          });
        }
        
        // Add active bots status
        if (activeBots > 0) {
          botActivities.push({
            timestamp: new Date(Date.now() - 300000).toISOString(),
            type: 'Bot Status Update',
            status: 'success',
            details: `${activeBots} bots currently active and running`
          });
        } else {
          botActivities.push({
            timestamp: new Date(Date.now() - 300000).toISOString(),
            type: 'Bot Status',
            status: 'warning',
            details: 'No active bots currently running'
          });
        }
        
        setRecentActivity(botActivities);
      } catch (error) {
        console.error('Error fetching dashboard data:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchDashboardData();
  }, []);

  if (loading) {
    return (
      <Container maxWidth="lg" sx={{ mt: 4, mb: 4 }}>
        <Typography variant="h4" component="h1" gutterBottom>
          Loading Dashboard...
        </Typography>
      </Container>
    );
  }

  return (
    <Container maxWidth="lg" sx={{ mt: 4, mb: 4 }}>
      <Typography variant="h4" component="h1" gutterBottom>
        Dashboard
      </Typography>
      
      {/* Bot Statistics Cards */}
      <Grid container spacing={3} sx={{ mb: 3 }}>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard title="Total Bots" value={stats.totalBots} color="primary" />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard title="Active Bots" value={stats.activeBots} color="success" />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard title="Total Calls" value={stats.totalCalls} color="warning" />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard title="Successful Calls" value={stats.successfulCalls} color="success" />
        </Grid>
      </Grid>

      {/* Bot Activity */}
      <Paper sx={{ p: 2, mb: 3 }}>
        <Box display="flex" justifyContent="space-between" alignItems="center" mb={2}>
          <Typography variant="h6" component="h2">
            Bot System Status
          </Typography>
          <Button variant="outlined" size="small" onClick={() => navigate('/bots')}>
            View All Bots
          </Button>
        </Box>
        <TableContainer>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>Time</TableCell>
                <TableCell>Activity</TableCell>
                <TableCell>Status</TableCell>
                <TableCell>Details</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {recentActivity.map((activity, index) => (
                <TableRow key={index}>
                  <TableCell>{new Date(activity.timestamp).toLocaleString()}</TableCell>
                  <TableCell>{activity.type}</TableCell>
                  <TableCell>
                    <Typography
                      variant="body2"
                      color={
                        activity.status === 'success' ? 'success.main' : 
                        activity.status === 'warning' ? 'warning.main' : 'error.main'
                      }
                    >
                      {activity.status}
                    </Typography>
                  </TableCell>
                  <TableCell>{activity.details}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>

      {/* Quick Actions */}
      <Paper sx={{ p: 2 }}>
        <Typography variant="h6" component="h2" gutterBottom>
          Quick Actions
        </Typography>
        <Grid container spacing={2}>
          <Grid item xs={12} sm={6} md={3}>
            <Button variant="contained" fullWidth onClick={() => navigate('/bots/create')}>
              Create New Bot
            </Button>
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <Button variant="outlined" fullWidth onClick={() => navigate('/campaigns')}>
              Manage Campaigns
            </Button>
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <Button variant="outlined" fullWidth onClick={() => navigate('/agents')}>
              Manage Agents
            </Button>
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <Button variant="contained" fullWidth onClick={() => navigate('/bots')}>
              View All Bots
            </Button>
          </Grid>
        </Grid>
      </Paper>
    </Container>
  );
};

export default Dashboard;
