import { Box, Button, Container, Paper, Stack, Typography } from '@mui/material';
import { Link } from 'react-router-dom';

import { managementLinks } from '@/shared/navigation';

export function HomePage() {
  return (
    <Box component="main" sx={{ minHeight: '100vh', display: 'grid', placeItems: 'center', py: 6 }}>
      <Container maxWidth="md">
        <Paper
          elevation={0}
          sx={{ border: '1px solid', borderColor: 'divider', p: { xs: 4, md: 7 } }}
        >
          <Stack spacing={3}>
            <Typography
              color="primary"
              sx={{ fontWeight: 700, letterSpacing: '0.08em' }}
              variant="overline"
            >
              FSPH
            </Typography>
            <Typography component="h1" variant="h1">
              Gestão de Frotas
            </Typography>
            <Typography color="text.secondary" sx={{ fontSize: '1.125rem', maxWidth: '62ch' }}>
              Acesse os cadastros e as operações da Gestão de Frotas.
            </Typography>
            <Button
              component={Link}
              to="/relatorios"
              variant="outlined"
              sx={{ alignSelf: 'flex-start' }}
            >
              Relatórios
            </Button>
            <Stack direction="row" useFlexGap sx={{ flexWrap: 'wrap', gap: 1 }}>
              {managementLinks.map(([path, label]) => (
                <Button key={path} component={Link} to={path} variant="outlined">
                  {label}
                </Button>
              ))}
            </Stack>
            <Button
              component={Link}
              to="/importacao"
              variant="contained"
              sx={{ alignSelf: 'flex-start' }}
            >
              Importar frota
            </Button>
          </Stack>
        </Paper>
      </Container>
    </Box>
  );
}
