import { Etnia } from '../enums/etnia';

export interface AcolhidoFormDraft {
  responsavelId: number | null;
  moradorRua: boolean;
  telefone2: string;
  etnia: Etnia;
  genero: string;
  orientacaoSexual: string;
  grauParentesco: string;
  nome: string;
  cpf: string;
  dataNascimento: Date | null;
  email: string;
  telefone: string;
  cep: string;
  endereco: {
    logradouro: string;
    numero: number | null;
    bairro: string;
    cidade: string;
    estado: string | null;
    complemento: string;
  };
}
