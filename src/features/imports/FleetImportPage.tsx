import { useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Container,
  LinearProgress,
  Paper,
  Stack,
  Step,
  StepLabel,
  Stepper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material';

import { authToken } from '@/shared/api/auth-token';
import { env } from '@/shared/config/env';

type Issue = {
  sheet: string;
  row: number;
  field: string;
  value: string;
  severity: string;
  error: string;
  correction: string;
};
type Preview = {
  validationToken: string | null;
  canImport: boolean;
  vehicleCount: number;
  driverCount: number;
  supplierCount: number;
  linkCount: number;
  errorCount: number;
  issues: Issue[];
  rows: Record<string, Record<string, string>[]>;
};
type Outcome = {
  imported: boolean;
  message: string;
  importId: string | null;
  importedAt: string | null;
  vehicleCount: number;
  driverCount: number;
  supplierCount: number;
  linkCount: number;
  issues: Issue[];
};

const steps = [
  'Baixar modelo',
  'Enviar arquivo',
  'Validar carga',
  'Conferir dados',
  'Efetivar carga',
  'Resultado',
];
const endpoint = `${env.apiBaseUrl}/v1/fleet-imports`;

async function download(url: string, name: string, form?: FormData) {
  const response = await fetch(url, {
    method: form ? 'POST' : 'GET',
    headers: authToken.get() ? { Authorization: `Bearer ${authToken.get()}` } : {},
    body: form,
  });
  if (!response.ok) throw new Error(`Não foi possível baixar o arquivo (${response.status}).`);
  const blob = await response.blob();
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = name;
  link.click();
  URL.revokeObjectURL(objectUrl);
}

export function FleetImportPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authenticated, setAuthenticated] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function login(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const response = await fetch(`${env.apiBaseUrl}/v1/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      if (!response.ok) throw new Error('Credenciais inválidas.');
      const result = (await response.json()) as { accessToken: string };
      authToken.set(result.accessToken);
      const me = await fetch(`${env.apiBaseUrl}/v1/auth/me`, {
        headers: { Authorization: `Bearer ${result.accessToken}` },
      });
      if (!me.ok) throw new Error('Não foi possível verificar seu perfil.');
      const account = (await me.json()) as { role: string };
      if (account.role !== 'ADMIN') {
        authToken.clear();
        throw new Error('A importação exige perfil de administrador.');
      }
      setAuthenticated(true);
      setPassword('');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Falha de autenticação.');
    } finally {
      setBusy(false);
    }
  }

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError('');
    try {
      await action();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Não foi possível concluir a operação.');
    } finally {
      setBusy(false);
    }
  }

  function formData() {
    if (!file) throw new Error('Selecione uma planilha .xlsx.');
    const data = new FormData();
    data.append('file', file);
    return data;
  }

  async function validate() {
    setOutcome(null);
    const response = await fetch(`${endpoint}/validate`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${authToken.get()}` },
      body: formData(),
    });
    if (!response.ok) throw new Error(`Falha ao validar a planilha (${response.status}).`);
    setPreview((await response.json()) as Preview);
  }

  async function confirm() {
    if (!preview?.validationToken || !preview.canImport)
      throw new Error('Valide a carga sem erros primeiro.');
    const data = formData();
    data.append('validationToken', preview.validationToken);
    const response = await fetch(`${endpoint}/confirm`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${authToken.get()}` },
      body: data,
    });
    const result = (await response.json()) as Outcome;
    setOutcome(result);
    if (!result.imported) setPreview(null);
  }

  const stage = outcome ? 5 : preview ? (preview.canImport ? 4 : 3) : file ? 2 : 0;

  return (
    <Container maxWidth="lg" sx={{ py: 5 }}>
      <Stack spacing={3}>
        <Typography component="h1" variant="h4">
          Importação da frota
        </Typography>
        <Typography>
          Cadastre veículos e motoristas existentes em lote. Locadoras e contratos aguardam os
          identificadores oficiais da FSPH; linhas nessas abas serão apontadas como erros
          impeditivos.
        </Typography>
        {!authenticated ? (
          <Paper sx={{ p: 3, maxWidth: 520 }}>
            <Stack component="form" onSubmit={login} spacing={2}>
              <Typography variant="h6">Entrar como administrador</Typography>
              <TextField
                label="E-mail"
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
              />
              <TextField
                label="Senha"
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
              />
              <Button type="submit" variant="contained" disabled={busy}>
                Entrar
              </Button>
            </Stack>
          </Paper>
        ) : (
          <>
            <Stepper activeStep={stage} alternativeLabel sx={{ overflowX: 'auto' }}>
              {steps.map((step) => (
                <Step key={step}>
                  <StepLabel>{step}</StepLabel>
                </Step>
              ))}
            </Stepper>
            <Paper sx={{ p: 3 }}>
              <Stack spacing={2} sx={{ alignItems: 'flex-start' }}>
                <Typography variant="h6">1. Baixar modelo</Typography>
                <Typography>
                  Preencha as quatro abas sem alterar os cabeçalhos. Campos com * são obrigatórios.
                  Não coloque senhas no arquivo.
                </Typography>
                <Button
                  variant="outlined"
                  disabled={busy}
                  onClick={() =>
                    run(() => download(`${endpoint}/template`, 'modelo-importacao-frota.xlsx'))
                  }
                >
                  Baixar modelo .xlsx
                </Button>
                <Typography variant="h6">2. Enviar e validar</Typography>
                <Button component="label" variant="outlined" disabled={busy}>
                  Selecionar planilha
                  <input
                    hidden
                    type="file"
                    accept=".xlsx"
                    onChange={(event) => {
                      setFile(event.target.files?.[0] ?? null);
                      setPreview(null);
                      setOutcome(null);
                    }}
                  />
                </Button>
                {file && <Typography>Arquivo: {file.name}</Typography>}
                <Button variant="contained" disabled={!file || busy} onClick={() => run(validate)}>
                  Validar carga
                </Button>
              </Stack>
            </Paper>
            {preview && (
              <Paper sx={{ p: 3 }}>
                <Stack spacing={2}>
                  <Typography variant="h6">3. Conferir dados</Typography>
                  <Typography>
                    Veículos: {preview.vehicleCount} · Motoristas: {preview.driverCount} ·
                    Fornecedores: {preview.supplierCount} · Vínculos: {preview.linkCount} · Erros
                    impeditivos: {preview.errorCount}
                  </Typography>
                  {preview.canImport ? (
                    <Alert severity="success">
                      A carga pode ser efetivada após sua conferência.
                    </Alert>
                  ) : (
                    <Alert severity="error">
                      Corrija os erros e valide o arquivo novamente. Nenhum dado foi gravado.
                    </Alert>
                  )}
                  {Object.entries(preview.rows).map(
                    ([sheet, rows]) =>
                      rows.length > 0 && (
                        <Box key={sheet}>
                          <Typography variant="subtitle1">{sheet}</Typography>
                          <TableContainer sx={{ maxHeight: 260 }}>
                            <Table size="small" stickyHeader>
                              <TableHead>
                                <TableRow>
                                  {Object.keys(rows[0] ?? {})
                                    .filter((key) => key !== '_linha')
                                    .map((key) => (
                                      <TableCell key={key}>{key}</TableCell>
                                    ))}
                                </TableRow>
                              </TableHead>
                              <TableBody>
                                {rows.map((row) => (
                                  <TableRow key={row._linha}>
                                    {Object.entries(row)
                                      .filter(([key]) => key !== '_linha')
                                      .map(([key, value]) => (
                                        <TableCell key={key}>{value}</TableCell>
                                      ))}
                                  </TableRow>
                                ))}
                              </TableBody>
                            </Table>
                          </TableContainer>
                        </Box>
                      ),
                  )}
                  {preview.issues.length > 0 && (
                    <TableContainer sx={{ maxHeight: 360 }}>
                      <Table size="small" stickyHeader>
                        <TableHead>
                          <TableRow>
                            {['Tipo', 'Aba', 'Linha', 'Campo', 'Erro', 'Orientação'].map(
                              (label) => (
                                <TableCell key={label}>{label}</TableCell>
                              ),
                            )}
                          </TableRow>
                        </TableHead>
                        <TableBody>
                          {preview.issues.map((issue, index) => (
                            <TableRow
                              key={`${issue.sheet}-${issue.row}-${index}`}
                              sx={{
                                bgcolor: issue.severity === 'ERRO' ? '#fff1f0' : '#fff9e6',
                              }}
                            >
                              <TableCell>{issue.severity}</TableCell>
                              <TableCell>{issue.sheet}</TableCell>
                              <TableCell>{issue.row}</TableCell>
                              <TableCell>{issue.field}</TableCell>
                              <TableCell>{issue.error}</TableCell>
                              <TableCell>{issue.correction}</TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </TableContainer>
                  )}
                  <Stack direction="row" spacing={2}>
                    <Button
                      variant="outlined"
                      disabled={busy}
                      onClick={() =>
                        run(() =>
                          download(
                            `${endpoint}/report`,
                            'inconsistencias-importacao.xlsx',
                            formData(),
                          ),
                        )
                      }
                    >
                      Baixar relatório
                    </Button>
                    <Button
                      variant="contained"
                      color="warning"
                      disabled={!preview.canImport || busy}
                      onClick={() => {
                        if (window.confirm('Confirma a importação desta planilha?'))
                          void run(confirm);
                      }}
                    >
                      Efetivar carga
                    </Button>
                  </Stack>
                </Stack>
              </Paper>
            )}
            {outcome && (
              <Alert severity={outcome.imported ? 'success' : 'error'}>
                {outcome.message}{' '}
                {outcome.imported &&
                  `Veículos: ${outcome.vehicleCount}; motoristas: ${outcome.driverCount}; identificador: ${outcome.importId}.`}
              </Alert>
            )}
          </>
        )}
        {busy && <LinearProgress sx={{ width: '100%' }} />}
        {error && <Alert severity="error">{error}</Alert>}
      </Stack>
    </Container>
  );
}
