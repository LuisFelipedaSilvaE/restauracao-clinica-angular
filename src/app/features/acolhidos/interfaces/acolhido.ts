import { Etnia } from '../enums/etnia';
import { Endereco } from '../../../shared/interfaces/endereco';
import { Responsavel } from '../../responsaveis/interfaces/responsavel';

export interface Acolhido {
  id: number;
  dataCriacao: string;
  moradorRua: boolean;
  telefone2: string | null;
  etnia: Etnia;
  genero: string;
  orientacaoSexual: string;
  grauParentesco: string;
  nome: string;
  email: string | null;
  cpf: string;
  cep: string | null;
  endereco: Endereco | null;
  telefone: string | null;
  dataNascimento: string;
  ativo: boolean;
  responsavel: Responsavel;
}
