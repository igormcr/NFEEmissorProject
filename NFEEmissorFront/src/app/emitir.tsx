import { LinearGradient } from 'expo-linear-gradient';
import { Link, Stack, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import type { ReactNode } from 'react';
import {
    Pressable,
    StyleSheet,
    Switch,
    Text,
    View,
} from 'react-native';

import { AmbienteSelector } from '@/components/ui/ambiente-selector';
import { AppButton } from '@/components/ui/button';
import { ClientPicker } from '@/components/ui/client-picker';
import { InlineNotice } from '@/components/ui/inline-notice';
import { NfseResultCard } from '@/components/ui/nfse-result-card';
import { PageHero } from '@/components/ui/page-hero';
import { Screen } from '@/components/ui/screen';
import { Card } from '@/components/ui/surface';
import { TextField } from '@/components/ui/text-field';
import { Palette, type GradientColors } from '@/constants/theme';
import { useAuth } from '@/hooks/use-auth';
import { useClients } from '@/hooks/use-clients';
import { Alert } from '@/lib/alert';
import { formatCpfOrCnpj, getMissingFiscalProfileFields, isValidCpfOrCnpj } from '@/lib/emitter-readiness';
import { emitirNfse, listarHistoricoNfse } from '@/lib/nfe-api';
import { loadPresetCatalog } from '@/lib/preset-storage';
import type { EmitirNfseRequest, NfseAmbiente, NfseHistoricoItem } from '@/types/nfe';
import type { RecipientPreset, ServicePreset } from '@/types/preset';

const parseNumber = (value: string) => Number(value.replace(',', '.')) || 0;
const parseCurrencyInput = (value: string) => Number(value.replace(/\D/g, '')) / 100 || 0;
const formatCurrencyInput = (value: string) => {
    const digits = value.replace(/\D/g, '');
    return digits
        ? (Number(digits) / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
        : '';
};
const onlyDigits = (value: string) => value.replace(/\D/g, '');
const formatCurrency = (value: number) => value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const formatCurrencyValueInput = (value: number) =>
    value.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const parseTributacaoIss = (value: string): '1' | '2' | '3' | '4' =>
    value === '2' || value === '3' || value === '4' ? value : '1';

const steps = ['Prestador', 'Tomador', 'Serviço', 'Finalização'];

function Field({
    label,
    value,
    onChangeText,
    placeholder,
    keyboardType = 'default',
    required = false,
    multiline = false,
}: {
    label: string;
    value: string;
    onChangeText: (value: string) => void;
    placeholder?: string;
    keyboardType?: 'default' | 'numeric' | 'email-address';
    required?: boolean;
    multiline?: boolean;
}) {
    return (
        <TextField
            label={label}
            value={value}
            onChangeText={onChangeText}
            placeholder={placeholder}
            keyboardType={keyboardType}
            required={required}
            multiline={multiline}
            autoCapitalize={keyboardType === 'email-address' ? 'none' : 'sentences'}
        />
    );
}

function Section({
    step,
    title,
    description,
    gradient,
    children,
}: {
    step: number;
    title: string;
    description: string;
    gradient: GradientColors;
    children: ReactNode;
}) {
    return (
        <Card style={styles.section}>
            <View style={styles.sectionHeading}>
                <LinearGradient
                    colors={gradient}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={styles.stepBadge}>
                    <Text style={styles.stepBadgeText}>{step}</Text>
                </LinearGradient>
                <View style={styles.sectionHeadingCopy}>
                    <Text style={styles.sectionTitle}>{title}</Text>
                    <Text style={styles.sectionDescription}>{description}</Text>
                </View>
            </View>
            {children}
        </Card>
    );
}

function PresetSelector({
    title,
    presets,
    activeId,
    onSelect,
}: {
    title: string;
    presets: { id: string; name: string }[];
    activeId: string | null;
    onSelect: (id: string) => void;
}) {
    return (
        <View style={styles.presetSelector}>
            <Text style={styles.presetTitle}>⚡ {title}</Text>
            {presets.length ? (
                <View style={styles.presetOptions}>
                    {presets.map((preset) => (
                        <Pressable
                            key={preset.id}
                            onPress={() => onSelect(preset.id)}
                            style={[styles.presetButton, activeId === preset.id && styles.presetButtonSelected]}>
                            <Text style={[styles.presetButtonText, activeId === preset.id && styles.presetButtonTextSelected]}>
                                {activeId === preset.id ? `${preset.name} aplicado` : preset.name}
                            </Text>
                        </Pressable>
                    ))}
                </View>
            ) : (
                <Text style={styles.presetHint}>Nenhum preset salvo.</Text>
            )}
        </View>
    );
}

const initialTomador = {
    document: '',
    razaoSocial: '',
    email: '',
    codigoMunicipio: '',
};

const initialServico = {
    descricao: '',
    itemListaServico: '',
    codigoTributacaoNacional: '',
    codigoTributacaoMunicipio: '',
    localPrestacao: '',
    codigoMunicipioPrestacao: '',
    valor: '',
    aliquotaIss: '',
    issRetido: false,
    tributacaoIss: '1' as '1' | '2' | '3' | '4',
    informacoesAdicionais: '',
};

export default function EmitirScreen() {
    const { user } = useAuth();
    const { clients, selectedClient, selectedCertificate, selectedClientId, setSelectedClientId } = useClients();
    const missingProfile = selectedClient ? getMissingFiscalProfileFields(selectedClient) : [];
    const selectedCertificateUnavailable = !selectedCertificate
        || selectedCertificate.status !== 'active'
        || new Date(selectedCertificate.expiresAt) <= new Date();
    const [servicePresets, setServicePresets] = useState<ServicePreset[]>([]);
    const [recipientPresets, setRecipientPresets] = useState<RecipientPreset[]>([]);
    const [loading, setLoading] = useState(false);
    const [result, setResult] = useState<unknown>(null);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);
    const [ambiente, setAmbiente] = useState<NfseAmbiente>('homologacao');
    const [activeServicePreset, setActiveServicePreset] = useState<string | null>(null);
    const [activeRecipientPreset, setActiveRecipientPreset] = useState<string | null>(null);
    const [tomador, setTomador] = useState({ ...initialTomador });
    const [servico, setServico] = useState({ ...initialServico });
    const [dataCompetencia, setDataCompetencia] = useState(() => {
        const now = new Date();
        return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    });
    const [referencia, setReferencia] = useState('');
    const [historico, setHistorico] = useState<NfseHistoricoItem[]>([]);
    const [loadingHistorico, setLoadingHistorico] = useState(false);
    const [historicoError, setHistoricoError] = useState<string | null>(null);
    const [activeHistoryId, setActiveHistoryId] = useState<string | null>(null);
    const [historyVersion, setHistoryVersion] = useState(0);

    useFocusEffect(useCallback(() => {
        if (!user) {
            setServicePresets([]);
            setRecipientPresets([]);
            return undefined;
        }
        let active = true;

        loadPresetCatalog(user.id)
            .then((savedPresets) => {
                if (!active) return;
                setServicePresets(savedPresets.services);
                setRecipientPresets(savedPresets.recipients);
            })
            .catch((error) => {
                if (active) {
                    Alert.alert('Erro', error instanceof Error ? error.message : 'Não foi possível carregar os presets.');
                }
            });

        return () => {
            active = false;
        };
    }, [user]));

    useFocusEffect(useCallback(() => {
        if (!selectedClientId) {
            setHistorico([]);
            setLoadingHistorico(false);
            setHistoricoError(null);
            setActiveHistoryId(null);
            return undefined;
        }
        let active = true;
        setLoadingHistorico(true);
        setHistoricoError(null);
        setActiveHistoryId(null);

        listarHistoricoNfse(selectedClientId)
            .then((response) => {
                if (active) setHistorico(response.data);
            })
            .catch((error) => {
                if (!active) return;
                setHistorico([]);
                setHistoricoError(error instanceof Error ? error.message : 'Não foi possível carregar notas anteriores.');
            })
            .finally(() => {
                if (active) setLoadingHistorico(false);
            });

        return () => {
            active = false;
        };
    }, [selectedClientId, historyVersion]));

    const valorServico = parseCurrencyInput(servico.valor);
    const aliquotaPercentual = servico.aliquotaIss.trim() ? parseNumber(servico.aliquotaIss) : null;
    const valorIss = aliquotaPercentual !== null ? valorServico * (aliquotaPercentual / 100) : 0;

    const updateTomador = (field: keyof typeof tomador, value: string) => {
        setTomador((current) => ({ ...current, [field]: value }));
    };

    const updateServico = (field: keyof typeof servico, value: string | boolean) => {
        setServico((current) => ({ ...current, [field]: value }));
    };

    const applyRecipientPreset = (preset: RecipientPreset) => {
        setTomador({
            document: preset.document,
            razaoSocial: preset.razaoSocial,
            email: preset.email,
            codigoMunicipio: preset.codigoMunicipio,
        });
        setActiveRecipientPreset(preset.id);
        setActiveHistoryId(null);
    };

    const applyServicePreset = (preset: ServicePreset) => {
        setServico((current) => ({
            ...current,
            descricao: preset.descricao,
            itemListaServico: preset.itemListaServico,
            codigoTributacaoNacional: preset.codigoTributacaoNacional || current.codigoTributacaoNacional,
            codigoTributacaoMunicipio: preset.codigoTributacaoMunicipio || current.codigoTributacaoMunicipio,
            localPrestacao: preset.localPrestacao,
            codigoMunicipioPrestacao: preset.codigoMunicipioPrestacao || current.codigoMunicipioPrestacao,
            aliquotaIss: preset.aliquotaIss,
            issRetido: preset.issRetido,
            tributacaoIss: preset.tributacaoIss,
            informacoesAdicionais: preset.informacoesAdicionais,
        }));
        setActiveServicePreset(preset.id);
        setActiveHistoryId(null);
    };

    const applyHistory = (item: NfseHistoricoItem) => {
        setTomador({
            document: item.tomador.documento ? formatCpfOrCnpj(item.tomador.documento) : '',
            razaoSocial: item.tomador.razaoSocial ?? '',
            email: item.tomador.email ?? '',
            codigoMunicipio: item.tomador.codigoMunicipio ?? '',
        });
        setServico({
            ...initialServico,
            descricao: item.servico.descricao ?? '',
            codigoTributacaoNacional: item.servico.codigoTributacaoNacional ?? '',
            codigoTributacaoMunicipio: item.servico.codigoTributacaoMunicipio ?? '',
            codigoMunicipioPrestacao: item.servico.codigoMunicipioPrestacao ?? '',
            valor: formatCurrencyValueInput(item.servico.valor ?? 0),
            aliquotaIss: typeof item.servico.aliquotaIssPercentual === 'number'
                ? String(item.servico.aliquotaIssPercentual).replace('.', ',')
                : '',
            issRetido: Boolean(item.servico.issRetido),
            tributacaoIss: parseTributacaoIss(item.servico.tributacaoIss),
        });
        setDataCompetencia(item.dataCompetencia || dataCompetencia);
        setReferencia(item.referencia ?? '');
        setActiveHistoryId(item.id);
        setActiveRecipientPreset(null);
        setActiveServicePreset(null);
    };

    const handleEmitir = async () => {
        if (!selectedClient) {
            Alert.alert('Dados obrigatórios', 'Selecione o prestador do serviço.');
            return;
        }
        if (missingProfile.length) {
            Alert.alert(
                'Perfil NFS-e incompleto',
                `Complete o perfil fiscal do emitente: ${missingProfile.join(', ')}.`,
            );
            return;
        }
        if (selectedCertificateUnavailable) {
            Alert.alert('Certificado pendente', 'Envie um certificado A1 ativo e dentro da validade para este emitente antes de emitir a NFS-e.');
            return;
        }
        if (!tomador.razaoSocial.trim()) {
            Alert.alert('Dados obrigatórios', 'Informe a razão social ou nome do tomador.');
            return;
        }
        const tomadorDocumento = onlyDigits(tomador.document);
        if (tomadorDocumento && !isValidCpfOrCnpj(tomadorDocumento)) {
            Alert.alert('Documento inválido', 'Informe um CPF ou CNPJ válido para o tomador.');
            return;
        }
        if (!servico.descricao.trim()) {
            Alert.alert('Dados obrigatórios', 'Descreva o serviço prestado.');
            return;
        }
        if (!/^\d{6}$/.test(servico.codigoTributacaoNacional.trim())) {
            Alert.alert('Código de tributação inválido', 'Informe o código de tributação nacional do serviço com 6 dígitos.');
            return;
        }
        if (!/^\d{7}$/.test(servico.codigoMunicipioPrestacao.trim())) {
            Alert.alert('Município da prestação inválido', 'Informe o código IBGE do município onde o serviço foi prestado, com 7 dígitos.');
            return;
        }
        if (!/^\d{4}-\d{2}-\d{2}$/.test(dataCompetencia)) {
            Alert.alert('Competência inválida', 'Informe a data de competência no formato AAAA-MM-DD.');
            return;
        }
        if (valorServico <= 0) {
            Alert.alert('Dados obrigatórios', 'Informe um valor de serviço maior que zero.');
            return;
        }
        if (aliquotaPercentual !== null && (aliquotaPercentual < 0 || aliquotaPercentual > 100)) {
            Alert.alert('Dados inválidos', 'A alíquota de ISS deve estar entre 0% e 100%.');
            return;
        }

        Alert.alert(
            ambiente === 'producao' ? 'Confirmar emissão em PRODUÇÃO' : 'Confirmar emissão',
            `Emitente: ${selectedClient.legalName}\nTomador: ${tomador.razaoSocial.trim()}\nValor: ${formatCurrency(valorServico)}\nAmbiente: ${ambiente === 'producao' ? 'PRODUÇÃO' : 'Homologação'}`,
            [
                { text: 'Revisar', style: 'cancel' },
                {
                    text: 'Transmitir NFS-e',
                    style: ambiente === 'producao' ? 'destructive' : 'default',
                    onPress: () => void submitEmission(),
                },
            ],
        );
    };

    const submitEmission = async () => {
        if (!selectedClient) return;
        setLoading(true);
        setErrorMessage(null);
        setResult(null);
        try {
            const payload: EmitirNfseRequest = {
                ambiente,
                tomador: {
                    ...(onlyDigits(tomador.document) ? { documento: onlyDigits(tomador.document) } : {}),
                    razaoSocial: tomador.razaoSocial.trim(),
                    ...(tomador.email.trim() ? { email: tomador.email.trim() } : {}),
                    ...(tomador.codigoMunicipio.trim() ? { codigoMunicipio: tomador.codigoMunicipio.trim() } : {}),
                },
                dataCompetencia,
                servico: {
                    codigoMunicipioPrestacao: servico.codigoMunicipioPrestacao.trim(),
                    codigoTributacaoNacional: servico.codigoTributacaoNacional.trim(),
                    ...(servico.codigoTributacaoMunicipio.trim() ? { codigoTributacaoMunicipio: servico.codigoTributacaoMunicipio.trim() } : {}),
                    descricao: servico.descricao.trim(),
                    valor: valorServico,
                    ...(aliquotaPercentual !== null ? { aliquotaIssPercentual: aliquotaPercentual } : {}),
                    tributacaoIss: servico.tributacaoIss,
                    issRetido: servico.issRetido,
                },
                ...(referencia.trim() ? { referencia: referencia.trim() } : {}),
            };
            const response = await emitirNfse(payload, selectedClient.id);
            setResult(response.data ?? response);
            setHistoryVersion((version) => version + 1);
        } catch (error) {
            setErrorMessage(error instanceof Error ? error.message : 'Não foi possível emitir a NFS-e.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <Screen>
            <Stack.Screen options={{ title: 'Emitir NFS-e' }} />

            <PageHero
                eyebrow="Emissão"
                title="Emitir NFS-e"
                subtitle="Preencha os dados do serviço e do tomador por etapas."
                icon="🧾"
                colors={['#0EA5E9', '#4F46E5', '#7C3AED']}>
                <View style={styles.heroSteps}>
                    {steps.map((step, index) => (
                        <View key={step} style={styles.heroStepChip}>
                            <Text style={styles.heroStepText}>{index + 1}. {step}</Text>
                        </View>
                    ))}
                </View>
            </PageHero>

            <Section
                step={1}
                title="Prestador"
                description="Escolha a empresa que prestará o serviço. Os dados fiscais serão preenchidos automaticamente."
                gradient={['#4F46E5', '#7C3AED']}>
                <ClientPicker
                    clients={clients}
                    selectedClientId={selectedClientId}
                    onSelect={setSelectedClientId}
                    label="Emitente"
                    hint="A emissão usa o certificado digital A1 e o perfil fiscal NFS-e deste emitente."
                />
                {selectedClient && (missingProfile.length > 0 || selectedCertificateUnavailable) ? (
                    <>
                        <InlineNotice
                            tone="warning"
                            message={[
                                missingProfile.length ? `Perfil fiscal incompleto: ${missingProfile.join(', ')}.` : '',
                                !selectedCertificate ? 'Certificado A1 ausente.' : selectedCertificateUnavailable ? 'Certificado A1 vencido ou inativo.' : '',
                            ].filter(Boolean).join(' ')}
                        />
                        <Link href="/clientes" style={styles.readinessLink}>
                            Completar cadastro do emitente →
                        </Link>
                    </>
                ) : null}
            </Section>

            <Card style={styles.historyCard}>
                <View style={styles.historyHeading}>
                    <Text style={styles.historyTitle}>🕘 Notas anteriores deste emitente</Text>
                    <Text style={styles.historyDescription}>
                        Escolha uma NFS-e já emitida para carregar tomador, serviço, valores e data de competência.
                    </Text>
                </View>
                {!selectedClientId ? (
                    <Text style={styles.historyHint}>Selecione um emitente para consultar o histórico.</Text>
                ) : loadingHistorico ? (
                    <Text style={styles.historyHint}>Carregando notas anteriores...</Text>
                ) : historicoError ? (
                    <InlineNotice tone="warning" message={historicoError} />
                ) : historico.length ? (
                    <View style={styles.historyList}>
                        {historico.map((item) => {
                            const selected = activeHistoryId === item.id;
                            const createdAt = new Date(item.createdAt);
                            const dateLabel = Number.isNaN(createdAt.getTime())
                                ? item.dataCompetencia
                                : createdAt.toLocaleDateString('pt-BR');
                            return (
                                <Pressable
                                    key={item.id}
                                    onPress={() => applyHistory(item)}
                                    accessibilityRole="button"
                                    accessibilityLabel={`Usar dados da nota de ${dateLabel} para ${item.tomador.razaoSocial}`}
                                    style={[styles.historyOption, selected && styles.historyOptionSelected]}>
                                    <View style={styles.historyOptionCopy}>
                                        <Text style={styles.historyOptionTitle} numberOfLines={1}>
                                            {item.tomador.razaoSocial}
                                        </Text>
                                        <Text style={styles.historyOptionMeta} numberOfLines={2}>
                                            {dateLabel} · {formatCurrency(item.servico.valor)} · Competência {item.dataCompetencia}
                                            {item.ambiente === 'producao' ? ' · Produção' : ' · Homologação'}
                                        </Text>
                                        <Text style={styles.historyOptionService} numberOfLines={1}>
                                            {item.servico.descricao}
                                        </Text>
                                    </View>
                                    <Text style={[styles.historyOptionAction, selected && styles.historyOptionActionSelected]}>
                                        {selected ? 'Carregada ✓' : 'Usar dados'}
                                    </Text>
                                </Pressable>
                            );
                        })}
                    </View>
                ) : (
                    <Text style={styles.historyHint}>
                        Nenhuma NFS-e emitida para este emitente ainda. Após a primeira emissão, ela aparecerá aqui.
                    </Text>
                )}
                {activeHistoryId ? (
                    <InlineNotice
                        tone="warning"
                        message="Dados carregados de uma nota anterior. Revise a data de competência e o valor antes de transmitir."
                    />
                ) : null}
            </Card>

            <Section
                step={2}
                title="Tomador"
                description="Informe quem contratou o serviço."
                gradient={['#059669', '#10B981']}>
                <PresetSelector
                    title="Preset de tomador"
                    presets={recipientPresets.map((preset) => ({ id: preset.id, name: preset.name }))}
                    activeId={activeRecipientPreset}
                    onSelect={(id) => {
                        const preset = recipientPresets.find((item) => item.id === id);
                        if (preset) applyRecipientPreset(preset);
                    }}
                />
                <Field label="CPF ou CNPJ" value={tomador.document} onChangeText={(value) => updateTomador('document', formatCpfOrCnpj(value))} keyboardType="numeric" placeholder="Opcional" />
                <Field label="Nome ou razão social" value={tomador.razaoSocial} onChangeText={(value) => updateTomador('razaoSocial', value)} required />
                <View style={styles.twoColumns}>
                    <Field label="E-mail" value={tomador.email} onChangeText={(value) => updateTomador('email', value)} keyboardType="email-address" />
                    <Field label="Código do município (IBGE)" value={tomador.codigoMunicipio} onChangeText={(value) => updateTomador('codigoMunicipio', value)} keyboardType="numeric" placeholder="Opcional" />
                </View>
            </Section>

            <Section
                step={3}
                title="Serviço"
                description="Descreva o serviço prestado, o valor e a tributação do ISS."
                gradient={['#F59E0B', '#F97316']}>
                <PresetSelector
                    title="Preset de serviço (NFS-e)"
                    presets={servicePresets.map((preset) => ({ id: preset.id, name: preset.name }))}
                    activeId={activeServicePreset}
                    onSelect={(id) => {
                        const preset = servicePresets.find((item) => item.id === id);
                        if (preset) applyServicePreset(preset);
                    }}
                />
                {(!!servico.localPrestacao || !!servico.informacoesAdicionais) && (
                    <View style={styles.serviceHintBox}>
                        {!!servico.localPrestacao && (
                            <Text style={styles.serviceHintText}>Local da prestação: {servico.localPrestacao}</Text>
                        )}
                        {!!servico.informacoesAdicionais && (
                            <Text style={styles.serviceHintText}>{servico.informacoesAdicionais}</Text>
                        )}
                    </View>
                )}
                <Field
                    label="Descrição do serviço"
                    value={servico.descricao}
                    onChangeText={(value) => updateServico('descricao', value)}
                    required
                    multiline
                    placeholder="Ex.: Produção e realização de show/evento musical"
                />
                <View style={styles.twoColumns}>
                    <Field label="Código de tributação nacional" value={servico.codigoTributacaoNacional} onChangeText={(value) => updateServico('codigoTributacaoNacional', value)} keyboardType="numeric" required placeholder="6 dígitos" />
                    <Field label="Código de tributação municipal" value={servico.codigoTributacaoMunicipio} onChangeText={(value) => updateServico('codigoTributacaoMunicipio', value)} placeholder="Opcional" />
                </View>
                <Field label="Município da prestação (código IBGE)" value={servico.codigoMunicipioPrestacao} onChangeText={(value) => updateServico('codigoMunicipioPrestacao', value)} keyboardType="numeric" required placeholder="7 dígitos" />
                <View style={styles.twoColumns}>
                    <Field label="Valor do serviço (R$)" value={servico.valor} onChangeText={(value) => updateServico('valor', formatCurrencyInput(value))} keyboardType="numeric" required placeholder="0,00" />
                    <Field label="Alíquota ISS (%)" value={servico.aliquotaIss} onChangeText={(value) => updateServico('aliquotaIss', value)} keyboardType="numeric" placeholder="Ex.: 2" />
                </View>
                <View style={styles.field}>
                    <Text style={styles.label}>Enquadramento do ISS</Text>
                    <View style={styles.choiceGroup}>
                        {([
                            ['1', 'Tributável'],
                            ['2', 'Imunidade'],
                            ['3', 'Exportação'],
                            ['4', 'Não incidência'],
                        ] as const).map(([value, label]) => {
                            const selected = servico.tributacaoIss === value;
                            return (
                                <Pressable
                                    key={value}
                                    onPress={() => updateServico('tributacaoIss', value)}
                                    style={[styles.choice, selected && { backgroundColor: Palette.indigo, borderColor: Palette.indigo }]}>
                                    <Text style={selected ? styles.choiceTextSelected : styles.choiceText}>{label}</Text>
                                </Pressable>
                            );
                        })}
                    </View>
                </View>
                <View style={styles.choiceRow}>
                    <View style={styles.switchCopy}>
                        <Text style={styles.label}>ISS retido pelo tomador</Text>
                        <Text style={styles.switchHint}>Ative quando o tomador for responsável pela retenção do ISS.</Text>
                    </View>
                    <Switch
                        value={servico.issRetido}
                        onValueChange={(value) => updateServico('issRetido', value)}
                        trackColor={{ false: Palette.borderStrong, true: '#F9A8D4' }}
                        thumbColor={servico.issRetido ? Palette.pink : Palette.white}
                        ios_backgroundColor={Palette.borderStrong}
                    />
                </View>
            </Section>

            <Section
                step={4}
                title="Finalização"
                description="Revise as informações antes de transmitir a NFS-e."
                gradient={['#EC4899', '#F43F5E']}>
                <AmbienteSelector value={ambiente} onChange={setAmbiente} />
                {ambiente === 'producao' ? (
                    <InlineNotice
                        tone="error"
                        message="Você está em PRODUÇÃO. A transmissão emitirá uma nota fiscal real e não poderá ser desfeita."
                    />
                ) : null}
                <Field label="Referência" value={referencia} onChangeText={setReferencia} placeholder="Opcional (ex.: nome do evento)" />
                <Field label="Data de competência" value={dataCompetencia} onChangeText={setDataCompetencia} required placeholder="AAAA-MM-DD" />
                <View style={styles.totalBox}>
                    <View style={styles.totalColumn}>
                        <Text style={styles.totalLabel}>Valor do serviço</Text>
                        <Text style={styles.total}>{formatCurrency(valorServico)}</Text>
                    </View>
                    <View style={styles.totalColumn}>
                        <Text style={styles.totalLabel}>ISS estimado{aliquotaPercentual !== null ? ` (${aliquotaPercentual}%)` : ''}</Text>
                        <Text style={styles.totalSecondary}>{formatCurrency(valorIss)}</Text>
                    </View>
                </View>
                <AppButton
                    label={loading ? 'Enviando...' : 'Emitir NFS-e'}
                    onPress={handleEmitir}
                    loading={loading}
                    icon="🚀"
                    gradient={['#4F46E5', '#7C3AED', '#EC4899']}
                />
                {errorMessage ? <InlineNotice message={errorMessage} /> : null}
            </Section>

            {result ? (
                <View style={styles.resultWrap}>
                    <NfseResultCard data={result} title="Emissão concluída" icon="🧾" />
                </View>
            ) : null}
        </Screen>
    );
}

const styles = StyleSheet.create({
    section: {
        gap: 14,
    },
    sectionHeading: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
    },
    stepBadge: {
        width: 42,
        height: 42,
        borderRadius: 14,
        alignItems: 'center',
        justifyContent: 'center',
    },
    stepBadgeText: {
        color: Palette.white,
        fontSize: 18,
        fontWeight: '800',
    },
    sectionHeadingCopy: {
        flex: 1,
        gap: 3,
    },
    sectionTitle: {
        color: Palette.ink,
        fontSize: 18,
        lineHeight: 23,
        fontWeight: '800',
        letterSpacing: -0.2,
    },
    sectionDescription: {
        color: Palette.inkSoft,
        fontSize: 13,
        lineHeight: 18,
    },
    heroSteps: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 8,
    },
    heroStepChip: {
        backgroundColor: 'rgba(255,255,255,0.16)',
        borderColor: 'rgba(255,255,255,0.24)',
        borderWidth: 1,
        borderRadius: 999,
        paddingHorizontal: 10,
        paddingVertical: 5,
    },
    heroStepText: {
        color: Palette.white,
        fontSize: 11,
        fontWeight: '700',
    },
    field: {
        flex: 1,
        gap: 6,
    },
    label: {
        color: Palette.ink,
        fontSize: 13,
        fontWeight: '700',
    },
    twoColumns: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 12,
    },
    choiceRow: {
        alignItems: 'center',
        flexDirection: 'row',
        flexWrap: 'wrap',
        justifyContent: 'space-between',
        gap: 10,
    },
    choiceGroup: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 8,
    },
    choice: {
        backgroundColor: Palette.surfaceMuted,
        borderColor: Palette.borderStrong,
        borderRadius: 12,
        borderWidth: 1.5,
        paddingHorizontal: 14,
        paddingVertical: 9,
    },
    choiceText: {
        color: Palette.inkSoft,
        fontSize: 13,
        fontWeight: '700',
    },
    choiceTextSelected: {
        color: Palette.white,
        fontSize: 13,
        fontWeight: '800',
    },
    presetSelector: {
        backgroundColor: Palette.violetSoft,
        borderColor: '#DFD3FF',
        borderRadius: 16,
        borderWidth: 1,
        gap: 10,
        padding: 14,
    },
    presetTitle: {
        color: Palette.violet,
        fontSize: 14,
        fontWeight: '800',
    },
    presetOptions: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 8,
    },
    presetButton: {
        alignItems: 'center',
        alignSelf: 'flex-start',
        backgroundColor: Palette.surface,
        borderColor: '#C4B5FD',
        borderRadius: 999,
        borderWidth: 1.5,
        paddingHorizontal: 12,
        paddingVertical: 8,
    },
    presetButtonSelected: {
        backgroundColor: Palette.violet,
        borderColor: Palette.violet,
    },
    presetButtonText: {
        color: Palette.violet,
        fontSize: 12,
        fontWeight: '800',
    },
    presetButtonTextSelected: {
        color: Palette.white,
    },
    presetHint: {
        color: Palette.inkSoft,
        fontSize: 12,
        lineHeight: 17,
    },
    serviceHintBox: {
        backgroundColor: Palette.amberSoft,
        borderColor: '#FDE3B0',
        borderRadius: 14,
        borderWidth: 1,
        gap: 4,
        paddingHorizontal: 12,
        paddingVertical: 10,
    },
    serviceHintText: {
        color: Palette.warning,
        fontSize: 12,
        lineHeight: 17,
        fontWeight: '600',
    },
    switchCopy: {
        flex: 1,
        gap: 3,
    },
    switchHint: {
        color: Palette.inkSoft,
        fontSize: 12,
    },
    totalBox: {
        alignItems: 'center',
        backgroundColor: Palette.indigoSoft,
        borderColor: '#D9DCFF',
        borderRadius: 16,
        borderWidth: 1,
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 12,
        justifyContent: 'space-between',
        paddingHorizontal: 16,
        paddingVertical: 14,
    },
    totalColumn: {
        gap: 2,
    },
    totalLabel: {
        color: Palette.inkSoft,
        fontSize: 13,
        fontWeight: '700',
    },
    total: {
        color: Palette.indigo,
        fontSize: 20,
        fontWeight: '800',
    },
    totalSecondary: {
        color: Palette.violet,
        fontSize: 18,
        fontWeight: '800',
    },
    resultWrap: {
        gap: 10,
    },
    readinessLink: {
        color: Palette.indigo,
        fontSize: 13,
        fontWeight: '800',
    },
    historyCard: {
        gap: 12,
    },
    historyHeading: {
        gap: 3,
    },
    historyTitle: {
        color: Palette.ink,
        fontSize: 17,
        lineHeight: 22,
        fontWeight: '800',
        letterSpacing: -0.2,
    },
    historyDescription: {
        color: Palette.inkSoft,
        fontSize: 13,
        lineHeight: 18,
    },
    historyHint: {
        color: Palette.inkSoft,
        fontSize: 13,
        lineHeight: 18,
    },
    historyList: {
        gap: 8,
    },
    historyOption: {
        alignItems: 'center',
        backgroundColor: Palette.surfaceMuted,
        borderColor: Palette.border,
        borderRadius: 16,
        borderWidth: 1.5,
        flexDirection: 'row',
        gap: 12,
        justifyContent: 'space-between',
        paddingHorizontal: 14,
        paddingVertical: 12,
    },
    historyOptionSelected: {
        backgroundColor: Palette.indigoSoft,
        borderColor: Palette.indigo,
    },
    historyOptionCopy: {
        flex: 1,
        gap: 2,
    },
    historyOptionTitle: {
        color: Palette.ink,
        fontSize: 14,
        fontWeight: '800',
    },
    historyOptionMeta: {
        color: Palette.inkSoft,
        fontSize: 12,
        lineHeight: 17,
    },
    historyOptionService: {
        color: Palette.muted,
        fontSize: 12,
        lineHeight: 17,
    },
    historyOptionAction: {
        color: Palette.indigo,
        fontSize: 12,
        fontWeight: '800',
    },
    historyOptionActionSelected: {
        color: Palette.green,
    },
});
