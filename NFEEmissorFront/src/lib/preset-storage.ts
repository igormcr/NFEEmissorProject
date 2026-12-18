import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

import { cloneDefaultPresetCatalog, isEmptyCatalog } from '@/lib/preset-defaults';
import type { TributacaoIss } from '@/types/nfe';
import type { PresetCatalog, RecipientPreset, ServicePreset } from '@/types/preset';

const STORAGE_PREFIX = 'nfe.presets.';

async function getValue(key: string): Promise<string | null> {
  if (Platform.OS !== 'web') return SecureStore.getItemAsync(key);
  return typeof window !== 'undefined' ? window.localStorage.getItem(key) : null;
}

async function setValue(key: string, value: string): Promise<void> {
  if (Platform.OS !== 'web') {
    await SecureStore.setItemAsync(key, value);
    return;
  }
  if (typeof window !== 'undefined') window.localStorage.setItem(key, value);
}

function asRecord(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null ? value as Record<string, unknown> : {};
}

function parseTributacaoIss(value: unknown): TributacaoIss {
  return value === '2' || value === '3' || value === '4' ? value : '1';
}

function parseServicePresets(value: unknown): ServicePreset[] | null {
  if (!Array.isArray(value)) return null;
  return value.map((item) => {
    const preset = asRecord(item);
    return {
      id: String(preset.id ?? Date.now()),
      name: String(preset.name ?? 'Serviço importado'),
      descricao: String(preset.descricao ?? ''),
      itemListaServico: String(preset.itemListaServico ?? ''),
      codigoTributacaoNacional: String(preset.codigoTributacaoNacional ?? ''),
      codigoMunicipioPrestacao: String(preset.codigoMunicipioPrestacao ?? ''),
      codigoTributacaoMunicipio: String(preset.codigoTributacaoMunicipio ?? ''),
      localPrestacao: String(preset.localPrestacao ?? ''),
      aliquotaIss: String(preset.aliquotaIss ?? ''),
      issRetido: Boolean(preset.issRetido),
      tributacaoIss: parseTributacaoIss(preset.tributacaoIss),
      informacoesAdicionais: String(preset.informacoesAdicionais ?? ''),
    };
  });
}

function parseRecipientPresets(value: unknown): RecipientPreset[] | null {
  if (!Array.isArray(value)) return null;
  return value.map((item) => {
    const preset = asRecord(item);
    return {
      id: String(preset.id ?? Date.now()),
      name: String(preset.name ?? 'Tomador importado'),
      document: String(preset.document ?? ''),
      razaoSocial: String(preset.razaoSocial ?? preset.recipientName ?? ''),
      email: String(preset.email ?? ''),
      codigoMunicipio: String(preset.codigoMunicipio ?? preset.cityCode ?? ''),
    };
  });
}

export async function loadPresetCatalog(userId: string): Promise<PresetCatalog> {
  const value = await getValue(`${STORAGE_PREFIX}${userId}`);
  if (!value) return cloneDefaultPresetCatalog();
  try {
    const parsed: unknown = JSON.parse(value);
    if (Array.isArray(parsed)) {
      const legacyRecipients = parsed
        .map((item) => asRecord(item))
        .filter((preset) => preset.recipient)
        .map((preset) => {
          const recipient = asRecord(preset.recipient);
          return {
            id: `${String(preset.id ?? Date.now())}-recipient`,
            name: String(preset.name ?? 'Tomador importado'),
            document: String(recipient.document ?? ''),
            razaoSocial: String(recipient.name ?? ''),
            email: String(recipient.email ?? ''),
            codigoMunicipio: String(recipient.cityCode ?? ''),
          };
        });
      const legacyCatalog: PresetCatalog = {
        services: [],
        recipients: legacyRecipients,
      };
      return isEmptyCatalog(legacyCatalog) ? cloneDefaultPresetCatalog() : legacyCatalog;
    }
    const catalog = asRecord(parsed);
    const parsedCatalog: PresetCatalog = {
      services: parseServicePresets(catalog.services) ?? cloneDefaultPresetCatalog().services,
      recipients: parseRecipientPresets(catalog.recipients) ?? cloneDefaultPresetCatalog().recipients,
    };
    return isEmptyCatalog(parsedCatalog) ? cloneDefaultPresetCatalog() : parsedCatalog;
  } catch {
    throw new Error('Não foi possível ler os presets salvos.');
  }
}

export async function savePresetCatalog(userId: string, catalog: PresetCatalog): Promise<void> {
  await setValue(`${STORAGE_PREFIX}${userId}`, JSON.stringify(catalog));
}
