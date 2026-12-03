export const managementLinks = [
  ['/solicitacoes', 'Solicitação de viagem', 'TRIP_REQUESTS_WRITE'],
  ['/agendamentos', 'Análise e agendamento', 'TRIP_REQUESTS_MANAGE'],
  ['/svo/solicitacoes/nova', 'Nova solicitação SVO', 'SVO_REQUESTS_WRITE'],
  ['/svo/triagem', 'Triagem SVO', 'SVO_REQUESTS_READ'],
  ['/svo/equipes', 'Equipes SVO', 'SVO_TEAMS_READ'],
  ['/svo/plantoes', 'Plantões SVO', 'SVO_SHIFTS_READ'],
  ['/permissoes', 'Permissões', 'PERMISSIONS_READ'],
  ['/veiculos', 'Veículos', 'VEHICLES_READ'],
  ['/motoristas', 'Motoristas', 'DRIVERS_READ'],
] as const;
