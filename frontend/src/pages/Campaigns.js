import React, { useState, useEffect } from 'react';
import { 
  Container, Box, Typography, Card, CardContent, 
  Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
  Paper, CircularProgress, Alert, Chip, Button, Grid
} from '@mui/material';
import RefreshIcon from '@mui/icons-material/Refresh';
import { apiService } from '../services/apiService';

const Campaigns = () => {
  const [campaigns, setCampaigns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [lastUpdated, setLastUpdated] = useState(null);

  const fetchCampaigns = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await apiService.getVicidialCampaigns();
      setCampaigns(response.data.campaigns || []);
      setLastUpdated(new Date());
    } catch (err) {
      console.error('Failed to fetch campaigns:', err);
      setError(err.response?.data?.message || 'Failed to fetch campaigns');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCampaigns();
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
              Campaigns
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
              onClick={fetchCampaigns}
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
            ) : campaigns.length === 0 ? (
              <Typography variant="body1" textAlign="center" p={4}>
                No campaigns found
              </Typography>
            ) : (
              <>
                <Typography variant="h6" component="h2" mb={2}>
                  Campaign List ({campaigns.length} campaigns)
                </Typography>
                <TableContainer component={Paper} variant="outlined">
                  <Table>
                    <TableHead>
                      <TableRow>
                        <TableCell><strong>Campaign ID</strong></TableCell>
                        <TableCell><strong>Name</strong></TableCell>
                        <TableCell><strong>Status</strong></TableCell>
                        <TableCell><strong>Full Name</strong></TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {campaigns.map((campaign) => (
                        <TableRow key={campaign.id} hover>
                          <TableCell>{campaign.id}</TableCell>
                          <TableCell>{campaign.name}</TableCell>
                          <TableCell>
                            <Chip
                              label={campaign.status || 'Unknown'}
                              color={getStatusColor(campaign.status)}
                              size="small"
                            />
                          </TableCell>
                          <TableCell>{campaign.fullName || `${campaign.id} - ${campaign.name}`}</TableCell>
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

export default Campaigns;
