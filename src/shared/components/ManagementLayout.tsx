import { AppBar, Box, Button, Container, Stack, Toolbar, Typography } from '@mui/material';
import { Navigate, Outlet, Link, useLocation } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { Suspense, useState } from 'react';
import { useSession } from '@/features/auth/useSession';
import { authApi } from '@/features/auth/api';
import { authToken } from '@/shared/api/auth-token';
import { ApiFeedback, Loading } from './ApiFeedback';

import { managementLinks } from '@/shared/navigation';

export function ManagementLayout() {
  const session = useSession();
  const location = useLocation();
  const cache = useQueryClient();
  const [error, setError] = useState<unknown>();
  if (!session.token) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (session.isPending) return <Loading />;
  if (!session.data)
    return <ApiFeedback error={session.error} retry={() => void session.refetch()} />;
  async function logout() {
    try {
      await authApi.logout();
      authToken.clear();
      cache.clear();
    } catch (cause) {
      setError(cause);
    }
  }
  return (
    <>
      <AppBar position="static" color="default" elevation={0}>
        <Toolbar sx={{ gap: 2 }}>
          <Button component={Link} to="/">
            FSPH · Início
          </Button>
          <Typography sx={{ flex: 1 }}>{session.data.name}</Typography>
          <Button onClick={() => void logout()}>Sair</Button>
        </Toolbar>
      </AppBar>
      <Container maxWidth="xl" sx={{ py: 3 }}>
        <Stack
          component="nav"
          aria-label="Gestão"
          direction="row"
          useFlexGap
          sx={{ flexWrap: 'wrap', gap: 1, mb: 3 }}
        >
          {managementLinks
            .filter(([, , permission]) => session.data.permissions.includes(permission))
            .map(([path, label]) => (
              <Button
                key={path}
                component={Link}
                to={path}
                variant={location.pathname.startsWith(path) ? 'contained' : 'outlined'}
              >
                {label}
              </Button>
            ))}
          <Button component={Link} to="/relatorios">
            Relatórios
          </Button>
        </Stack>
        <ApiFeedback error={error} />
        <Box component="main">
          <Suspense fallback={<Loading />}>
            <Outlet />
          </Suspense>
        </Box>
      </Container>
    </>
  );
}

export function Access({
  permission,
  children,
}: {
  permission: string;
  children: React.ReactNode;
}) {
  const session = useSession();
  return session.data?.permissions.includes(permission) ? (
    children
  ) : (
    <Box role="alert">Seu perfil não tem acesso a esta tela.</Box>
  );
}
