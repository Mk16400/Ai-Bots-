import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Container,
  Box,
  Typography,
  Button,
  TextField,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Switch,
  FormControlLabel,
  Grid,
  Card,
  CardContent,
  Alert,
  Snackbar,
  Chip,
  CircularProgress,
  Slider,
  Accordion,
  AccordionSummary,
  AccordionDetails
} from '@mui/material';
import {
  ArrowBack as ArrowBackIcon,
  Mic as MicIcon,
  VolumeUp as VolumeUpIcon,
  Add as AddIcon,
  ExpandMore as ExpandMoreIcon,
  Tune as TuneIcon
} from '@mui/icons-material';
import { collection, addDoc } from 'firebase/firestore';
import { db } from '../config/firebase';

// Get base URL from environment or default to localhost
const BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:5000';

const CreateBot = () => {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    voice: 'en-US-Wavenet-F',
    language: 'en-US',
    script: '',
    isActive: false,
    intents: [],
    assignedAgent: null,
    campaign: null,
    speechSpeed: 1.0,
    pitch: 0.0,
    volumeGain: 0.0
  });
  
  // Working Google Cloud voices (matching the ones in Quick Assign)
  const [googleVoices] = useState([
    { name: "en-US-Standard-A", gender: "FEMALE", languageCode: "en-US", description: "US English - Standard A (Female)", category: "Standard" },
    { name: "en-US-Standard-B", gender: "MALE", languageCode: "en-US", description: "US English - Standard B (Male)", category: "Standard" },
    { name: "en-US-Standard-C", gender: "FEMALE", languageCode: "en-US", description: "US English - Standard C (Female)", category: "Standard" },
    { name: "en-US-Standard-D", gender: "MALE", languageCode: "en-US", description: "US English - Standard D (Male)", category: "Standard" },
    { name: "en-US-Neural2-A", gender: "FEMALE", languageCode: "en-US", description: "US English - Neural2 A (Female)", category: "Neural2" },
    { name: "en-US-Neural2-C", gender: "FEMALE", languageCode: "en-US", description: "US English - Neural2 C (Female)", category: "Neural2" },
    { name: "en-US-Neural2-D", gender: "MALE", languageCode: "en-US", description: "US English - Neural2 D (Male)", category: "Neural2" },
    { name: "en-US-Neural2-E", gender: "FEMALE", languageCode: "en-US", description: "US English - Neural2 E (Female)", category: "Neural2" },
    { name: "en-US-Neural2-F", gender: "FEMALE", languageCode: "en-US", description: "US English - Neural2 F (Female)", category: "Neural2" },
    { name: "en-US-Neural2-G", gender: "FEMALE", languageCode: "en-US", description: "US English - Neural2 G (Female)", category: "Neural2" },
    { name: "en-US-Neural2-H", gender: "FEMALE", languageCode: "en-US", description: "US English - Neural2 H (Female)", category: "Neural2" },
    { name: "en-US-Neural2-I", gender: "MALE", languageCode: "en-US", description: "US English - Neural2 I (Male)", category: "Neural2" },
    { name: "en-US-Neural2-J", gender: "MALE", languageCode: "en-US", description: "US English - Neural2 J (Male)", category: "Neural2" },
    { name: "en-US-Wavenet-A", gender: "MALE", languageCode: "en-US", description: "US English - WaveNet A (Male Premium)", category: "WaveNet" },
    { name: "en-US-Wavenet-B", gender: "MALE", languageCode: "en-US", description: "US English - WaveNet B (Male Premium)", category: "WaveNet" },
    { name: "en-US-Wavenet-C", gender: "FEMALE", languageCode: "en-US", description: "US English - WaveNet C (Female Premium)", category: "WaveNet" },
    { name: "en-US-Wavenet-D", gender: "MALE", languageCode: "en-US", description: "US English - WaveNet D (Male Premium)", category: "WaveNet" },
    { name: "en-US-Wavenet-E", gender: "FEMALE", languageCode: "en-US", description: "US English - WaveNet E (Female Premium)", category: "WaveNet" },
    { name: "en-US-Wavenet-F", gender: "FEMALE", languageCode: "en-US", description: "US English - WaveNet F (Female Premium)", category: "WaveNet" },
    { name: "en-GB-Neural2-A", gender: "FEMALE", languageCode: "en-GB", description: "UK English - Neural2 A (Female)", category: "Neural2" },
    { name: "en-GB-Neural2-B", gender: "MALE", languageCode: "en-GB", description: "UK English - Neural2 B (Male)", category: "Neural2" },
    { name: "en-GB-Neural2-C", gender: "FEMALE", languageCode: "en-GB", description: "UK English - Neural2 C (Female)", category: "Neural2" },
    { name: "en-GB-Neural2-D", gender: "MALE", languageCode: "en-GB", description: "UK English - Neural2 D (Male)", category: "Neural2" }
  ]);
  
  const [languages] = useState([
    { code: 'en-US', name: 'English (US)' },
    { code: 'en-GB', name: 'English (UK)' },
    { code: 'es-US', name: 'Spanish (US)' },
    { code: 'fr-CA', name: 'French (Canada)' },
    { code: 'de-DE', name: 'German' },
    { code: 'it-IT', name: 'Italian' }
  ]);
  
  const [loading, setLoading] = useState(false);
  const [isTesting, setIsTesting] = useState(false);
  const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'success' });

  const showSnackbar = (message, severity = 'success') => {
    setSnackbar({ open: true, message, severity });
  };

  const handleCloseSnackbar = () => {
    setSnackbar({ ...snackbar, open: false });
  };

  const handleFormChange = (field, value) => {
    setFormData({ ...formData, [field]: value });
  };

  const handleTestVoice = async () => {
    const text = formData.script.trim();
    if (!text) {
      showSnackbar('Please enter a script first.', 'warning');
      return;
    }

    try {
      setIsTesting(true);
      setSnackbar({ type: "", message: "" });

      // Get first line of script for testing
      const testText = text.split('\n')[0].trim() || text.substring(0, 100);

      // Fire the TTS request
      const res = await fetch(`${BASE_URL}/api/test-voice?cb=${Date.now()}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: testText, voice: formData.voice }),
      });

      // Read raw body (to catch empty or non-JSON)
      const raw = await res.text();
      console.log('🗣️  /test-voice raw response:', raw);

      // Try to parse
      let data;
      try {
        data = JSON.parse(raw);
      } catch {
        throw new Error(`Invalid JSON response: ${raw}`);
      }

      // If error status, throw using JSON payload
      if (!res.ok) {
        throw new Error(data.error || `Voice test failed (status ${res.status})`);
      }

      // Play the sample - try multiple formats
      showSnackbar('Playing sample audio…', 'info');
      
      let audio = null;
      
      // Try to play from base64 data if available
      if (data.audioData && data.audioData.base64) {
        try {
          const audioBlob = new Blob(
            [Uint8Array.from(atob(data.audioData.base64), c => c.charCodeAt(0))],
            { type: data.audioData.mimeType || 'audio/mpeg' }
          );
          const audioUrl = URL.createObjectURL(audioBlob);
          audio = new Audio(audioUrl);
          
          // Clean up URL after playing
          audio.addEventListener('ended', () => {
            URL.revokeObjectURL(audioUrl);
          });
        } catch (base64Error) {
          console.warn('Failed to play from base64, falling back to file URL:', base64Error);
          audio = new Audio(`${BASE_URL}${data.audioPath}?cb=${Date.now()}`);
        }
      } else if (data.audioPath) {
        // Fallback to audio file path
        audio = new Audio(`${BASE_URL}${data.audioPath}?cb=${Date.now()}`);
      } else {
        throw new Error('No audio data received');
      }
      
      // Play the audio
      await audio.play();
      
      showSnackbar(`Voice test successful using ${data.voice?.name || formData.voice}`, 'success');
      
    } catch (err) {
      console.error('Voice test error:', err);
      showSnackbar(`Voice test error: ${err.message}`, 'error');
    } finally {
      setIsTesting(false);
    }
  };

  const handleCreateBot = async () => {
    if (!formData.name.trim()) {
      showSnackbar('Bot name is required', 'error');
      return;
    }

    if (!formData.script.trim()) {
      showSnackbar('Script cannot be empty', 'error');
      return;
    }

    setLoading(true);
    try {
      // Split script into lines for processing
      const scriptLines = formData.script
        .split("\n")
        .map((l) => l.trim())
        .filter(Boolean);

      await addDoc(collection(db, 'bots'), {
        ...formData,
        script: scriptLines,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      });
      showSnackbar('Bot created successfully!');
      setTimeout(() => {
        navigate('/bots');
      }, 2000);
    } catch (error) {
      console.error('Error creating bot:', error);
      showSnackbar('Error creating bot', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Container maxWidth="lg" sx={{ mt: 4, mb: 4 }}>
      <Box display="flex" alignItems="center" mb={3}>
        <Button
          startIcon={<ArrowBackIcon />}
          onClick={() => navigate('/bots')}
          sx={{ mr: 2 }}
        >
          Back to Bots
        </Button>
        <Typography variant="h4" component="h1">
          Create New Bot
        </Typography>
      </Box>

      {/* Main notification area */}
      {snackbar.message && (
        <Alert 
          severity={snackbar.severity} 
          sx={{ mb: 3 }}
          onClose={handleCloseSnackbar}
        >
          {snackbar.message}
        </Alert>
      )}

      <Card>
        <CardContent>
          <Typography variant="h6" gutterBottom sx={{ color: 'primary.main' }}>
            🤖 Create New Bot
          </Typography>
          
          <Grid container spacing={3}>
            {/* Bot Name */}
            <Grid item xs={12}>
              <TextField
                fullWidth
                label="Bot ID"
                value={formData.name}
                onChange={(e) => handleFormChange('name', e.target.value)}
                required
                error={!formData.name.trim()}
                helperText={!formData.name.trim() ? 'Bot ID is required' : 'Unique bot identifier'}
                placeholder="unique bot identifier"
              />
            </Grid>

            {/* Script */}
            <Grid item xs={12}>
              <TextField
                fullWidth
                label="Script (one line per prompt)"
                value={formData.script}
                onChange={(e) => handleFormChange('script', e.target.value)}
                multiline
                rows={8}
                placeholder="Hello\nHow can I help you today?"
                helperText="Enter your bot's conversation script, one line per prompt"
              />
            </Grid>

            {/* Voice Selection */}
            <Grid item xs={12}>
              <Box display="flex" alignItems="center" mb={2}>
                <MicIcon sx={{ mr: 1, color: 'primary.main' }} />
                <Typography variant="h6" component="h3">
                  Bot Voice Selection
                </Typography>
              </Box>
              
              <FormControl fullWidth>
                <InputLabel>Select Voice</InputLabel>
                <Select
                  value={formData.voice}
                  onChange={(e) => handleFormChange('voice', e.target.value)}
                  label="Select Voice"
                  MenuProps={{
                    PaperProps: {
                      style: {
                        maxHeight: 400,
                        width: 500
                      }
                    }
                  }}
                >
                  {/* Standard Voices */}
                  <MenuItem disabled sx={{ fontWeight: 'bold', backgroundColor: 'primary.main', color: 'white' }}>
                    Standard Voices (Free)
                  </MenuItem>
                  {googleVoices.filter(voice => voice.category === 'Standard').map((voice) => (
                    <MenuItem key={voice.name} value={voice.name} sx={{ pl: 3 }}>
                      <Box display="flex" alignItems="center" justifyContent="space-between" width="100%">
                        <Box>
                          <Typography variant="body1" fontWeight="medium">
                            {voice.name}
                          </Typography>
                          <Typography variant="body2" color="text.secondary">
                            {voice.description}
                          </Typography>
                        </Box>
                        <Box display="flex" gap={1}>
                          <Chip 
                            size="small" 
                            label={voice.gender} 
                            color={voice.gender === 'MALE' ? 'primary' : 'secondary'}
                            variant="outlined"
                          />
                          <Chip 
                            size="small" 
                            label="FREE" 
                            color="success"
                            variant="filled"
                          />
                        </Box>
                      </Box>
                    </MenuItem>
                  ))}
                  
                  {/* Neural2 Voices */}
                  <MenuItem disabled sx={{ fontWeight: 'bold', backgroundColor: 'info.main', color: 'white', mt: 1 }}>
                    Neural2 Voices (Enhanced Quality)
                  </MenuItem>
                  {googleVoices.filter(voice => voice.category === 'Neural2').map((voice) => (
                    <MenuItem key={voice.name} value={voice.name} sx={{ pl: 3 }}>
                      <Box display="flex" alignItems="center" justifyContent="space-between" width="100%">
                        <Box>
                          <Typography variant="body1" fontWeight="medium">
                            {voice.name}
                          </Typography>
                          <Typography variant="body2" color="text.secondary">
                            {voice.description}
                          </Typography>
                        </Box>
                        <Box display="flex" gap={1}>
                          <Chip 
                            size="small" 
                            label={voice.gender} 
                            color={voice.gender === 'MALE' ? 'primary' : 'secondary'}
                            variant="outlined"
                          />
                          <Chip 
                            size="small" 
                            label="NEURAL" 
                            color="info"
                            variant="filled"
                          />
                        </Box>
                      </Box>
                    </MenuItem>
                  ))}
                  
                  {/* WaveNet Voices */}
                  <MenuItem disabled sx={{ fontWeight: 'bold', backgroundColor: 'warning.main', color: 'white', mt: 1 }}>
                    WaveNet Voices (Premium Quality)
                  </MenuItem>
                  {googleVoices.filter(voice => voice.category === 'WaveNet').map((voice) => (
                    <MenuItem key={voice.name} value={voice.name} sx={{ pl: 3 }}>
                      <Box display="flex" alignItems="center" justifyContent="space-between" width="100%">
                        <Box>
                          <Typography variant="body1" fontWeight="medium">
                            {voice.name}
                          </Typography>
                          <Typography variant="body2" color="text.secondary">
                            {voice.description}
                          </Typography>
                        </Box>
                        <Box display="flex" gap={1}>
                          <Chip 
                            size="small" 
                            label={voice.gender} 
                            color={voice.gender === 'MALE' ? 'primary' : 'secondary'}
                            variant="outlined"
                          />
                          <Chip 
                            size="small" 
                            label="PREMIUM" 
                            color="warning"
                            variant="filled"
                          />
                        </Box>
                      </Box>
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
              
              {/* Selected Voice Info */}
              <Box sx={{ mt: 2, p: 2, backgroundColor: 'grey.50', borderRadius: 1 }}>
                <Typography variant="body2" color="text.secondary" gutterBottom>
                  Selected Voice:
                </Typography>
                {(() => {
                  const selectedVoice = googleVoices.find(v => v.name === formData.voice);
                  return selectedVoice ? (
                    <Box display="flex" alignItems="center" gap={1}>
                      <Typography variant="body1" fontWeight="medium">
                        {selectedVoice.name}
                      </Typography>
                      <Chip size="small" label={selectedVoice.gender} color={selectedVoice.gender === 'MALE' ? 'primary' : 'secondary'} />
                      <Chip size="small" label={selectedVoice.category} color={
                        selectedVoice.category === 'Standard' ? 'success' :
                        selectedVoice.category === 'Neural2' ? 'info' : 'warning'
                      } />
                      <Typography variant="body2" color="text.secondary">
                        - {selectedVoice.description}
                      </Typography>
                    </Box>
                  ) : null;
                })()}
              </Box>
            </Grid>

            {/* Voice Test Button */}
            <Grid item xs={12}>
              <Button
                variant="outlined"
                color="primary"
                onClick={handleTestVoice}
                disabled={isTesting || !formData.script.trim()}
                startIcon={isTesting ? <CircularProgress size={16} /> : <VolumeUpIcon />}
                sx={{ mb: 2 }}
              >
                {isTesting ? 'Testing…' : 'Test Voice'}
              </Button>
              {!formData.script.trim() && (
                <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                  Enter a script to test the voice
                </Typography>
              )}
            </Grid>

            {/* Advanced Voice Configuration */}
            <Grid item xs={12}>
              <Accordion sx={{ mb: 2 }}>
                <AccordionSummary
                  expandIcon={<ExpandMoreIcon />}
                  aria-controls="voice-config-content"
                  id="voice-config-header"
                >
                  <Box display="flex" alignItems="center">
                    <TuneIcon sx={{ mr: 1, color: 'primary.main' }} />
                    <Typography variant="h6">Advanced Voice Settings</Typography>
                  </Box>
                </AccordionSummary>
                <AccordionDetails>
                  <Grid container spacing={3}>
                    {/* Speech Speed */}
                    <Grid item xs={12} md={4}>
                      <Typography gutterBottom>Speech Speed</Typography>
                      <Slider
                        value={formData.speechSpeed}
                        onChange={(e, value) => handleFormChange('speechSpeed', value)}
                        min={0.25}
                        max={4.0}
                        step={0.1}
                        marks={[
                          { value: 0.25, label: '0.25x' },
                          { value: 1.0, label: '1.0x' },
                          { value: 2.0, label: '2.0x' },
                          { value: 4.0, label: '4.0x' }
                        ]}
                        valueLabelDisplay="auto"
                        sx={{ mb: 2 }}
                      />
                      <Typography variant="body2" color="text.secondary">
                        Current: {formData.speechSpeed}x (Normal speed is 1.0x)
                      </Typography>
                    </Grid>

                    {/* Pitch */}
                    <Grid item xs={12} md={4}>
                      <Typography gutterBottom>Voice Pitch</Typography>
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
                        valueLabelDisplay="auto"
                        sx={{ mb: 2 }}
                      />
                      <Typography variant="body2" color="text.secondary">
                        Current: {formData.pitch} semitones (0 is natural pitch)
                      </Typography>
                    </Grid>

                    {/* Volume Gain */}
                    <Grid item xs={12} md={4}>
                      <Typography gutterBottom>Volume Gain</Typography>
                      <Slider
                        value={formData.volumeGain}
                        onChange={(e, value) => handleFormChange('volumeGain', value)}
                        min={-96.0}
                        max={16.0}
                        step={1.0}
                        marks={[
                          { value: -96, label: '-96dB' },
                          { value: 0, label: '0dB' },
                          { value: 16, label: '+16dB' }
                        ]}
                        valueLabelDisplay="auto"
                        sx={{ mb: 2 }}
                      />
                      <Typography variant="body2" color="text.secondary">
                        Current: {formData.volumeGain}dB (0dB is normal volume)
                      </Typography>
                    </Grid>

                    {/* Reset to Defaults */}
                    <Grid item xs={12}>
                      <Button
                        variant="text"
                        size="small"
                        onClick={() => {
                          handleFormChange('speechSpeed', 1.0);
                          handleFormChange('pitch', 0.0);
                          handleFormChange('volumeGain', 0.0);
                          showSnackbar('Voice settings reset to defaults', 'info');
                        }}
                        sx={{ mt: 1 }}
                      >
                        Reset to Defaults
                      </Button>
                    </Grid>
                  </Grid>
                </AccordionDetails>
              </Accordion>
            </Grid>

            {/* Language Selection */}
            <Grid item xs={12} sm={6}>
              <FormControl fullWidth>
                <InputLabel>Language</InputLabel>
                <Select
                  value={formData.language}
                  onChange={(e) => handleFormChange('language', e.target.value)}
                  label="Language"
                >
                  {languages.map((lang) => (
                    <MenuItem key={lang.code} value={lang.code}>
                      {lang.name}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>

            {/* Description */}
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                label="Description"
                value={formData.description}
                onChange={(e) => handleFormChange('description', e.target.value)}
                placeholder="Describe what this bot does..."
              />
            </Grid>

            {/* Active Switch */}
            <Grid item xs={12}>
              <FormControlLabel
                control={
                  <Switch
                    checked={formData.isActive}
                    onChange={(e) => handleFormChange('isActive', e.target.checked)}
                  />
                }
                label="Active (Bot will be available immediately after creation)"
              />
            </Grid>

            {/* Action Buttons */}
            <Grid item xs={12}>
              <Box display="flex" gap={2} justifyContent="flex-end">
                <Button
                  variant="outlined"
                  onClick={() => navigate('/bots')}
                  disabled={loading}
                >
                  Cancel
                </Button>
                <Button
                  variant="contained"
                  onClick={handleCreateBot}
                  disabled={loading || !formData.name.trim() || !formData.script.trim()}
                  startIcon={loading ? <CircularProgress size={16} /> : <AddIcon />}
                >
                  {loading ? 'Creating…' : 'Create Bot'}
                </Button>
              </Box>
            </Grid>
          </Grid>
        </CardContent>
      </Card>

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

export default CreateBot;
