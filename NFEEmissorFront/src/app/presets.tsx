import { Stack, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Badge } from '@/components/ui/badge';
import { ActionPill, AppButton } from '@/components/ui/button';
import { PageHero } from '@/components/ui/page-hero';
import { Screen } from '@/components/ui/screen';
import { Card, SectionHeader } from '@/components/ui/surface';
import { InlineNotice } from '@/components/ui/inline-notice';
import { TextField } from '@/components/ui/text-field';
import { Palette, type GradientColors } from '@/constants/theme';
import { useAuth } from '@/hooks/use-auth';
import { Alert } from '@/lib/alert';
import { formatCpfOrCnpj, isValidCpfOrCnpj } from '@/lib/emitter-readiness';
import { mergeDefaultPresets } from '@/lib/preset-defaults';
import { loadPresetCatalog, savePresetCatalog } from '@/lib/preset-storage';
import type { PresetCatalog, RecipientPreset, ServicePreset } from '@/types/preset';

type PresetKind = 'services' | 'recipients';
type PresetForm = ServicePreset | RecipientPreset;

const emptyCatalog: PresetCatalog = { services: [], recipients: [] };
const emptyForm = {
  services: {
    id: '',
    name: '',
    descricao: '',
    itemListaServico: '',
    codigoTributacaoNacional: '',
    codigoMunicipioPrestacao: '',
    codigoTributacaoMunicipio: '',
    localPrestacao: '',
    aliquotaIss: '2',
    issRetido: false,
    tributacaoIss: '1' as const,
    informacoesAdicionais: '',
  },
  recipients: { id: '', name: '', document: '', razaoSocial: '', email: '', codigoMunicipio: '' },
} satisfies { [K in PresetKind]: PresetForm };

const kindTabs: {
  key: PresetKind;
  label: string;
  icon: string;
  color: string;
  soft: string;
  gradient: GradientColors;
  formLabel: string;
}[] = [
  {
    key: 'services',
    label: 'Serviço (NFS-e)',
    icon: '🎭',
    color: Palette.violet,
    soft: Palette.violetSoft,
    gradient: ['#7C3AED', '#C026D3', '#EC4899'],
    formLabel: 'serviço (NFS-e)',
  },
  {
    key: 'recipients',
    label: 'Tomador',
    icon: '👤',
    color: Palette.sky,
    soft: Palette.skySoft,
    gradient: ['#0EA5E9', '#3B82F6', '#4F46E5'],
    formLabel: 'tomador',
  },
];

function Input({ label, value, onChangeText, multiline = false, required = false }: { label: string; value: string; onChangeText: (value: string) => void; multiline?: boolean; required?: boolean }) {
  return <TextField label={label} value={value} onChangeText={onChangeText} multiline={multiline} required={required} />;
}

export default function PresetsScreen() {
  const { user } = useAuth();
  const [catalog, setCatalog] = useState<PresetCatalog>(emptyCatalog);
  const [kind, setKind] = useState<PresetKind>('services');
  const [form, setForm] = useState<PresetForm>(emptyForm.services);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ message: string; tone: 'error' | 'success' } | null>(null);

  useFocusEffect(useCallback(() => {
    if (!user) return undefined;
    let active = true;
    loadPresetCatalog(user.id).then((value) => { if (active) setCatalog(value); })
      .catch((error) => setNotice({ message: error instanceof Error ? error.message : 'Não foi possível carregar os presets.', tone: 'error' }));
    return () => { active = false; };
  }, [user]));

  const selectKind = (nextKind: PresetKind) => {
    setKind(nextKind);
    setEditingId(null);
    setForm({ ...emptyForm[nextKind] });
  };

  const updateForm = (field: string, value: string | boolean) => setForm((current) => ({ ...current, [field]: value }));

  const handleSave = async () => {
    setNotice(null);
    if (!user || !form.name.trim()) {
      setNotice({ message: 'Informe um nome para o preset.', tone: 'error' });
      return;
    }
    if (kind === 'services') {
      const service = form as ServicePreset;
      if (!service.descricao.trim() || !service.codigoTributacaoNacional.trim() || !service.codigoMunicipioPrestacao.trim()) {
        setNotice({ message: 'Preencha a descrição do serviço e os códigos de tributação nacional e município (IBGE).', tone: 'error' });
        return;
      }
      if (!/^\d{6}$/.test(service.codigoTributacaoNacional.trim()) || !/^\d{7}$/.test(service.codigoMunicipioPrestacao.trim())) {
        setNotice({ message: 'O código de tributação nacional deve ter 6 dígitos e o código IBGE, 7 dígitos.', tone: 'error' });
        return;
      }
    } else {
      const recipient = form as RecipientPreset;
      if (!recipient.razaoSocial.trim()) {
        setNotice({ message: 'Informe o nome ou a razão social do tomador.', tone: 'error' });
        return;
      }
      if (recipient.document.trim() && !isValidCpfOrCnpj(recipient.document)) {
        setNotice({ message: 'Informe um CPF ou CNPJ válido para o tomador.', tone: 'error' });
        return;
      }
    }
    const nextPreset = { ...form, name: form.name.trim(), id: editingId ?? `${Date.now()}` } as PresetForm;
    const nextCatalog = {
      ...catalog,
      [kind]: editingId
        ? catalog[kind].map((preset) => preset.id === editingId ? nextPreset : preset)
        : [...catalog[kind], nextPreset],
    } as PresetCatalog;
    try {
      await savePresetCatalog(user.id, nextCatalog);
      setCatalog(nextCatalog);
      setEditingId(null);
      setForm({ ...emptyForm[kind] });
      setNotice({ message: 'Preset salvo. Ele já está disponível na tela de emissão.', tone: 'success' });
    } catch (error) {
      setNotice({ message: error instanceof Error ? error.message : 'Não foi possível salvar o preset.', tone: 'error' });
    }
  };

  const editPreset = (preset: PresetForm) => {
    setEditingId(preset.id);
    setForm({ ...preset });
  };

  const deletePreset = (id: string) => {
    Alert.alert('Excluir preset?', 'Essa ação não pode ser desfeita.', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Excluir', style: 'destructive', onPress: async () => {
        if (!user) return;
        try {
          const nextCatalog = { ...catalog, [kind]: catalog[kind].filter((preset) => preset.id !== id) } as PresetCatalog;
          await savePresetCatalog(user.id, nextCatalog);
          setCatalog(nextCatalog);
          setNotice({ message: 'Preset excluído.', tone: 'success' });
        } catch (error) {
          setNotice({ message: error instanceof Error ? error.message : 'Não foi possível excluir o preset.', tone: 'error' });
        }
      } },
    ]);
  };

  const restoreDefaults = () => {
    if (!user) return;
    Alert.alert(
      'Restaurar presets padrão?',
      'Os presets padrão que estiverem faltando serão adicionados. Seus presets personalizados serão mantidos.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Restaurar',
          onPress: async () => {
            const nextCatalog = mergeDefaultPresets(catalog);
            try {
              await savePresetCatalog(user.id, nextCatalog);
              setCatalog(nextCatalog);
              setNotice({ message: 'Presets padrão restaurados.', tone: 'success' });
            } catch (error) {
              setNotice({ message: error instanceof Error ? error.message : 'Não foi possível restaurar os presets.', tone: 'error' });
            }
          },
        },
      ],
    );
  };

  const activeTab = kindTabs.find((tab) => tab.key === kind) ?? kindTabs[0];
  const presets = catalog[kind];

  return (
    <Screen>
      <Stack.Screen options={{ title: 'Presets de emissão' }} />

      <PageHero
        eyebrow="Automação"
        title="Presets por bloco"
        subtitle="Crie configurações independentes para reutilizar dados de serviços (NFS-e) e tomadores."
        icon="⚡"
        colors={['#7C3AED', '#C026D3', '#EC4899']}
      />
      {notice ? <InlineNotice message={notice.message} tone={notice.tone} /> : null}

      <View style={styles.kindRow}>
        {kindTabs.map((tab) => {
          const selected = kind === tab.key;
          return (
            <Pressable
              key={tab.key}
              onPress={() => selectKind(tab.key)}
              style={({ pressed }) => [
                styles.kindButton,
                selected
                  ? { backgroundColor: tab.color, borderColor: tab.color }
                  : { backgroundColor: Palette.surface, borderColor: Palette.border },
                pressed && styles.pressed,
              ]}>
              <Text style={styles.kindIcon}>{tab.icon}</Text>
              <Text style={[styles.kindText, selected && styles.kindTextSelected]}>{tab.label}</Text>
              <Badge label={String(catalog[tab.key].length)} />
            </Pressable>
          );
        })}
      </View>

      <View style={styles.restoreRow}>
        <AppButton
          label="Restaurar presets padrão"
          variant="outline"
          icon="↺"
          onPress={restoreDefaults}
        />
      </View>

      <Card>
        <SectionHeader
          icon={editingId ? '✏️' : '➕'}
          title={editingId ? 'Editar preset' : `Novo preset: ${activeTab.formLabel}`}
          subtitle="Os dados salvos ficam disponíveis na tela de emissão."
          color={activeTab.color}
          softColor={activeTab.soft}
        />

        <Input label="Nome do preset" required value={form.name} onChangeText={(value) => updateForm('name', value)} />

        {kind === 'services' && (
          <>
            <Input label="Descrição do serviço" required value={(form as ServicePreset).descricao} onChangeText={(value) => updateForm('descricao', value)} multiline />
            <View style={styles.row}>
              <Input label="Item da lista de serviço" value={(form as ServicePreset).itemListaServico} onChangeText={(value) => updateForm('itemListaServico', value)} />
              <Input label="Código de tributação nacional (6 dígitos)" required value={(form as ServicePreset).codigoTributacaoNacional} onChangeText={(value) => updateForm('codigoTributacaoNacional', value)} />
            </View>
            <View style={styles.row}>
              <Input label="Município da prestação (IBGE, 7 dígitos)" required value={(form as ServicePreset).codigoMunicipioPrestacao} onChangeText={(value) => updateForm('codigoMunicipioPrestacao', value)} />
              <Input label="Código de tributação municipal" value={(form as ServicePreset).codigoTributacaoMunicipio} onChangeText={(value) => updateForm('codigoTributacaoMunicipio', value)} />
            </View>
            <Input label="Local da prestação (observação)" value={(form as ServicePreset).localPrestacao} onChangeText={(value) => updateForm('localPrestacao', value)} />
            <View style={styles.row}>
              <Input label="Alíquota ISS (%)" value={(form as ServicePreset).aliquotaIss} onChangeText={(value) => updateForm('aliquotaIss', value)} />
            </View>
            <View style={styles.choiceField}>
              <Text style={styles.choiceLabel}>Enquadramento do ISS</Text>
              <View style={styles.choiceGroup}>
                {([
                  ['1', 'Tributável'],
                  ['2', 'Imunidade'],
                  ['3', 'Exportação'],
                  ['4', 'Não incidência'],
                ] as const).map(([value, label]) => {
                  const selected = (form as ServicePreset).tributacaoIss === value;
                  return (
                    <Pressable
                      key={value}
                      onPress={() => updateForm('tributacaoIss', value)}
                      style={[styles.choiceButton, selected && { backgroundColor: activeTab.color, borderColor: activeTab.color }]}>
                      <Text style={[styles.choiceText, selected && styles.choiceTextSelected]}>{label}</Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
            <View style={styles.choiceField}>
              <Text style={styles.choiceLabel}>ISS retido pelo tomador</Text>
              <View style={styles.choiceGroup}>
                {[false, true].map((value) => {
                  const selected = (form as ServicePreset).issRetido === value;
                  return (
                    <Pressable
                      key={String(value)}
                      onPress={() => updateForm('issRetido', value)}
                      style={[styles.choiceButton, selected && { backgroundColor: activeTab.color, borderColor: activeTab.color }]}>
                      <Text style={[styles.choiceText, selected && styles.choiceTextSelected]}>{value ? 'Sim' : 'Não'}</Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
            <Input label="Informações adicionais" value={(form as ServicePreset).informacoesAdicionais} onChangeText={(value) => updateForm('informacoesAdicionais', value)} multiline />
          </>
        )}

        {kind === 'recipients' && (
          <>
            <Input label="CPF ou CNPJ" value={(form as RecipientPreset).document} onChangeText={(value) => updateForm('document', formatCpfOrCnpj(value))} />
            <Input label="Nome ou razão social" required value={(form as RecipientPreset).razaoSocial} onChangeText={(value) => updateForm('razaoSocial', value)} />
            <View style={styles.row}>
              <Input label="E-mail" value={(form as RecipientPreset).email} onChangeText={(value) => updateForm('email', value)} />
              <Input label="Código do município (IBGE)" value={(form as RecipientPreset).codigoMunicipio} onChangeText={(value) => updateForm('codigoMunicipio', value)} />
            </View>
          </>
        )}

        <View style={styles.actions}>
          {!!editingId && (
            <AppButton
              label="Cancelar"
              variant="outline"
              onPress={() => { setEditingId(null); setForm({ ...emptyForm[kind] }); }}
              style={styles.actionButton}
            />
          )}
          <AppButton
            label={editingId ? 'Atualizar preset' : 'Salvar preset'}
            onPress={handleSave}
            icon={editingId ? '💾' : '✨'}
            gradient={activeTab.gradient}
            style={styles.actionButton}
          />
        </View>
      </Card>

      <Card>
        <SectionHeader
          icon={activeTab.icon}
          title="Presets salvos"
          subtitle={`${presets.length} ${presets.length === 1 ? 'preset' : 'presets'} de ${activeTab.formLabel}`}
          color={activeTab.color}
          softColor={activeTab.soft}
        />

        {presets.length > 0 ? (
          presets.map((preset) => (
            <View key={preset.id} style={styles.presetCard}>
              <View style={[styles.presetIconTile, { backgroundColor: activeTab.soft }]}>
                <Text style={styles.presetIcon}>{activeTab.icon}</Text>
              </View>
              <View style={styles.presetInfo}>
                <Text style={styles.heading}>{preset.name}</Text>
                <Text style={styles.detail}>
                  {kind === 'services'
                    ? `Item ${(preset as ServicePreset).itemListaServico || '—'} · Cód. nacional ${(preset as ServicePreset).codigoTributacaoNacional || '—'} · ${(preset as ServicePreset).aliquotaIss || '—'}% ISS${(preset as ServicePreset).issRetido ? ' · retido' : ''}`
                    : `${(preset as RecipientPreset).razaoSocial || 'Tomador sem nome'}${(preset as RecipientPreset).codigoMunicipio ? ` · IBGE ${(preset as RecipientPreset).codigoMunicipio}` : ''}`}
                </Text>
              </View>
              <View style={styles.presetActions}>
                <ActionPill label="Editar" icon="✏️" color={Palette.indigo} softColor={Palette.indigoSoft} onPress={() => editPreset(preset)} />
                <ActionPill label="Excluir" icon="🗑️" color={Palette.danger} softColor={Palette.roseSoft} onPress={() => deletePreset(preset.id)} />
              </View>
            </View>
          ))
        ) : (
          <View style={styles.emptyState}>
            <Text style={styles.emptyIcon}>🗂️</Text>
            <Text style={styles.emptyTitle}>Nenhum preset deste tipo salvo</Text>
            <Text style={styles.empty}>Crie o primeiro preset no formulário acima para agilizar suas emissões.</Text>
          </View>
        )}
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  pressed: {
    opacity: 0.86,
    transform: [{ scale: 0.99 }],
  },
  kindRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  kindButton: {
    flexGrow: 1,
    flexBasis: 160,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1.5,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  kindIcon: {
    fontSize: 16,
  },
  kindText: {
    color: Palette.ink,
    fontSize: 13,
    fontWeight: '800',
  },
  kindTextSelected: {
    color: Palette.white,
  },
  restoreRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  choiceField: {
    gap: 6,
  },
  choiceLabel: {
    color: Palette.ink,
    fontSize: 13,
    fontWeight: '700',
  },
  choiceGroup: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  choiceButton: {
    backgroundColor: Palette.surfaceMuted,
    borderColor: Palette.borderStrong,
    borderRadius: 12,
    borderWidth: 1.5,
    paddingHorizontal: 16,
    paddingVertical: 9,
  },
  choiceText: {
    color: Palette.inkSoft,
    fontSize: 13,
    fontWeight: '700',
  },
  choiceTextSelected: {
    color: Palette.white,
    fontWeight: '800',
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    justifyContent: 'flex-end',
  },
  actionButton: {
    flexGrow: 1,
    minWidth: 140,
    maxWidth: 260,
  },
  presetCard: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 12,
    backgroundColor: Palette.surfaceMuted,
    borderColor: Palette.border,
    borderWidth: 1,
    borderRadius: 18,
    padding: 14,
  },
  presetIconTile: {
    width: 40,
    height: 40,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  presetIcon: {
    fontSize: 19,
    lineHeight: 25,
  },
  presetInfo: {
    flex: 1,
    minWidth: 170,
    gap: 3,
  },
  heading: {
    color: Palette.ink,
    fontSize: 15,
    fontWeight: '800',
  },
  detail: {
    color: Palette.inkSoft,
    fontSize: 13,
    lineHeight: 18,
  },
  presetActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  emptyState: {
    alignItems: 'center',
    gap: 6,
    backgroundColor: Palette.surfaceMuted,
    borderRadius: 18,
    padding: 24,
  },
  emptyIcon: {
    fontSize: 32,
    lineHeight: 38,
  },
  emptyTitle: {
    color: Palette.ink,
    fontSize: 15,
    fontWeight: '800',
  },
  empty: {
    color: Palette.inkSoft,
    fontSize: 13,
    lineHeight: 18,
    textAlign: 'center',
  },
});
