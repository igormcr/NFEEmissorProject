import { Stack, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import { Badge } from '@/components/ui/badge';
import { ActionPill, AppButton } from '@/components/ui/button';
import { PageHero } from '@/components/ui/page-hero';
import { Screen } from '@/components/ui/screen';
import { Card, SectionHeader } from '@/components/ui/surface';
import { TextField } from '@/components/ui/text-field';
import { Palette, type GradientColors } from '@/constants/theme';
import { useAuth } from '@/hooks/use-auth';
import { mergeDefaultPresets } from '@/lib/preset-defaults';
import { loadPresetCatalog, savePresetCatalog } from '@/lib/preset-storage';
import type { NotePreset, PresetCatalog, ProductPreset, RecipientPreset, ServicePreset } from '@/types/preset';

type PresetKind = 'services' | 'notes' | 'recipients' | 'products';
type PresetForm = ServicePreset | NotePreset | RecipientPreset | ProductPreset;

const emptyCatalog: PresetCatalog = { services: [], notes: [], recipients: [], products: [] };
const emptyForm = {
  services: { id: '', name: '', descricao: '', itemListaServico: '', codigoTributacaoMunicipio: '', localPrestacao: '', aliquotaIss: '2', issRetido: false, informacoesAdicionais: '' },
  notes: { id: '', name: '', naturezaOperacao: 'Prestação de serviços', informacoesAdicionais: '' },
  recipients: { id: '', name: '', document: '', recipientName: '', email: '', ie: '', street: '', number: '', neighborhood: '', cityCode: '', city: '', uf: '', cep: '' },
  products: { id: '', name: '', codigo: '1', descricao: '', ncm: '', cfop: '5102', unidade: 'UN' },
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
    key: 'notes',
    label: 'Dados da nota',
    icon: '📋',
    color: Palette.indigo,
    soft: Palette.indigoSoft,
    gradient: ['#4F46E5', '#7C3AED', '#EC4899'],
    formLabel: 'dados da nota',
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
  {
    key: 'products',
    label: 'Produto',
    icon: '📦',
    color: Palette.emerald,
    soft: Palette.emeraldSoft,
    gradient: ['#059669', '#10B981', '#0EA5E9'],
    formLabel: 'produto',
  },
];

function Input({ label, value, onChangeText, multiline = false }: { label: string; value: string; onChangeText: (value: string) => void; multiline?: boolean }) {
  return <TextField label={label} value={value} onChangeText={onChangeText} multiline={multiline} />;
}

export default function PresetsScreen() {
  const { user } = useAuth();
  const [catalog, setCatalog] = useState<PresetCatalog>(emptyCatalog);
  const [kind, setKind] = useState<PresetKind>('services');
  const [form, setForm] = useState<PresetForm>(emptyForm.services);
  const [editingId, setEditingId] = useState<string | null>(null);

  useFocusEffect(useCallback(() => {
    if (!user) return undefined;
    let active = true;
    loadPresetCatalog(user.id).then((value) => { if (active) setCatalog(value); })
      .catch((error) => Alert.alert('Erro', error instanceof Error ? error.message : 'Não foi possível carregar os presets.'));
    return () => { active = false; };
  }, [user]));

  const selectKind = (nextKind: PresetKind) => {
    setKind(nextKind);
    setEditingId(null);
    setForm({ ...emptyForm[nextKind] });
  };

  const updateForm = (field: string, value: string | boolean) => setForm((current) => ({ ...current, [field]: value }));

  const handleSave = async () => {
    if (!user || !form.name.trim()) {
      Alert.alert('Dados obrigatórios', 'Informe um nome para o preset.');
      return;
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
      Alert.alert('Preset salvo', 'Ele já estará disponível na tela de emissão.');
    } catch (error) {
      Alert.alert('Erro', error instanceof Error ? error.message : 'Não foi possível salvar o preset.');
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
        const nextCatalog = { ...catalog, [kind]: catalog[kind].filter((preset) => preset.id !== id) } as PresetCatalog;
        await savePresetCatalog(user.id, nextCatalog);
        setCatalog(nextCatalog);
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
              Alert.alert('Presets restaurados', 'Os presets padrão já estão disponíveis na tela de emissão.');
            } catch (error) {
              Alert.alert('Erro', error instanceof Error ? error.message : 'Não foi possível restaurar os presets.');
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
        subtitle="Crie configurações independentes para reutilizar dados de serviços (NFS-e), nota, tomadores e produtos."
        icon="⚡"
        colors={['#7C3AED', '#C026D3', '#EC4899']}
      />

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

        <Input label="Nome do preset" value={form.name} onChangeText={(value) => updateForm('name', value)} />

        {kind === 'services' && (
          <>
            <Input label="Descrição do serviço" value={(form as ServicePreset).descricao} onChangeText={(value) => updateForm('descricao', value)} multiline />
            <View style={styles.row}>
              <Input label="Item da lista de serviço" value={(form as ServicePreset).itemListaServico} onChangeText={(value) => updateForm('itemListaServico', value)} />
              <Input label="Código de tributação municipal" value={(form as ServicePreset).codigoTributacaoMunicipio} onChangeText={(value) => updateForm('codigoTributacaoMunicipio', value)} />
            </View>
            <Input label="Local da prestação" value={(form as ServicePreset).localPrestacao} onChangeText={(value) => updateForm('localPrestacao', value)} />
            <View style={styles.row}>
              <Input label="Alíquota ISS (%)" value={(form as ServicePreset).aliquotaIss} onChangeText={(value) => updateForm('aliquotaIss', value)} />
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

        {kind === 'notes' && (
          <>
            <Input label="Natureza da operação" value={(form as NotePreset).naturezaOperacao} onChangeText={(value) => updateForm('naturezaOperacao', value)} />
            <Input label="Informações adicionais" value={(form as NotePreset).informacoesAdicionais} onChangeText={(value) => updateForm('informacoesAdicionais', value)} multiline />
          </>
        )}

        {kind === 'products' && (
          <>
            <View style={styles.row}>
              <Input label="Código" value={(form as ProductPreset).codigo} onChangeText={(value) => updateForm('codigo', value)} />
              <Input label="Descrição" value={(form as ProductPreset).descricao} onChangeText={(value) => updateForm('descricao', value)} />
            </View>
            <View style={styles.row}>
              <Input label="NCM" value={(form as ProductPreset).ncm} onChangeText={(value) => updateForm('ncm', value)} />
              <Input label="CFOP" value={(form as ProductPreset).cfop} onChangeText={(value) => updateForm('cfop', value)} />
            </View>
            <Input label="Unidade" value={(form as ProductPreset).unidade} onChangeText={(value) => updateForm('unidade', value.toUpperCase())} />
          </>
        )}

        {kind === 'recipients' && (
          <>
            <Input label="CPF ou CNPJ" value={(form as RecipientPreset).document} onChangeText={(value) => updateForm('document', value)} />
            <Input label="Nome ou razão social" value={(form as RecipientPreset).recipientName} onChangeText={(value) => updateForm('recipientName', value)} />
            <View style={styles.row}>
              <Input label="E-mail" value={(form as RecipientPreset).email} onChangeText={(value) => updateForm('email', value)} />
              <Input label="Inscrição estadual" value={(form as RecipientPreset).ie} onChangeText={(value) => updateForm('ie', value)} />
            </View>
            <Input label="Logradouro" value={(form as RecipientPreset).street} onChangeText={(value) => updateForm('street', value)} />
            <View style={styles.row}>
              <Input label="Número" value={(form as RecipientPreset).number} onChangeText={(value) => updateForm('number', value)} />
              <Input label="CEP" value={(form as RecipientPreset).cep} onChangeText={(value) => updateForm('cep', value)} />
            </View>
            <Input label="Bairro" value={(form as RecipientPreset).neighborhood} onChangeText={(value) => updateForm('neighborhood', value)} />
            <View style={styles.row}>
              <Input label="Cidade" value={(form as RecipientPreset).city} onChangeText={(value) => updateForm('city', value)} />
              <Input label="UF" value={(form as RecipientPreset).uf} onChangeText={(value) => updateForm('uf', value.toUpperCase())} />
            </View>
            <Input label="Código do município" value={(form as RecipientPreset).cityCode} onChangeText={(value) => updateForm('cityCode', value)} />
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
                    ? `Item ${(preset as ServicePreset).itemListaServico || '—'} · ${(preset as ServicePreset).aliquotaIss || '—'}% ISS${(preset as ServicePreset).issRetido ? ' · retido' : ''}`
                    : kind === 'products'
                      ? `CFOP ${(preset as ProductPreset).cfop}`
                      : kind === 'notes'
                        ? (preset as NotePreset).naturezaOperacao
                        : (preset as RecipientPreset).recipientName}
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
