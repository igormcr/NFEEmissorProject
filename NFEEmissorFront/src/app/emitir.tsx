import { LinearGradient } from 'expo-linear-gradient';
import { Link, Stack, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import {
    Alert,
    Pressable,
    StyleSheet,
    Switch,
    Text,
    TextInput,
    View,
} from 'react-native';

import { AppButton } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { PageHero } from '@/components/ui/page-hero';
import { ResultPanel } from '@/components/ui/result-panel';
import { Screen } from '@/components/ui/screen';
import { Card } from '@/components/ui/surface';
import { TextField } from '@/components/ui/text-field';
import { Palette, type GradientColors } from '@/constants/theme';
import { emitirNfe, listClients } from '@/lib/nfe-api';
import { loadPresetCatalog } from '@/lib/preset-storage';
import { useAuth } from '@/hooks/use-auth';
import { Client } from '@/types/nfe';
import type { NotePreset, ProductPreset, RecipientPreset } from '@/types/preset';

type ItemForm = {
    codigo: string;
    descricao: string;
    quantidade: string;
    valorUnitario: string;
    ncm: string;
    cfop: string;
    unidade: string;
};

const emptyItem: ItemForm = {
    codigo: '1',
    descricao: '',
    quantidade: '1',
    valorUnitario: '',
    ncm: '',
    cfop: '5102',
    unidade: 'UN',
};

const parseNumber = (value: string) => Number(value.replace(',', '.')) || 0;
const onlyDigits = (value: string) => value.replace(/\D/g, '');

const steps = ['Emitente', 'Nota', 'Destinatário', 'Produtos', 'Finalização'];

function Field({
    label,
    value,
    onChangeText,
    placeholder,
    keyboardType = 'default',
    required = false,
}: {
    label: string;
    value: string;
    onChangeText: (value: string) => void;
    placeholder?: string;
    keyboardType?: 'default' | 'numeric' | 'email-address';
    required?: boolean;
}) {
    return (
        <TextField
            label={label}
            value={value}
            onChangeText={onChangeText}
            placeholder={placeholder}
            keyboardType={keyboardType}
            required={required}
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

export default function EmitirScreen() {
    const { user } = useAuth();
    const [clients, setClients] = useState<Client[]>([]);
    const [notePresets, setNotePresets] = useState<NotePreset[]>([]);
    const [recipientPresets, setRecipientPresets] = useState<RecipientPreset[]>([]);
    const [productPresets, setProductPresets] = useState<ProductPreset[]>([]);
    const [selectedClientId, setSelectedClientId] = useState<string | null>(null);
    const [clientSearch, setClientSearch] = useState('');
    const [clientDropdownOpen, setClientDropdownOpen] = useState(false);
    const [gerarDanfe, setGerarDanfe] = useState(true);
    const [loading, setLoading] = useState(false);
    const [result, setResult] = useState<string | null>(null);
    const [ambienteEmissao, setAmbienteEmissao] = useState<'1' | '2'>('2');
    const [serie, setSerie] = useState('1');
    const [numeroNfe, setNumeroNfe] = useState('1');
    const [naturezaOperacao, setNaturezaOperacao] = useState('Venda de produção do estabelecimento');
    const [activeNotePreset, setActiveNotePreset] = useState<string | null>(null);
    const [activeRecipientPreset, setActiveRecipientPreset] = useState<string | null>(null);
    const [activeProductPreset, setActiveProductPreset] = useState<string | null>(null);
    const [recipient, setRecipient] = useState({ document: '', name: '', email: '', ie: '', street: '', number: '', neighborhood: '', cityCode: '', city: '', uf: 'SP', cep: '' });
    const [items, setItems] = useState<ItemForm[]>([{ ...emptyItem }]);
    const [additionalInfo, setAdditionalInfo] = useState('');

    useFocusEffect(useCallback(() => {
        let active = true;

        Promise.all([
            listClients(),
            user ? loadPresetCatalog(user.id) : Promise.resolve({ notes: [], recipients: [], products: [] }),
        ])
            .then(([clientsResponse, savedPresets]) => {
                if (!active) return;

                setClients(clientsResponse.data);
                setNotePresets(savedPresets.notes);
                setRecipientPresets(savedPresets.recipients);
                setProductPresets(savedPresets.products);
                setSelectedClientId((current) => (
                    clientsResponse.data.some((client) => client.id === current)
                        ? current
                        : clientsResponse.data[0]?.id ?? null
                ));
                setClientDropdownOpen(false);
            })
            .catch((error) => {
                if (active) {
                    Alert.alert('Erro', error instanceof Error ? error.message : 'Não foi possível carregar os clientes.');
                }
            });

        return () => {
            active = false;
        };
    }, [user]));

    const selectedClient = clients.find((client) => client.id === selectedClientId);
    const filteredClients = useMemo(() => {
        const search = clientSearch.trim().toLowerCase();
        if (!search) return clients;
        return clients.filter((client) => `${client.legalName} ${client.tradeName ?? ''} ${client.cnpj}`.toLowerCase().includes(search));
    }, [clientSearch, clients]);
    const total = items.reduce((sum, item) => sum + parseNumber(item.quantidade) * parseNumber(item.valorUnitario), 0);

    const updateItem = (index: number, field: keyof ItemForm, value: string) => {
        setItems((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, [field]: value } : item));
    };

    const updateRecipient = (field: keyof typeof recipient, value: string) => {
        setRecipient((current) => ({ ...current, [field]: value }));
    };

    const applyNotePreset = (preset: NotePreset) => {
        setNaturezaOperacao(preset.naturezaOperacao);
        setAdditionalInfo(preset.informacoesAdicionais);
        setActiveNotePreset(preset.id);
    };

    const applyRecipientPreset = (preset: RecipientPreset) => {
        setRecipient({
            document: preset.document,
            name: preset.recipientName,
            email: preset.email,
            ie: preset.ie,
            street: preset.street,
            number: preset.number,
            neighborhood: preset.neighborhood,
            cityCode: preset.cityCode,
            city: preset.city,
            uf: preset.uf,
            cep: preset.cep,
        });
        setActiveRecipientPreset(preset.id);
    };

    const applyProductPreset = (preset: ProductPreset) => {
        setItems((current) => current.map((item, index) => index === 0 ? ({
            ...item,
            cfop: preset.cfop,
            codigo: preset.codigo,
            ncm: preset.ncm,
            unidade: preset.unidade,
            descricao: preset.descricao,
        }) : item));
        setActiveProductPreset(preset.id);
    };

    const handleEmitir = async () => {
        if (!selectedClient) {
            Alert.alert('Dados obrigatórios', 'Selecione o cliente emitente.');
            return;
        }
        if (!recipient.name.trim() || !recipient.street.trim() || !items.some((item) => item.descricao.trim())) {
            Alert.alert('Dados obrigatórios', 'Preencha o destinatário e adicione pelo menos um produto com descrição.');
            return;
        }

        setLoading(true);
        try {
            const payload = {
                ambienteEmissao,
                serie,
                numeroNfe: Number(numeroNfe) || 1,
                naturezaOperacao,
                tipoOperacao: '1',
                formatoImpressaoDanfe: '1',
                tipoEmissao: '1',
                finalidadeEmissao: '1',
                consumidorFinal: '0',
                indicadorPresencaComprador: '0',
                emitente: {
                    cnpj: onlyDigits(selectedClient.cnpj),
                    razaoSocial: selectedClient.legalName,
                    nomeFantasia: selectedClient.tradeName ?? selectedClient.legalName,
                    inscricaoEstadual: selectedClient.stateRegistration ?? '',
                    inscricaoMunicipal: selectedClient.municipalRegistration ?? '',
                    cnaeFiscal: '',
                    codigoRegimeTributario: selectedClient.taxRegime ?? '3',
                    endereco: selectedClient.address,
                },
                destinatario: {
                    cnpj: onlyDigits(recipient.document),
                    nomeRazaoSocial: recipient.name,
                    inscricaoEstadual: recipient.ie,
                    indicadorIe: recipient.ie ? '1' : '9',
                    email: recipient.email,
                    endereco: {
                        logradouro: recipient.street,
                        numero: recipient.number,
                        bairro: recipient.neighborhood,
                        codigoMunicipio: recipient.cityCode,
                        nomeMunicipio: recipient.city,
                        uf: recipient.uf,
                        cep: onlyDigits(recipient.cep),
                        codigoPais: '1058',
                        nomePais: 'Brasil',
                    },
                },
                produtos: items.filter((item) => item.descricao.trim()).map((item) => {
                    const quantity = parseNumber(item.quantidade);
                    const unitPrice = parseNumber(item.valorUnitario);
                    const itemTotal = quantity * unitPrice;
                    return {
                        codigoProduto: item.codigo,
                        descricao: item.descricao,
                        ncmSh: item.ncm,
                        cfop: item.cfop,
                        unidadeComercial: item.unidade,
                        quantidadeComercial: quantity,
                        valorUnitarioComercial: unitPrice,
                        valorBruto: itemTotal,
                        unidadeTributavel: item.unidade,
                        quantidadeTributavel: quantity,
                        valorUnitarioTributavel: unitPrice,
                        valorFrete: 0,
                        valorSeguro: 0,
                        valorDesconto: 0,
                        valorOutrasDespesas: 0,
                        indicadorComposicaoTotal: '1',
                        impostos: {
                            icms: {
                                cst: '00',
                                origem: '0',
                                baseCalculo: itemTotal,
                                modalidadeBaseCalculo: '3',
                                aliquota: 0,
                                valor: 0,
                                baseCalculoSt: 0,
                                modalidadeBaseCalculoSt: '4',
                                aliquotaSt: 0,
                                valorSt: 0,
                                mvaAjustado: 0,
                                percentualReducaoBaseCalculo: 0,
                                percentualDiferimento: 0,
                                valorIcmsDiferido: 0,
                                valorIcmsOperacao: 0,
                                valorDesonerado: 0,
                                percentualFcp: 0,
                                valorFcp: 0,
                            },
                            pis: { cst: '01', baseCalculo: itemTotal, aliquota: 0, valor: 0 },
                            cofins: { cst: '01', baseCalculo: itemTotal, aliquota: 0, valor: 0 },
                        },
                    };
                }),
                transporte: { modalidadeFrete: '9' },
                pagamentos: [{ meioPagamento: '01', valor: total }],
                notasReferenciadas: [],
                informacoesAdicionais: additionalInfo,
                informacoesAdicionaisFisco: '',
            };
            const response = await emitirNfe(payload, gerarDanfe, selectedClient.id);
            setResult(JSON.stringify(response.data ?? response, null, 2));
        } catch (error) {
            Alert.alert('Erro', error instanceof Error ? error.message : 'Não foi possível emitir a NFe.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <Screen>
            <Stack.Screen options={{ title: 'Emitir NFe' }} />

            <PageHero
                eyebrow="Emissão"
                title="Emitir NFe"
                subtitle="Preencha os dados por etapas. Campos com * são obrigatórios."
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
                title="Emitente"
                description="Escolha uma empresa cadastrada. Os dados fiscais serão preenchidos automaticamente."
                gradient={['#4F46E5', '#7C3AED']}>
                <View style={styles.field}>
                    <Text style={styles.label}>Cliente emitente</Text>
                    <View style={styles.clientPicker}>
                        <TextInput
                            value={clientSearch}
                            onChangeText={(value) => {
                                setClientSearch(value);
                                setClientDropdownOpen(true);
                            }}
                            onFocus={() => setClientDropdownOpen(true)}
                            placeholder="Pesquisar por razão social ou CNPJ"
                            placeholderTextColor={Palette.muted}
                            style={styles.clientSearchInput}
                            autoCapitalize="sentences"
                        />
                        <Pressable
                            onPress={() => setClientDropdownOpen((open) => !open)}
                            style={styles.dropdownButton}
                            accessibilityLabel={clientDropdownOpen ? 'Fechar lista de clientes' : 'Abrir lista de clientes'}>
                            <Text style={styles.dropdownIcon}>{clientDropdownOpen ? '▴' : '▾'}</Text>
                        </Pressable>
                    </View>
                </View>
                {clientDropdownOpen && (
                    <View style={styles.clientList}>
                        {filteredClients.map((client) => (
                            <Pressable
                                key={client.id}
                                onPress={() => {
                                    setSelectedClientId(client.id);
                                    setClientSearch('');
                                    setClientDropdownOpen(false);
                                }}
                                style={[styles.clientOption, client.id === selectedClientId && styles.clientOptionSelected]}>
                                <Text style={styles.clientOptionTitle}>{client.legalName}</Text>
                                <Text style={styles.clientOptionText}>{client.tradeName || 'Sem nome fantasia'} · CNPJ {client.cnpj}</Text>
                            </Pressable>
                        ))}
                        {!clients.length && <Text style={styles.hint}>Cadastre um cliente para começar.</Text>}
                        {!!clients.length && !filteredClients.length && <Text style={styles.hint}>Nenhum cliente encontrado.</Text>}
                    </View>
                )}
                {!!selectedClient && !clientDropdownOpen && (
                    <View style={styles.selectedClientBox}>
                        <Text style={styles.selectedClientText}>
                            ✅ Selecionado: {selectedClient.legalName} · CNPJ {selectedClient.cnpj}
                        </Text>
                    </View>
                )}
            </Section>

            <Section
                step={2}
                title="Dados da nota"
                description="Defina o ambiente e a operação da emissão."
                gradient={['#0EA5E9', '#3B82F6']}>
                <View style={styles.choiceRow}>
                    <Text style={styles.label}>Ambiente</Text>
                    <View style={styles.choiceGroup}>
                        {(['2', '1'] as const).map((value) => {
                            const selected = ambienteEmissao === value;
                            const activeColor = value === '2' ? Palette.amber : Palette.emerald;
                            return (
                                <Pressable
                                    key={value}
                                    onPress={() => setAmbienteEmissao(value)}
                                    style={[styles.choice, selected && { backgroundColor: activeColor, borderColor: activeColor }]}>
                                    <Text style={selected ? styles.choiceTextSelected : styles.choiceText}>
                                        {value === '2' ? 'Homologação' : 'Produção'}
                                    </Text>
                                </Pressable>
                            );
                        })}
                    </View>
                </View>
                <View style={styles.twoColumns}>
                    <Field label="Série" value={serie} onChangeText={setSerie} keyboardType="numeric" required />
                    <Field label="Número da NFe" value={numeroNfe} onChangeText={setNumeroNfe} keyboardType="numeric" required />
                </View>
                <Field label="Natureza da operação" value={naturezaOperacao} onChangeText={setNaturezaOperacao} required />
                <View style={styles.presetBox}>
                    <View style={styles.presetCopy}>
                        <Text style={styles.presetTitle}>⚡ Preset de dados da nota</Text>
                        <Text style={styles.presetDescription}>Natureza da operação e informações adicionais.</Text>
                    </View>
                    {notePresets.length > 0 && (
                        <View style={styles.presetOptions}>
                            {notePresets.map((preset) => (
                                <Pressable
                                    key={preset.id}
                                    onPress={() => applyNotePreset(preset)}
                                    style={[styles.presetButton, activeNotePreset === preset.id && styles.presetButtonSelected]}
                                    accessibilityRole="button"
                                    accessibilityLabel={`Aplicar preset ${preset.name}`}>
                                    <Text style={[styles.presetButtonText, activeNotePreset === preset.id && styles.presetButtonTextSelected]}>
                                        {activeNotePreset === preset.id ? `${preset.name} aplicado` : preset.name}
                                    </Text>
                                </Pressable>
                            ))}
                        </View>
                    )}
                    {!notePresets.length && <Text style={styles.presetHint}>Nenhum preset salvo.</Text>}
                    <Link href="/presets" asChild>
                        <Pressable style={styles.managePresetsButton}>
                            <Text style={styles.managePresetsText}>Gerenciar presets →</Text>
                        </Pressable>
                    </Link>
                </View>
            </Section>

            <Section
                step={3}
                title="Destinatário"
                description="Informe quem receberá a mercadoria ou serviço."
                gradient={['#059669', '#10B981']}>
                <PresetSelector
                    title="Preset de destinatário"
                    presets={recipientPresets.map((preset) => ({ id: preset.id, name: preset.name }))}
                    activeId={activeRecipientPreset}
                    onSelect={(id) => {
                        const preset = recipientPresets.find((item) => item.id === id);
                        if (preset) applyRecipientPreset(preset);
                    }}
                />
                <Field label="CPF ou CNPJ" value={recipient.document} onChangeText={(value) => updateRecipient('document', value)} keyboardType="numeric" placeholder="Opcional" />
                <Field label="Nome ou razão social" value={recipient.name} onChangeText={(value) => updateRecipient('name', value)} required />
                <View style={styles.twoColumns}>
                    <Field label="E-mail" value={recipient.email} onChangeText={(value) => updateRecipient('email', value)} keyboardType="email-address" />
                    <Field label="Inscrição estadual" value={recipient.ie} onChangeText={(value) => updateRecipient('ie', value)} />
                </View>
                <View style={styles.separator} />
                <Text style={styles.subheading}>🏠 Endereço</Text>
                <Field label="Logradouro" value={recipient.street} onChangeText={(value) => updateRecipient('street', value)} required />
                <View style={styles.twoColumns}>
                    <Field label="Número" value={recipient.number} onChangeText={(value) => updateRecipient('number', value)} />
                    <Field label="CEP" value={recipient.cep} onChangeText={(value) => updateRecipient('cep', value)} keyboardType="numeric" />
                </View>
                <Field label="Bairro" value={recipient.neighborhood} onChangeText={(value) => updateRecipient('neighborhood', value)} />
                <View style={styles.twoColumns}>
                    <Field label="Cidade" value={recipient.city} onChangeText={(value) => updateRecipient('city', value)} />
                    <Field label="UF" value={recipient.uf} onChangeText={(value) => updateRecipient('uf', value.toUpperCase())} />
                </View>
                <Field label="Código do município" value={recipient.cityCode} onChangeText={(value) => updateRecipient('cityCode', value)} keyboardType="numeric" />
            </Section>

            <Section
                step={4}
                title="Produtos"
                description="Adicione os itens. O total e o pagamento são calculados automaticamente."
                gradient={['#F59E0B', '#F97316']}>
                <PresetSelector
                    title="Preset de produto (aplica no primeiro item)"
                    presets={productPresets.map((preset) => ({ id: preset.id, name: preset.name }))}
                    activeId={activeProductPreset}
                    onSelect={(id) => {
                        const preset = productPresets.find((item) => item.id === id);
                        if (preset) applyProductPreset(preset);
                    }}
                />
                {items.map((item, index) => (
                    <View key={`${index}-${item.codigo}`} style={styles.itemCard}>
                        <View style={styles.itemHeader}>
                            <Text style={styles.itemBadge}>Item {index + 1}</Text>
                            {items.length > 1 && (
                                <Pressable
                                    onPress={() => setItems((current) => current.filter((_, itemIndex) => itemIndex !== index))}
                                    style={styles.removeButton}>
                                    <Text style={styles.removeText}>Remover</Text>
                                </Pressable>
                            )}
                        </View>
                        <View style={styles.twoColumns}>
                            <Field label="Código" value={item.codigo} onChangeText={(value) => updateItem(index, 'codigo', value)} />
                            <Field label="Unidade" value={item.unidade} onChangeText={(value) => updateItem(index, 'unidade', value.toUpperCase())} />
                        </View>
                        <Field label="Descrição" value={item.descricao} onChangeText={(value) => updateItem(index, 'descricao', value)} required />
                        <View style={styles.twoColumns}>
                            <Field label="Quantidade" value={item.quantidade} onChangeText={(value) => updateItem(index, 'quantidade', value)} keyboardType="numeric" required />
                            <Field label="Valor unitário" value={item.valorUnitario} onChangeText={(value) => updateItem(index, 'valorUnitario', value)} keyboardType="numeric" required />
                        </View>
                        <View style={styles.twoColumns}>
                            <Field label="NCM" value={item.ncm} onChangeText={(value) => updateItem(index, 'ncm', value)} keyboardType="numeric" />
                            <Field label="CFOP" value={item.cfop} onChangeText={(value) => updateItem(index, 'cfop', value)} keyboardType="numeric" />
                        </View>
                        <Text style={styles.itemTotal}>
                            Total do item: R$ {(parseNumber(item.quantidade) * parseNumber(item.valorUnitario)).toFixed(2)}
                        </Text>
                    </View>
                ))}
                <Pressable
                    onPress={() => setItems((current) => [...current, { ...emptyItem, codigo: String(current.length + 1) }])}
                    style={styles.secondaryButton}>
                    <Text style={styles.secondaryButtonText}>+ Adicionar produto</Text>
                </Pressable>
                <View style={styles.totalBox}>
                    <Text style={styles.totalLabel}>Total da nota</Text>
                    <Text style={styles.total}>R$ {total.toFixed(2)}</Text>
                </View>
            </Section>

            <Section
                step={5}
                title="Finalização"
                description="Revise as informações antes de transmitir a nota."
                gradient={['#EC4899', '#F43F5E']}>
                <View style={styles.choiceRow}>
                    <View style={styles.switchCopy}>
                        <Text style={styles.label}>Gerar DANFE em PDF</Text>
                        <Text style={styles.switchHint}>O arquivo será gerado junto com a nota.</Text>
                    </View>
                    <Switch
                        value={gerarDanfe}
                        onValueChange={setGerarDanfe}
                        trackColor={{ false: Palette.borderStrong, true: '#F9A8D4' }}
                        thumbColor={gerarDanfe ? Palette.pink : Palette.white}
                        ios_backgroundColor={Palette.borderStrong}
                    />
                </View>
                <Field label="Informações adicionais" value={additionalInfo} onChangeText={setAdditionalInfo} placeholder="Opcional" />
                <AppButton
                    label={loading ? 'Enviando...' : 'Emitir NFe'}
                    onPress={handleEmitir}
                    loading={loading}
                    icon="🚀"
                    gradient={['#4F46E5', '#7C3AED', '#EC4899']}
                />
            </Section>

            {result ? (
                <View style={styles.resultWrap}>
                    <Badge label="Emissão concluída" tone="success" icon="✓" />
                    <ResultPanel title="Resposta da emissão" content={result} icon="🧾" />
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
    presetBox: {
        backgroundColor: Palette.violetSoft,
        borderColor: '#DFD3FF',
        borderRadius: 16,
        borderWidth: 1,
        gap: 10,
        padding: 14,
    },
    presetSelector: {
        backgroundColor: Palette.violetSoft,
        borderColor: '#DFD3FF',
        borderRadius: 16,
        borderWidth: 1,
        gap: 10,
        padding: 14,
    },
    presetCopy: {
        gap: 3,
    },
    presetTitle: {
        color: Palette.violet,
        fontSize: 14,
        fontWeight: '800',
    },
    presetDescription: {
        color: Palette.inkSoft,
        fontSize: 12,
        lineHeight: 17,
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
    managePresetsButton: {
        alignSelf: 'flex-start',
        paddingVertical: 2,
    },
    managePresetsText: {
        color: Palette.indigo,
        fontSize: 12,
        fontWeight: '800',
    },
    clientList: {
        gap: 8,
    },
    clientPicker: {
        flexDirection: 'row',
    },
    clientSearchInput: {
        flex: 1,
        backgroundColor: Palette.surfaceMuted,
        borderColor: Palette.border,
        borderBottomLeftRadius: 14,
        borderTopLeftRadius: 14,
        borderWidth: 1.5,
        color: Palette.ink,
        fontSize: 15,
        paddingHorizontal: 14,
        paddingVertical: 12,
    },
    dropdownButton: {
        alignItems: 'center',
        backgroundColor: Palette.indigoSoft,
        borderColor: Palette.border,
        borderBottomRightRadius: 14,
        borderTopRightRadius: 14,
        borderWidth: 1.5,
        justifyContent: 'center',
        minWidth: 46,
    },
    dropdownIcon: {
        color: Palette.indigo,
        fontSize: 18,
        fontWeight: '800',
    },
    clientOption: {
        backgroundColor: Palette.surface,
        borderColor: Palette.border,
        borderRadius: 14,
        borderWidth: 1.5,
        gap: 3,
        padding: 12,
    },
    clientOptionSelected: {
        backgroundColor: Palette.indigoSoft,
        borderColor: Palette.indigo,
    },
    clientOptionTitle: {
        color: Palette.ink,
        fontSize: 14,
        fontWeight: '800',
    },
    clientOptionText: {
        color: Palette.inkSoft,
        fontSize: 12,
    },
    selectedClientBox: {
        backgroundColor: Palette.emeraldSoft,
        borderColor: '#B7ECD5',
        borderWidth: 1,
        borderRadius: 14,
        paddingHorizontal: 12,
        paddingVertical: 10,
    },
    selectedClientText: {
        color: Palette.green,
        fontSize: 13,
        fontWeight: '700',
    },
    hint: {
        color: Palette.warning,
        fontSize: 13,
    },
    separator: {
        borderTopColor: Palette.border,
        borderTopWidth: 1,
        marginTop: 2,
    },
    subheading: {
        color: Palette.ink,
        fontSize: 14,
        fontWeight: '800',
    },
    itemCard: {
        backgroundColor: Palette.surfaceMuted,
        borderColor: Palette.border,
        borderRadius: 18,
        borderWidth: 1,
        gap: 12,
        padding: 14,
    },
    itemHeader: {
        alignItems: 'center',
        flexDirection: 'row',
        justifyContent: 'space-between',
        gap: 10,
    },
    itemBadge: {
        backgroundColor: Palette.amberSoft,
        borderRadius: 999,
        color: Palette.warning,
        fontSize: 13,
        fontWeight: '800',
        overflow: 'hidden',
        paddingHorizontal: 12,
        paddingVertical: 5,
    },
    removeButton: {
        backgroundColor: Palette.roseSoft,
        borderRadius: 999,
        paddingHorizontal: 11,
        paddingVertical: 6,
    },
    removeText: {
        color: Palette.danger,
        fontSize: 12,
        fontWeight: '800',
    },
    itemTotal: {
        alignSelf: 'flex-start',
        backgroundColor: Palette.amberSoft,
        borderRadius: 999,
        color: Palette.warning,
        fontSize: 13,
        fontWeight: '800',
        overflow: 'hidden',
        paddingHorizontal: 11,
        paddingVertical: 5,
    },
    secondaryButton: {
        alignItems: 'center',
        backgroundColor: Palette.indigoSoft,
        borderColor: Palette.indigo,
        borderRadius: 16,
        borderStyle: 'dashed',
        borderWidth: 1.5,
        padding: 13,
    },
    secondaryButtonText: {
        color: Palette.indigo,
        fontSize: 14,
        fontWeight: '800',
    },
    totalBox: {
        alignItems: 'center',
        backgroundColor: Palette.indigoSoft,
        borderColor: '#D9DCFF',
        borderRadius: 16,
        borderWidth: 1,
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 8,
        justifyContent: 'space-between',
        paddingHorizontal: 16,
        paddingVertical: 14,
    },
    totalLabel: {
        color: Palette.inkSoft,
        fontSize: 14,
        fontWeight: '700',
    },
    total: {
        color: Palette.indigo,
        fontSize: 20,
        fontWeight: '800',
    },
    switchCopy: {
        flex: 1,
        gap: 3,
    },
    switchHint: {
        color: Palette.inkSoft,
        fontSize: 12,
    },
    resultWrap: {
        gap: 10,
    },
});
