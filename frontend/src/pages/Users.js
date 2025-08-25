import React, { useState, useEffect } from 'react';
import { 
  Container, Box, Typography, Card, CardContent, 
  Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
  Paper, CircularProgress, Alert, Chip, Button, Grid, Avatar
} from '@mui/material';
import RefreshIcon from '@mui/icons-material/Refresh';
import PersonIcon from '@mui/icons-material/Person';
import AdminPanelSettingsIcon from '@mui/icons-material/AdminPanelSettings';
import { apiService } from '../services/apiService';

const Users = () => {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [stats, setStats] = useState({
    totalUsers: 0,
    adminUsers: 0,
    agentUsers: 0
  });

  const fetchUsers = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await apiService.getVicidialUsers();
      const data = response.data;
      
      setUsers(data.users || []);
      setStats({
        totalUsers: data.totalUsers || 0,
        adminUsers: data.adminUsers || 0,
        agentUsers: data.agentUsers || 0
      });
      setLastUpdated(new Date());
    } catch (err) {
      console.error('Failed to fetch users:', err);
      setError(err.response?.data?.message || 'Failed to fetch users');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const getStatusColor = (status) => {
    switch (status?.toLowerCase()) {
      case 'active':
        return 'success';
      case 'inactive':
        return 'error';
      default:
        return 'default';
    }
  };

  const getUserTypeIcon = (userType, isAdmin) => {
    if (isAdmin || userType === 'admin') {
      return <AdminPanelSettingsIcon sx={{ color: '#ff9800' }} />;
    }
    return <PersonIcon sx={{ color: '#2196f3' }} />;
  };

  const getUserTypeColor = (userType, isAdmin) => {
    if (isAdmin || userType === 'admin') {
      return 'warning';
    }
    return 'primary';
  };

  return (
    <Container maxWidth="lg">
      <Box mt={4}>
        {/* Header Section */}
        <Grid container spacing={2} alignItems="center" mb={3}>
          <Grid item xs={12} sm={6}>
            <Typography variant="h4" component="h1">
              Users
            </Typography>
            {lastUpdated && (
              <Typography variant="body2" color="text.secondary">
                Last updated: {lastUpdated.toLocaleString()}
              </Typography>
            )}
          </Grid>
          <Grid item xs={12} sm={6} sx={{ textAlign: { sm: 'right' } }}>
            <Button
              variant="contained"
              startIcon={<RefreshIcon />}
              onClick={fetchUsers}
              disabled={loading}
            >
              Refresh
            </Button>
          </Grid>
        </Grid>

        {/* Stats Cards */}
        <Grid container spacing={3} mb={3}>
          <Grid item xs={12} sm={4}>
            <Card>
              <CardContent sx={{ textAlign: 'center' }}>
                <Typography variant="h4" color="primary">
                  {stats.totalUsers}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Total Users
                </Typography>
              </CardContent>
            </Card>
          </Grid>
          <Grid item xs={12} sm={4}>
            <Card>
              <CardContent sx={{ textAlign: 'center' }}>
                <Typography variant="h4" color="warning.main">
                  {stats.adminUsers}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Administrators
                </Typography>
              </CardContent>
            </Card>
          </Grid>
          <Grid item xs={12} sm={4}>
            <Card>
              <CardContent sx={{ textAlign: 'center' }}>
                <Typography variant="h4" color="info.main">
                  {stats.agentUsers}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Agents
                </Typography>
              </CardContent>
            </Card>
          </Grid>
        </Grid>

        {error && (
          <Alert severity="error" sx={{ mb: 3 }}>
            {error}
          </Alert>
        )}

        {/* Users Table */}
        <Card>
          <CardContent>
            {loading ? (
              <Box display="flex" justifyContent="center" p={4}>
                <CircularProgress />
              </Box>
            ) : users.length === 0 ? (
              <Typography variant="body1" textAlign="center" p={4}>
                No users found
              </Typography>
            ) : (
              <>
                <Typography variant="h6" component="h2" mb={2}>
                  User List ({users.length} users)
                </Typography>
                <TableContainer component={Paper} variant="outlined">
                  <Table>
                    <TableHead>
                      <TableRow>
                        <TableCell><strong>User ID</strong></TableCell>
                        <TableCell><strong>Full Name</strong></TableCell>
                        <TableCell><strong>User Type</strong></TableCell>
                        <TableCell><strong>Level</strong></TableCell>
                        <TableCell><strong>Group</strong></TableCell>
                        <TableCell><strong>Status</strong></TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {users.map((user) => (
                        <TableRow key={user.id} hover>
                          <TableCell>
                            <Box display="flex" alignItems="center" gap={1}>
                              <Avatar sx={{ width: 32, height: 32, bgcolor: user.isAdmin ? 'warning.main' : 'primary.main' }}>
                                {getUserTypeIcon(user.userType, user.isAdmin)}
                              </Avatar>
                              {user.id}
                            </Box>
                          </TableCell>
                          <TableCell>{user.fullName || user.name}</TableCell>
                          <TableCell>
                            <Chip
                              label={user.isAdmin ? 'Administrator' : 'Agent'}
                              color={getUserTypeColor(user.userType, user.isAdmin)}
                              size="small"
                              icon={getUserTypeIcon(user.userType, user.isAdmin)}
                            />
                          </TableCell>
                          <TableCell>{user.level}</TableCell>
                          <TableCell>{user.group}</TableCell>
                          <TableCell>
                            <Chip
                              label={user.status || 'Unknown'}
                              color={getStatusColor(user.status)}
                              size="small"
                            />
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              </>
            )}
          </CardContent>
        </Card>
      </Box>
    </Container>
  );
};

export default Users;
