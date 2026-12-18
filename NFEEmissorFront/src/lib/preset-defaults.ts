import type { PresetCatalog, ServicePreset } from '@/types/preset';

const defaultServices: ServicePreset[] = [
  {
    id: 'default-service-show-estado',
    name: 'Show dentro do estado',
    descricao: 'Produção e realização de show/evento musical',
    itemListaServico: '12.08',
    codigoTributacaoMunicipio: '',
    localPrestacao: 'Município do evento (mesmo estado do prestador)',
    aliquotaIss: '2',
    issRetido: false,
    informacoesAdicionais: 'Evento realizado dentro da unidade federativa do prestador.',
  },
  {
    id: 'default-service-show-fora-estado',
    name: 'Show fora do estado',
    descricao: 'Produção e realização de show/evento musical',
    itemListaServico: '12.08',
    codigoTributacaoMunicipio: '',
    localPrestacao: 'Município do evento (fora do estado do prestador)',
    aliquotaIss: '2',
    issRetido: false,
    informacoesAdicionais: 'Evento realizado fora da unidade federativa do prestador. Confirmar o município de incidência do ISS e eventual retenção pelo tomador.',
  },
  {
    id: 'default-service-montagem-palco-estado',
    name: 'Montagem de palco dentro do estado',
    descricao: 'Montagem e desmontagem de palco e estrutura para evento',
    itemListaServico: '7.02',
    codigoTributacaoMunicipio: '',
    localPrestacao: 'Município do evento (mesmo estado do prestador)',
    aliquotaIss: '2',
    issRetido: false,
    informacoesAdicionais: 'Serviço de montagem de palco realizado dentro da unidade federativa do prestador.',
  },
  {
    id: 'default-service-montagem-palco-fora-estado',
    name: 'Montagem de palco fora do estado',
    descricao: 'Montagem e desmontagem de palco e estrutura para evento',
    itemListaServico: '7.02',
    codigoTributacaoMunicipio: '',
    localPrestacao: 'Município do evento (fora do estado do prestador)',
    aliquotaIss: '2',
    issRetido: false,
    informacoesAdicionais: 'Serviço de montagem de palco realizado fora da unidade federativa do prestador. Confirmar o município de incidência do ISS e eventual retenção pelo tomador.',
  },
];

export const defaultPresetCatalog: PresetCatalog = {
  services: defaultServices,
  notes: [
    {
      id: 'default-note-servico',
      name: 'Prestação de serviço',
      naturezaOperacao: 'Prestação de serviços',
      informacoesAdicionais: '',
    },
  ],
  recipients: [
    {
      id: 'default-recipient-tomador-sp',
      name: 'Tomador de exemplo (SP)',
      document: '',
      recipientName: 'Tomador de Exemplo',
      email: '',
      ie: '',
      street: 'Rua Exemplo',
      number: '100',
      neighborhood: 'Centro',
      cityCode: '3550308',
      city: 'São Paulo',
      uf: 'SP',
      cep: '01000000',
    },
  ],
  products: [],
};

export function cloneDefaultPresetCatalog(): PresetCatalog {
  return {
    services: defaultPresetCatalog.services.map((preset) => ({ ...preset })),
    notes: defaultPresetCatalog.notes.map((preset) => ({ ...preset })),
    recipients: defaultPresetCatalog.recipients.map((preset) => ({ ...preset })),
    products: defaultPresetCatalog.products.map((preset) => ({ ...preset })),
  };
}

export function mergeDefaultPresets(catalog: PresetCatalog): PresetCatalog {
  const defaults = cloneDefaultPresetCatalog();
  return {
    services: [
      ...catalog.services,
      ...defaults.services.filter((preset) => !catalog.services.some((item) => item.id === preset.id)),
    ],
    notes: [
      ...catalog.notes,
      ...defaults.notes.filter((preset) => !catalog.notes.some((item) => item.id === preset.id)),
    ],
    recipients: [
      ...catalog.recipients,
      ...defaults.recipients.filter((preset) => !catalog.recipients.some((item) => item.id === preset.id)),
    ],
    products: [
      ...catalog.products,
      ...defaults.products.filter((preset) => !catalog.products.some((item) => item.id === preset.id)),
    ],
  };
}

export function isEmptyCatalog(catalog: PresetCatalog): boolean {
  return !catalog.services.length && !catalog.notes.length && !catalog.recipients.length && !catalog.products.length;
}
