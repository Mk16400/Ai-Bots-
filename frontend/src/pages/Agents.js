import React, { useState, useEffect } from 'react';
import { 
  Container, Box, Typography, Card, CardContent, 
  Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
  Paper, CircularProgress, Alert, Chip, Button, Grid
} from '@mui/material';
import RefreshIcon from '@mui/icons-material/Refresh';
import { apiService } from '../services/apiService';

const Agents = () => {
  const [agents, setAgents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [lastUpdated, setLastUpdated] = useState(null);

  const fetchAgents = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await apiService.getVicidialAgents();
      setAgents(response.data.agents || []);
      setLastUpdated(new Date());
    } catch (err) {
      console.error('Failed to fetch agents:', err);
      setError(err.response?.data?.message || 'Failed to fetch agents');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAgents();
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

  return (
    <Container maxWidth="lg">
      <Box mt={4}>
        <Grid container spacing={2} alignItems="center" mb={3}>
          <Grid item xs={12} sm={6}>
            <Typography variant="h4" component="h1">
              Agents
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
              onClick={fetchAgents}
              disabled={loading}
            >
              Refresh
            </Button>
          </Grid>
        </Grid>

        {error && (
          <Alert severity="error" sx={{ mb: 3 }}>
            {error}
          </Alert>
        )}

        <Card>
          <CardContent>
            {loading ? (
              <Box display="flex" justifyContent="center" p={4}>
                <CircularProgress />
              </Box>
            ) : agents.length === 0 ? (
              <Typography variant="body1" textAlign="center" p={4}>
                No agents found
              </Typography>
            ) : (
              <>
                <Typography variant="h6" component="h2" mb={2}>
                  Agent List ({agents.length} agents)
                </Typography>
                <TableContainer component={Paper} variant="outlined">
                  <Table>
                    <TableHead>
                      <TableRow>
                        <TableCell><strong>Agent ID</strong></TableCell>
                        <TableCell><strong>Name</strong></TableCell>
                        <TableCell><strong>Level</strong></TableCell>
                        <TableCell><strong>Group</strong></TableCell>
                        <TableCell><strong>Status</strong></TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {agents.map((agent) => (
                        <TableRow key={agent.id} hover>
                          <TableCell>{agent.id}</TableCell>
                          <TableCell>{agent.name}</TableCell>
                          <TableCell>{agent.level || '1'}</TableCell>
                          <TableCell>{agent.group || 'Agents'}</TableCell>
                          <TableCell>
                            <Chip
                              label={agent.status || 'Unknown'}
                              color={getStatusColor(agent.status)}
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

export default Agents;
