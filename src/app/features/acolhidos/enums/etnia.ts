export enum Etnia {
  PRETO = 'PRETO',
  PARDO = 'PARDO',
  INDIGENA = 'INDIGENA',
  BRANCO = 'BRANCO',
  AMARELO = 'AMARELO',
  NAO_INFORMADO = 'NAO_INFORMADO',
}

export const ETNIA_LABELS: Record<Etnia, string> = {
  [Etnia.PRETO]: 'Preto',
  [Etnia.PARDO]: 'Pardo',
  [Etnia.INDIGENA]: 'Indígena',
  [Etnia.BRANCO]: 'Branco',
  [Etnia.AMARELO]: 'Amarelo',
  [Etnia.NAO_INFORMADO]: 'Não informado',
};
