import React, { useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { CircularProgress, Box, Typography } from '@mui/material';

const TrackingLink = () => {
  const { code } = useParams();

  useEffect(() => {
    // Redirect to backend tracking endpoint
    window.location.href = `http://localhost:3001/api/tracking/click/${code}`;
  }, [code]);

  return (
    <Box
      display="flex"
      flexDirection="column"
      justifyContent="center"
      alignItems="center"
      minHeight="100vh"
    >
      <CircularProgress />
      <Typography variant="h6" sx={{ mt: 2 }}>
        Redirecting...
      </Typography>
    </Box>
  );
};

export default TrackingLink;