import * as DocumentPicker from 'expo-document-picker';
import { Stack } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Badge } from '@/components/ui/badge';
import { ActionPill, AppButton } from '@/components/ui/button';
import { PageHero } from '@/components/ui/page-hero';
import { Screen } from '@/components/ui/screen';
import { Card, SectionHeader } from '@/components/ui/surface';
import { TextField } from '@/components/ui/text-field';
import { Palette } from '@/constants/theme';
import { Alert } from '@/lib/alert';
import { formatCep, formatCnpj, getEmitterCertificate, getMissingFiscalProfileFields, isValidCnpj } from '@/lib/emitter-readiness';
import { createClient, deleteClient, inspectCertificateCnpj, listCertificates, listClients, updateClient, uploadCertificate } from '@/lib/nfe-api';
import type { CertificateInfo, Client, Uf } from '@/types/nfe';

const emptyAddress = { logradouro: '', numero: '', bairro: '', codigoMunicipio: '', nomeMunicipio: '', uf: 'SP' as const, cep: '', codigoPais: '1058', nomePais: 'Brasil' };
const ufOptions: Uf[] = ['AC', 'AL', 'AM', 'AP', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MG', 'MS', 'MT', 'PA', 'PB', 'PE', 'PI', 'PR', 'RJ', 'RN', 'RO', 'RR', 'RS', 'SC', 'SE', 'SP', 'TO'];

function ChoiceField({ label, value, options, onChange }: { label: string; value: string; options: { value: string; label: string }[]; onChange: (value: string) => void }) {
    return (
        <View style={styles.field}>
            <Text style={styles.label}>{label} *</Text>
            <View style={styles.choiceGroup}>
                {options.map((option) => (
                    <Pressable
                        key={option.value}
                        accessibilityRole="button"
                        accessibilityState={{ selected: value === option.value }}
                        onPress={() => onChange(option.value)}
                        style={[styles.choiceButton, value === option.value && styles.choiceButtonSelected]}>
                        <Text style={[styles.choiceText, value === option.value && styles.choiceTextSelected]}>{option.label}</Text>
                    </Pressable>
                ))}
            </View>
        </View>
    );
}

function asText(value: unknown): string {
    return typeof value === 'string' || typeof value === 'number' ? String(value) : '';
}

export default function ClientesScreen() {
    const [clients, setClients] = useState<Client[]>([]);
    const [certificates, setCertificates] = useState<CertificateInfo[]>([]);
    const [legalName, setLegalName] = useState('');
    const [cnpj, setCnpj] = useState('');
    const [selectedFile, setSelectedFile] = useState<DocumentPicker.DocumentPickerAsset | null>(null);
    const [certificatePassword, setCertificatePassword] = useState('');
    const [showCertificatePassword, setShowCertificatePassword] = useState(false);
    const [loading, setLoading] = useState(false);
    const [editingId, setEditingId] = useState<string | null>(null);
    const [editingClient, setEditingClient] = useState<Client | null>(null);
    const [municipalRegistration, setMunicipalRegistration] = useState('');
    const [municipalityCode, setMunicipalityCode] = useState('');
    const [municipalityName, setMunicipalityName] = useState('');
    const [street, setStreet] = useState('');
    const [streetNumber, setStreetNumber] = useState('');
    const [neighborhood, setNeighborhood] = useState('');
    const [stateUf, setStateUf] = useState<Uf>('SP');
    const [zipCode, setZipCode] = useState('');
    const [nfseSerie, setNfseSerie] = useState('');
    const [regimeSimplesNacional, setRegimeSimplesNacional] = useState('');
    const [regimeEspecialTributacao, setRegimeEspecialTributacao] = useState('');
    const [lookingUpCnpj, setLookingUpCnpj] = useState(false);
    const [lookingUpCertificateCnpj, setLookingUpCertificateCnpj] = useState(false);
    const [wizardStep, setWizardStep] = useState(1);

    const loadClients = async () => {
        try {
            const [clientResponse, certificateResponse] = await Promise.all([listClients(), listCertificates()]);
            setClients(clientResponse.data);
            setCertificates(certificateResponse.data);
        } catch (error) {
            Alert.alert('Erro', error instanceof Error ? error.message : 'Não foi possível carregar os emitentes.');
        }
    };

    useEffect(() => {
        void loadClients();
    }, []);

    const handleCreate = async () => {
        const normalizedCnpj = cnpj.replace(/\D/g, '');
        if (!legalName.trim() || !normalizedCnpj) {
            Alert.alert('Dados obrigatórios', 'Informe a razão social e o CNPJ do emitente.');
            return;
        }
        if (!isValidCnpj(normalizedCnpj)) {
            Alert.alert('CNPJ inválido', 'Informe um CNPJ válido com 14 dígitos.');
            return;
        }
        if (!/^\d{7}$/.test(municipalityCode.replace(/\D/g, ''))) {
            Alert.alert('Código de município inválido', 'Informe o código IBGE do município com 7 dígitos.');
            return;
        }
        if (!street.trim() || !streetNumber.trim() || !neighborhood.trim() || !municipalityName.trim() || zipCode.replace(/\D/g, '').length !== 8) {
            Alert.alert('Endereço incompleto', 'Informe logradouro, número, bairro, município e CEP válido.');
            return;
        }
        const missingFiscalFields = [
            !municipalRegistration.trim() && 'inscrição municipal',
            !nfseSerie.trim() && 'série da DPS',
            !regimeSimplesNacional.trim() && 'regime do Simples Nacional',
            !regimeEspecialTributacao.trim() && 'regime especial de tributação',
        ].filter((field): field is string => Boolean(field));
        if (missingFiscalFields.length) {
            Alert.alert('Perfil fiscal incompleto', `Preencha: ${missingFiscalFields.join(', ')}.`);
            return;
        }
        if (!/^\d{1,5}$/.test(nfseSerie.trim())) {
            Alert.alert('Série inválida', 'Informe a série da DPS com até 5 dígitos.');
            return;
        }
        if (!['1', '2', '3'].includes(regimeSimplesNacional.trim())) {
            Alert.alert('Regime inválido', 'O regime do Simples Nacional deve ser 1, 2 ou 3.');
            return;
        }
        if (!['0', '1', '2', '3', '4', '5', '6', '9'].includes(regimeEspecialTributacao.trim())) {
            Alert.alert('Regime inválido', 'Informe um código de regime especial válido: 0 a 6 ou 9.');
            return;
        }
        if (!editingId && wizardStep === 1) {
            setWizardStep(2);
            return;
        }
        if (!editingId && (!selectedFile || !certificatePassword)) {
            Alert.alert('Certificado obrigatório', 'Selecione o certificado A1 e informe a senha para concluir o cadastro.');
            return;
        }
        setLoading(true);
        try {
            const clientData = {
                legalName: legalName.trim(),
                tradeName: editingClient?.tradeName ?? null,
                cnpj: normalizedCnpj,
                stateRegistration: editingClient?.stateRegistration ?? null,
                municipalRegistration: municipalRegistration.trim() || null,
                taxRegime: editingClient?.taxRegime ?? null,
                nfseSerie: nfseSerie.trim() || null,
                regimeSimplesNacional: regimeSimplesNacional.trim() || null,
                regimeEspecialTributacao: regimeEspecialTributacao.trim() || null,
                address: {
                    ...(editingClient?.address ?? emptyAddress),
                    logradouro: street.trim(),
                    numero: streetNumber.trim(),
                    bairro: neighborhood.trim(),
                    codigoMunicipio: municipalityCode.replace(/\D/g, ''),
                    nomeMunicipio: municipalityName.trim(),
                    uf: stateUf,
                    cep: zipCode.replace(/\D/g, ''),
                },
            };
            if (editingId) {
                await updateClient(editingId, clientData);
                if (selectedFile) {
                    if (!certificatePassword) throw new Error('Informe a senha do certificado A1.');
                    const fileResponse = await fetch(selectedFile.uri);
                    if (!fileResponse.ok) throw new Error('Não foi possível ler o arquivo do certificado.');
                    await uploadCertificate(await fileResponse.blob(), selectedFile.name, certificatePassword, editingId);
                }
                setEditingId(null);
                setEditingClient(null);
                setSelectedFile(null);
                setCertificatePassword('');
                setMunicipalRegistration('');
                setMunicipalityCode('');
                setMunicipalityName('');
                setStreet('');
                setStreetNumber('');
                setNeighborhood('');
                setStateUf('SP');
                setZipCode('');
                setNfseSerie('');
                setRegimeSimplesNacional('');
                setRegimeEspecialTributacao('');
                setWizardStep(1);
                await loadClients();
                Alert.alert('Emitente atualizado', selectedFile ? 'O perfil fiscal e o certificado foram atualizados.' : 'Os dados fiscais foram atualizados.');
            } else {
                const clientResponse = await createClient(clientData);
                try {
                    const fileResponse = await fetch(selectedFile!.uri);
                    if (!fileResponse.ok) throw new Error('Não foi possível ler o arquivo do certificado.');
                    await uploadCertificate(
                        await fileResponse.blob(),
                        selectedFile!.name,
                        certificatePassword,
                        clientResponse.data.id,
                    );
                } catch (uploadError) {
                    try {
                        await deleteClient(clientResponse.data.id);
                    } catch (cleanupError) {
                        const uploadMessage = uploadError instanceof Error ? uploadError.message : 'Não foi possível enviar o certificado.';
                        const cleanupMessage = cleanupError instanceof Error ? cleanupError.message : 'falha desconhecida';
                        throw new Error(`${uploadMessage} O emitente foi criado, mas não foi possível removê-lo automaticamente (${cleanupMessage}).`);
                    }
                    throw uploadError;
                }
                setLegalName('');
                setCnpj('');
                setSelectedFile(null);
                setCertificatePassword('');
                setShowCertificatePassword(false);
                setMunicipalRegistration('');
                setMunicipalityCode('');
                setMunicipalityName('');
                setStreet('');
                setStreetNumber('');
                setNeighborhood('');
                setStateUf('SP');
                setZipCode('');
                setNfseSerie('');
                setRegimeSimplesNacional('');
                setRegimeEspecialTributacao('');
                setEditingClient(null);
                setWizardStep(1);
                await loadClients();
                Alert.alert('Emitente configurado', 'Os dados fiscais e o certificado A1 foram cadastrados.');
            }
        } catch (error) {
            Alert.alert(
                'Configuração incompleta',
                error instanceof Error ? error.message : 'Não foi possível concluir o cadastro do emitente.',
            );
        } finally {
            setLoading(false);
        }
    };

    const handleEditClient = (client: Client) => {
        setEditingId(client.id);
        setEditingClient(client);
        setWizardStep(1);
        setSelectedFile(null);
        setCertificatePassword('');
        setLegalName(client.legalName);
        setCnpj(formatCnpj(client.cnpj));
        setMunicipalRegistration(client.municipalRegistration ?? '');
        setMunicipalityCode(client.address?.codigoMunicipio ?? '');
        setMunicipalityName(client.address?.nomeMunicipio ?? '');
        setStreet(client.address?.logradouro ?? '');
        setStreetNumber(client.address?.numero ?? '');
        setNeighborhood(client.address?.bairro ?? '');
        setStateUf(client.address?.uf ?? 'SP');
        setZipCode(formatCep(client.address?.cep ?? ''));
        setNfseSerie(client.nfseSerie ?? '');
        setRegimeSimplesNacional(client.regimeSimplesNacional ?? '');
        setRegimeEspecialTributacao(client.regimeEspecialTributacao ?? '');
    };

    const handlePickCertificate = async () => {
        const result = await DocumentPicker.getDocumentAsync({
            type: ['application/x-pkcs12', 'application/octet-stream'],
            copyToCacheDirectory: true,
            multiple: false,
        });
        if (!result.canceled && result.assets[0]) {
            setSelectedFile(result.assets[0]);
            setCertificatePassword('');
        }
    };

    const handleLookupCnpj = async (value = cnpj): Promise<boolean> => {
        const normalizedCnpj = value.replace(/\D/g, '');
        if (!normalizedCnpj) return false;
        if (!isValidCnpj(normalizedCnpj)) {
            Alert.alert('CNPJ inválido', 'Informe um CNPJ válido para consultar os dados da empresa.');
            return false;
        }
        setLookingUpCnpj(true);
        try {
            const response = await fetch(`https://brasilapi.com.br/api/cnpj/v1/${normalizedCnpj}`);
            if (!response.ok) throw new Error('A consulta do CNPJ não retornou dados. Confira o número e tente novamente.');
            const data: unknown = await response.json();
            if (!data || typeof data !== 'object') throw new Error('A consulta do CNPJ retornou dados inválidos.');
            const record = data as Record<string, unknown>;
            if (typeof record.razao_social === 'string') setLegalName(record.razao_social);
            setMunicipalityCode(asText(record.codigo_municipio_ibge));
            setMunicipalityName(asText(record.municipio));
            setStreet(asText(record.logradouro));
            setStreetNumber(asText(record.numero));
            setNeighborhood(asText(record.bairro));
            setZipCode(formatCep(asText(record.cep)));
            if (typeof record.uf === 'string' && ufOptions.includes(record.uf as Uf)) setStateUf(record.uf as Uf);
            return true;
        } catch (error) {
            Alert.alert('Consulta de CNPJ', error instanceof Error ? error.message : 'Não foi possível consultar os dados do CNPJ.');
            return false;
        } finally {
            setLookingUpCnpj(false);
        }
    };

    const handleLookupCompanyFromCertificate = async () => {
        if (!selectedFile || !certificatePassword) {
            Alert.alert('Certificado obrigatório', 'Selecione o arquivo PFX e informe a senha para buscar a empresa.');
            return;
        }
        setLookingUpCertificateCnpj(true);
        try {
            const fileResponse = await fetch(selectedFile.uri);
            if (!fileResponse.ok) throw new Error('Não foi possível ler o arquivo do certificado.');
            const response = await inspectCertificateCnpj(
                await fileResponse.blob(),
                selectedFile.name,
                certificatePassword,
            );
            const extractedCnpj = response.data.cnpj;
            if (!isValidCnpj(extractedCnpj)) {
                throw new Error('O certificado não contém um CNPJ válido para consulta.');
            }
            setCnpj(formatCnpj(extractedCnpj));
            if (await handleLookupCnpj(extractedCnpj)) setWizardStep(1);
        } catch (error) {
            Alert.alert(
                'Consulta pelo certificado',
                error instanceof Error ? error.message : 'Não foi possível consultar os dados usando o certificado.',
            );
        } finally {
            setLookingUpCertificateCnpj(false);
        }
    };

    const handleDelete = (client: Client) => {
        Alert.alert('Excluir emitente', `Excluir ${client.legalName}?`, [
            { text: 'Cancelar', style: 'cancel' },
            {
                text: 'Excluir',
                style: 'destructive',
                onPress: async () => {
                    try {
                        await deleteClient(client.id);
                        await loadClients();
                    } catch (error) {
                        Alert.alert('Erro', error instanceof Error ? error.message : 'Não foi possível excluir o emitente.');
                    }
                },
            },
        ]);
    };

    return (
        <Screen>
            <Stack.Screen options={{ title: 'Emitentes' }} />

            <PageHero
                eyebrow="Emitentes"
                title="Emitentes"
                subtitle="Cadastre a empresa, complete o perfil fiscal e gerencie seu certificado A1."
                icon="🏢"
                colors={['#059669', '#10B981', '#0EA5E9']}
            />

            <Card>
                <SectionHeader
                    icon="➕"
                    title={editingId ? 'Editar emitente' : wizardStep === 1 ? 'Etapa 1/2 · Dados da empresa' : 'Etapa 2/2 · Certificado A1'}
                    subtitle={editingId ? 'Atualize os dados da empresa e, se necessário, substitua o certificado.' : wizardStep === 1 ? 'Informe os dados da empresa e o perfil fiscal obrigatório para emissão.' : 'Selecione o arquivo A1 e informe sua senha para finalizar.'}
                    color={Palette.emerald}
                    softColor={Palette.emeraldSoft}
                />
                {(editingId || wizardStep === 1) ? <>
                <TextField
                    label="Razão social"
                    required
                    value={legalName}
                    onChangeText={setLegalName}
                    placeholder="Nome empresarial"
                    editable={!editingId}
                />
                <TextField
                    label="CNPJ"
                    required
                    value={cnpj}
                    onChangeText={(value) => setCnpj(formatCnpj(value))}
                    placeholder="00.000.000/0000-00"
                    keyboardType="numeric"
                    editable={!editingId}
                />
                {!editingId ? (
                    <AppButton
                        label={lookingUpCnpj ? 'Consultando CNPJ...' : 'Preencher dados pela BrasilAPI'}
                        variant="outline"
                        onPress={() => void handleLookupCnpj()}
                        loading={lookingUpCnpj}
                        icon="🔎"
                    />
                ) : null}
                {!editingId ? (
                    <AppButton
                        label="Começar pelo certificado A1"
                        variant="outline"
                        onPress={() => setWizardStep(2)}
                        icon="📎"
                    />
                ) : null}
                <View style={styles.row}>
                    <TextField
                        label="Logradouro"
                        required
                        value={street}
                        onChangeText={setStreet}
                        placeholder="Rua ou avenida"
                    />
                    <TextField
                        label="Número"
                        required
                        value={streetNumber}
                        onChangeText={setStreetNumber}
                        placeholder="Número"
                    />
                </View>
                <View style={styles.row}>
                    <TextField
                        label="Bairro"
                        required
                        value={neighborhood}
                        onChangeText={setNeighborhood}
                        placeholder="Bairro"
                    />
                    <TextField
                        label="Município"
                        required
                        value={municipalityName}
                        onChangeText={setMunicipalityName}
                        placeholder="Cidade"
                    />
                </View>
                <View style={styles.row}>
                    <TextField
                        label="CEP"
                        required
                        value={zipCode}
                        onChangeText={(value) => setZipCode(formatCep(value))}
                        placeholder="00000-000"
                        keyboardType="numeric"
                    />
                    <TextField
                        label="Código IBGE do município"
                        required
                        value={municipalityCode}
                        onChangeText={(value) => setMunicipalityCode(value.replace(/\D/g, '').slice(0, 7))}
                        placeholder="7 dígitos"
                        keyboardType="numeric"
                    />
                </View>
                <ChoiceField
                    label="UF"
                    value={stateUf}
                    options={ufOptions.map((uf) => ({ value: uf, label: uf }))}
                    onChange={(value) => setStateUf(value as Uf)}
                />
                <TextField
                    label="Inscrição municipal"
                    required
                    value={municipalRegistration}
                    onChangeText={setMunicipalRegistration}
                    placeholder="Inscrição do prestador no município"
                />
                <View style={styles.row}>
                    <TextField
                        label="Série da DPS"
                        required
                        value={nfseSerie}
                        onChangeText={setNfseSerie}
                        placeholder="Ex.: 1"
                        keyboardType="numeric"
                    />
                    <ChoiceField
                        label="Regime Simples Nacional"
                        value={regimeSimplesNacional}
                        options={[
                            { value: '1', label: 'Não optante' },
                            { value: '2', label: 'MEI' },
                            { value: '3', label: 'Optante' },
                        ]}
                        onChange={setRegimeSimplesNacional}
                    />
                </View>
                <ChoiceField
                    label="Regime especial de tributação"
                    value={regimeEspecialTributacao}
                    options={['0', '1', '2', '3', '4', '5', '6', '9'].map((code) => ({ value: code, label: code }))}
                    onChange={setRegimeEspecialTributacao}
                />
                </> : null}
                {(editingId || wizardStep === 2) ? <>
                <>
                <View style={styles.field}>
                    <Text style={styles.label}>Certificado digital A1 {!editingId ? ' (obrigatório)' : ' (opcional para substituição)'}</Text>
                    <Pressable
                        onPress={() => void handlePickCertificate()}
                        style={({ pressed }) => [
                            styles.filePicker,
                            !!selectedFile && styles.filePickerSelected,
                            pressed && styles.pressed,
                        ]}>
                        <Text style={styles.filePickerIcon}>📎</Text>
                        <View style={styles.filePickerCopy}>
                            <Text style={styles.filePickerLabel}>
                                {selectedFile ? 'Arquivo selecionado' : 'Selecionar certificado A1'}
                            </Text>
                            <Text style={styles.filePickerValue} numberOfLines={1}>
                                {selectedFile ? selectedFile.name : '.pfx ou .p12'}
                            </Text>
                        </View>
                    </Pressable>
                </View>
                <TextField
                    label="Senha do certificado"
                    required={!editingId || !!selectedFile}
                    value={certificatePassword}
                    onChangeText={setCertificatePassword}
                    placeholder="Digite a senha do arquivo"
                    secureTextEntry={!showCertificatePassword}
                />
                <Pressable
                    accessibilityRole="button"
                    onPress={() => setShowCertificatePassword((visible) => !visible)}
                    style={styles.passwordToggle}>
                    <Text style={styles.passwordToggleText}>{showCertificatePassword ? 'Ocultar senha' : 'Mostrar senha'}</Text>
                </Pressable>
                {!editingId ? (
                    <AppButton
                        label={lookingUpCertificateCnpj ? 'Lendo certificado e consultando...' : 'Buscar empresa pelo certificado'}
                        variant="outline"
                        onPress={() => void handleLookupCompanyFromCertificate()}
                        loading={lookingUpCertificateCnpj}
                        disabled={!selectedFile || !certificatePassword}
                        icon="🔎"
                    />
                ) : null}
                {!editingId ? (
                    <Text style={styles.certificateLookupHint}>
                        O certificado é usado apenas para extrair o CNPJ; ele não será salvo nesta consulta.
                    </Text>
                ) : null}
                </>
                </> : null}
                {!editingId && wizardStep === 1 ? (
                    <AppButton
                        label="Continuar para certificado"
                        onPress={() => void handleCreate()}
                        icon="→"
                        gradient={['#059669', '#10B981', '#0EA5E9']}
                    />
                ) : (
                <AppButton
                    label={loading ? 'Salvando...' : editingId ? 'Salvar emitente' : 'Cadastrar emitente'}
                    onPress={() => void handleCreate()}
                    loading={loading}
                    icon={editingId ? '💾' : '🏢'}
                    gradient={['#059669', '#10B981', '#0EA5E9']}
                />
                )}
                {!editingId && wizardStep === 2 ? (
                    <AppButton
                        label="Voltar aos dados do emitente"
                        variant="outline"
                        onPress={() => setWizardStep(1)}
                    />
                ) : null}
                {editingId && (
                    <AppButton
                        label="Cancelar edição"
                        variant="outline"
                        onPress={() => {
                            setEditingId(null);
                            setEditingClient(null);
                            setSelectedFile(null);
                            setCertificatePassword('');
                            setShowCertificatePassword(false);
                            setLegalName('');
                            setCnpj('');
                            setMunicipalRegistration('');
                            setMunicipalityCode('');
                            setMunicipalityName('');
                            setStreet('');
                            setStreetNumber('');
                            setNeighborhood('');
                            setStateUf('SP');
                            setZipCode('');
                            setNfseSerie('');
                            setRegimeSimplesNacional('');
                            setRegimeEspecialTributacao('');
                        }}
                    />
                )}
            </Card>

            <Card>
                <SectionHeader
                    icon="📋"
                    title="Emitentes cadastrados"
                    subtitle={clients.length ? `${clients.length} ${clients.length === 1 ? 'emitente cadastrado' : 'emitentes cadastrados'}` : 'Nenhum emitente cadastrado ainda.'}
                    color={Palette.sky}
                    softColor={Palette.skySoft}
                    action={<Badge label={String(clients.length)} tone="info" />}
                />

                {clients.length > 0 ? (
                    <View style={styles.list}>
                        {clients.map((client) => (
                            <View key={client.id} style={styles.card}>
                                <View style={styles.cardInfo}>
                                    <View style={styles.cardTitleRow}>
                                        <View style={styles.clientIconTile}>
                                            <Text style={styles.clientIcon}>🏢</Text>
                                        </View>
                                        <View style={styles.cardTextWrap}>
                                            <Text style={styles.cardTitle}>{client.legalName}</Text>
                                            <Text style={styles.cardText}>CNPJ: {client.cnpj}</Text>
                                        </View>
                                    </View>
                                    {(() => {
                                        const missingFields = getMissingFiscalProfileFields(client);
                                        const certificate = getEmitterCertificate(client, certificates);
                                        const certificateActive = certificate?.status === 'active' && new Date(certificate.expiresAt) > new Date();
                                        return (
                                            <>
                                                <View style={styles.badgeRow}>
                                                    <Badge
                                                        label={missingFields.length ? 'Perfil fiscal incompleto' : 'Perfil fiscal completo'}
                                                        tone={missingFields.length ? 'warning' : 'success'}
                                                    />
                                                    <Badge
                                                        label={certificateActive ? 'Certificado ativo' : certificate ? 'Certificado vencido/inativo' : 'Certificado ausente'}
                                                        tone={certificateActive ? 'success' : 'warning'}
                                                    />
                                                </View>
                                                {certificate ? (
                                                    <View style={styles.certificateDetails}>
                                                        <Text style={styles.cardText}>{certificate.subject ?? 'Titular não identificado'}</Text>
                                                        <Text style={styles.cardText}>
                                                            {certificate.cnpj ? `CNPJ ${certificate.cnpj} · ` : 'CNPJ não identificado · '}
                                                            Validade até {new Date(certificate.expiresAt).toLocaleDateString('pt-BR')}
                                                        </Text>
                                                    </View>
                                                ) : null}
                                            </>
                                        );
                                    })()}
                                </View>
                                <ActionPill
                                    label="Editar dados"
                                    icon="🧾"
                                    color={Palette.indigo}
                                    softColor={Palette.indigoSoft}
                                    onPress={() => handleEditClient(client)}
                                />
                                <ActionPill
                                    label={getEmitterCertificate(client, certificates) ? 'Substituir certificado' : 'Enviar certificado'}
                                    icon="🔐"
                                    color={Palette.amber}
                                    softColor={Palette.amberSoft}
                                    onPress={() => handleEditClient(client)}
                                />
                                <ActionPill
                                    label="Excluir"
                                    icon="🗑️"
                                    color={Palette.danger}
                                    softColor={Palette.roseSoft}
                                    onPress={() => handleDelete(client)}
                                />
                            </View>
                        ))}
                    </View>
                ) : (
                    <View style={styles.emptyState}>
                        <Text style={styles.emptyIcon}>📭</Text>
                        <Text style={styles.emptyTitle}>Sua lista está vazia</Text>
                        <Text style={styles.emptyText}>
                            Cadastre o primeiro emitente acima para começar a emitir notas.
                        </Text>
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
    field: {
        flex: 1,
        gap: 6,
    },
    row: {
        flexDirection: 'row',
        gap: 12,
    },
    label: {
        color: Palette.ink,
        fontSize: 13,
        fontWeight: '700',
    },
    choiceGroup: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 7,
    },
    choiceButton: {
        backgroundColor: Palette.surfaceMuted,
        borderColor: Palette.borderStrong,
        borderRadius: 12,
        borderWidth: 1.5,
        paddingHorizontal: 10,
        paddingVertical: 8,
    },
    choiceButtonSelected: {
        backgroundColor: Palette.emerald,
        borderColor: Palette.emerald,
    },
    choiceText: {
        color: Palette.inkSoft,
        fontSize: 12,
        fontWeight: '700',
    },
    choiceTextSelected: {
        color: Palette.white,
        fontWeight: '800',
    },
    filePicker: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        backgroundColor: Palette.surfaceMuted,
        borderColor: Palette.borderStrong,
        borderWidth: 1.5,
        borderStyle: 'dashed',
        borderRadius: 14,
        paddingHorizontal: 14,
        paddingVertical: 12,
    },
    filePickerSelected: {
        backgroundColor: Palette.emeraldSoft,
        borderColor: Palette.emerald,
        borderStyle: 'solid',
    },
    filePickerIcon: {
        fontSize: 20,
    },
    filePickerCopy: {
        flex: 1,
        gap: 2,
    },
    filePickerLabel: {
        color: Palette.ink,
        fontSize: 13,
        fontWeight: '800',
    },
    filePickerValue: {
        color: Palette.inkSoft,
        fontSize: 12,
    },
    list: {
        gap: 12,
    },
    card: {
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
    cardInfo: {
        flex: 1,
        minWidth: 190,
        gap: 10,
    },
    badgeRow: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 6,
    },
    certificateDetails: {
        gap: 3,
        paddingLeft: 2,
    },
    passwordToggle: {
        alignSelf: 'flex-start',
        paddingVertical: 4,
    },
    passwordToggleText: {
        color: Palette.indigo,
        fontSize: 12,
        fontWeight: '700',
    },
    certificateLookupHint: {
        color: Palette.inkSoft,
        fontSize: 12,
        lineHeight: 17,
    },
    cardTitleRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
    },
    clientIconTile: {
        width: 40,
        height: 40,
        borderRadius: 13,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: Palette.emeraldSoft,
    },
    clientIcon: {
        fontSize: 19,
        lineHeight: 25,
    },
    cardTextWrap: {
        flex: 1,
        gap: 2,
    },
    cardTitle: {
        color: Palette.ink,
        fontSize: 15,
        fontWeight: '800',
    },
    cardText: {
        color: Palette.inkSoft,
        fontSize: 12,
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
    emptyText: {
        color: Palette.inkSoft,
        fontSize: 13,
        lineHeight: 18,
        textAlign: 'center',
    },
});
