import { EtapaTratamento } from '../enums/etapa-tratamento';

export interface InternacoesPageRequest {
  page: number;
  size: number;
  termo?: string;
  convenioId?: number;
  stage?: EtapaTratamento;
  dataInicio?: string;
  dataFim?: string;
}
