import { Etnia } from '../enums/etnia';
import { Endereco } from '../../../shared/interfaces/endereco';

export interface AcolhidoRequest {
  responsavelId: number;
  moradorRua: boolean;
  telefone2: string | null;
  etnia: Etnia;
  genero: string | null;
  orientacaoSexual: string | null;
  grauParentesco: string;
  nome: string;
  cpf: string;
  email: string | null;
  dataNascimento: string;
  endereco: Endereco | null;
  cep: string | null;
  telefone: string | null;
}
