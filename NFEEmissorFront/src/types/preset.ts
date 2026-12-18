import type { TributacaoIss } from '@/types/nfe';

export type RecipientPreset = {
  id: string;
  name: string;
  document: string;
  razaoSocial: string;
  email: string;
  codigoMunicipio: string;
};

export type ServicePreset = {
  id: string;
  name: string;
  descricao: string;
  itemListaServico: string;
  codigoTributacaoNacional: string;
  codigoMunicipioPrestacao: string;
  codigoTributacaoMunicipio: string;
  localPrestacao: string;
  aliquotaIss: string;
  issRetido: boolean;
  tributacaoIss: TributacaoIss;
  informacoesAdicionais: string;
};

export type PresetCatalog = {
  services: ServicePreset[];
  recipients: RecipientPreset[];
};
