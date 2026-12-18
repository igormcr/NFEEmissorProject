import * as DocumentPicker from 'expo-document-picker';
import { LinearGradient } from 'expo-linear-gradient';
import { Stack } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import { Badge } from '@/components/ui/badge';
import { ActionPill, AppButton } from '@/components/ui/button';
import { PageHero } from '@/components/ui/page-hero';
import { Screen } from '@/components/ui/screen';
import { Card, SectionHeader } from '@/components/ui/surface';
import { TextField } from '@/components/ui/text-field';
import { Palette } from '@/constants/theme';
import { localCertificates, getLocalCertificateBlob } from '@/lib/certificate-catalog';
import { clearCertificateInfo, loadCertificateInfo, saveCertificateInfo } from '@/lib/certificate-storage';
import { associateCertificateClient, createClient, listClients, uploadCertificate } from '@/lib/nfe-api';
import { CertificateInfo, Client } from '@/types/nfe';

export default function CertificadoScreen() {
    const [certificates, setCertificates] = useState<CertificateInfo[]>([]);
    const [selectedFile, setSelectedFile] = useState<DocumentPicker.DocumentPickerAsset | null>(null);
    const [selectedFilePassword, setSelectedFilePassword] = useState('');
    const [passwords, setPasswords] = useState<Record<string, string>>({});
    const [editingId, setEditingId] = useState<string | null>(null);
    const [loadingId, setLoadingId] = useState<string | null>(null);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);
    const [clients, setClients] = useState<Client[]>([]);
    const [selectedClientId, setSelectedClientId] = useState<string | null>(null);
    const [certificateClientSelections, setCertificateClientSelections] = useState<Record<string, string>>({});
    const [associatingId, setAssociatingId] = useState<string | null>(null);
    const [showClientForm, setShowClientForm] = useState(false);
    const [clientName, setClientName] = useState('');
    const [clientCnpj, setClientCnpj] = useState('');
    const [creatingClient, setCreatingClient] = useState(false);

    useEffect(() => {
        loadCertificateInfo().then(setCertificates);
        listClients().then((response) => {
            setClients(response.data);
            setSelectedClientId(response.data[0]?.id ?? null);
        }).catch((error) => setErrorMessage(error instanceof Error ? error.message : 'Não foi possível carregar os clientes.'));
    }, []);

    const saveCertificates = async (nextCertificates: CertificateInfo[]) => {
        setCertificates(nextCertificates);
        await saveCertificateInfo(nextCertificates);
    };

    const handleCreateClient = async () => {
        const legalName = clientName.trim();
        const cnpj = clientCnpj.replace(/\D/g, '');

        if (!legalName || !cnpj) {
            setErrorMessage('Informe a razão social e o CNPJ do cliente.');
            return;
        }

        if (cnpj.length !== 14) {
            setErrorMessage('O CNPJ deve conter 14 dígitos.');
            return;
        }

        setCreatingClient(true);
        setErrorMessage(null);
        try {
            const response = await createClient({
                legalName,
                tradeName: null,
                cnpj,
                stateRegistration: null,
                municipalRegistration: null,
                taxRegime: null,
                address: {
                    logradouro: '',
                    numero: '',
                    bairro: '',
                    codigoMunicipio: '',
                    nomeMunicipio: '',
                    uf: 'SP',
                    cep: '',
                    codigoPais: '1058',
                    nomePais: 'Brasil',
                },
            });
            setClients((current) => [...current, response.data]);
            setSelectedClientId(response.data.id);
            setClientName('');
            setClientCnpj('');
            setShowClientForm(false);
            Alert.alert('Cliente cadastrado', 'Agora selecione o certificado desse cliente.');
        } catch (error) {
            const message = error instanceof Error ? error.message : 'Não foi possível cadastrar o cliente.';
            setErrorMessage(message);
            Alert.alert('Falha ao cadastrar cliente', message);
        } finally {
            setCreatingClient(false);
        }
    };

    const handleAssociateClient = async (certificate: CertificateInfo) => {
        const clientId = certificateClientSelections[certificate.id];
        if (!clientId) {
            setErrorMessage('Selecione um cliente para este certificado.');
            return;
        }
        setAssociatingId(certificate.id);
        setErrorMessage(null);
        try {
            const response = await associateCertificateClient(certificate.id, clientId);
            const updated = response.data as CertificateInfo;
            await saveCertificates(certificates.map((item) => item.id === updated.id ? { ...item, ...updated } : item));
            Alert.alert('Sucesso', 'Cliente associado ao certificado.');
        } catch (error) {
            const message = error instanceof Error ? error.message : 'Não foi possível associar o cliente.';
            setErrorMessage(message);
            Alert.alert('Falha ao associar cliente', message);
        } finally {
            setAssociatingId(null);
        }
    };

    const renderClientSelector = (certificate: CertificateInfo) => {
        const selected = certificateClientSelections[certificate.id] ?? certificate.clientId;
        return (
            <View style={styles.associationBox}>
                <Text style={styles.associationLabel}>Cliente deste certificado</Text>
                <View style={styles.clientList}>
                    {clients.map((client) => {
                        const isSelected = client.id === selected;
                        return (
                            <Pressable
                                key={client.id}
                                onPress={() => setCertificateClientSelections((current) => ({ ...current, [certificate.id]: client.id }))}
                                style={[styles.clientOption, isSelected && styles.clientOptionSelected]}>
                                <View style={[styles.radio, isSelected && styles.radioSelected]}>
                                    {isSelected && <View style={styles.radioDot} />}
                                </View>
                                <Text style={[styles.clientOptionText, isSelected && styles.clientOptionTextSelected]}>
                                    {client.legalName} - {client.cnpj}
                                </Text>
                            </Pressable>
                        );
                    })}
                </View>
                <AppButton
                    label={associatingId === certificate.id ? 'Associando...' : 'Associar cliente'}
                    onPress={() => void handleAssociateClient(certificate)}
                    loading={associatingId === certificate.id}
                    icon="🔗"
                    gradient={['#F59E0B', '#F97316', '#F43F5E']}
                />
            </View>
        );
    };

    const saveFile = async (blob: Blob, fileName: string, password: string, id: string, localFileName?: string) => {
        setErrorMessage(null);
        if (!password) {
            setErrorMessage(`Informe a senha de ${fileName}.`);
            return;
        }

        setLoadingId(id);
        try {
            if (!selectedClientId) {
                throw new Error('Cadastre e selecione um cliente antes de salvar o certificado.');
            }
            const result = await uploadCertificate(blob, fileName, password, selectedClientId);
            const info = { ...(result.data as CertificateInfo), localFileName };
            const withoutPrevious = certificates.filter((certificate) => certificate.id !== info.id);
            await saveCertificates([...withoutPrevious, info]);
            setPasswords((current) => ({ ...current, [id]: '' }));
            setEditingId(null);
            Alert.alert('Sucesso', `${fileName} foi salvo com segurança.`);
        } catch (error) {
            const message = error instanceof Error ? error.message : 'Não foi possível salvar o certificado.';
            setErrorMessage(message);
            Alert.alert('Falha ao salvar certificado', message);
            console.error('Certificate upload failed', error);
        } finally {
            setLoadingId(null);
        }
    };

    const handleSaveLocal = async (localCertificate: (typeof localCertificates)[number]) => {
        try {
            const password = passwords[localCertificate.name] ?? '';
            const blob = await getLocalCertificateBlob(localCertificate.asset);
            await saveFile(blob, localCertificate.name, password, localCertificate.name, localCertificate.name);
        } catch (error) {
            const message = error instanceof Error ? error.message : 'Não foi possível ler o certificado local.';
            setErrorMessage(message);
            console.error('Local certificate read failed', error);
        }
    };

    const handleSaveSelectedFile = async () => {
        if (!selectedFile) {
            setErrorMessage('Selecione um certificado A1 (.pfx ou .p12).');
            return;
        }
        const response = await fetch(selectedFile.uri);
        if (!response.ok) {
            setErrorMessage('Não foi possível ler o arquivo selecionado.');
            return;
        }
        await saveFile(await response.blob(), selectedFile.name, selectedFilePassword, selectedFile.name);
    };

    const handlePickFile = async () => {
        const result = await DocumentPicker.getDocumentAsync({
            type: ['application/x-pkcs12', 'application/octet-stream'],
            copyToCacheDirectory: true,
            multiple: false,
        });
        if (!result.canceled && result.assets[0]) {
            setSelectedFile(result.assets[0]);
            setSelectedFilePassword('');
        }
    };

    const handleClear = async () => {
        await clearCertificateInfo();
        setCertificates([]);
        setPasswords({});
        setErrorMessage(null);
        Alert.alert('Limpo', 'Todos os certificados configurados foram removidos.');
    };

    return (
        <Screen>
            <Stack.Screen options={{ title: 'Certificados' }} />

            <PageHero
                eyebrow="Segurança"
                title="Certificados"
                subtitle="Selecione um certificado da pasta local, informe a senha e salve individualmente."
                icon="🔐"
                colors={['#F59E0B', '#F97316', '#F43F5E']}
            />

            <Card>
                <SectionHeader
                    icon="🏢"
                    title="Cliente do certificado"
                    subtitle="Cadastre ou selecione o cliente que usará o certificado."
                    color={Palette.orange}
                    softColor={Palette.orangeSoft}
                    action={
                        <ActionPill
                            label={showClientForm ? 'Fechar' : '+ Cadastrar'}
                            color={Palette.orange}
                            softColor={Palette.orangeSoft}
                            onPress={() => setShowClientForm((current) => !current)}
                        />
                    }
                />

                {showClientForm && (
                    <View style={styles.clientForm}>
                        <TextField
                            label="Razão social"
                            value={clientName}
                            onChangeText={setClientName}
                            placeholder="Nome empresarial"
                        />
                        <TextField
                            label="CNPJ"
                            value={clientCnpj}
                            onChangeText={setClientCnpj}
                            placeholder="Somente números"
                            keyboardType="numeric"
                        />
                        <AppButton
                            label={creatingClient ? 'Cadastrando...' : 'Cadastrar e selecionar cliente'}
                            onPress={() => void handleCreateClient()}
                            loading={creatingClient}
                            icon="✨"
                            gradient={['#F59E0B', '#F97316', '#F43F5E']}
                        />
                    </View>
                )}

                <View style={styles.clientList}>
                    {clients.map((client) => {
                        const isSelected = client.id === selectedClientId;
                        return (
                            <Pressable
                                key={client.id}
                                onPress={() => setSelectedClientId(client.id)}
                                style={[styles.clientOption, isSelected && styles.clientOptionSelected]}>
                                <View style={[styles.radio, isSelected && styles.radioSelected]}>
                                    {isSelected && <View style={styles.radioDot} />}
                                </View>
                                <Text style={[styles.clientOptionText, isSelected && styles.clientOptionTextSelected]}>
                                    {client.legalName} - {client.cnpj}
                                </Text>
                            </Pressable>
                        );
                    })}
                    {!clients.length && (
                        <View style={styles.emptyInline}>
                            <Text style={styles.emptyInlineText}>
                                📭 Nenhum cliente cadastrado. Cadastre um cliente para associar o certificado.
                            </Text>
                        </View>
                    )}
                </View>
            </Card>

            <Card>
                <SectionHeader
                    icon="📎"
                    title="Outro certificado A1"
                    subtitle="Envie um arquivo .PFX ou .P12 do seu computador."
                    color={Palette.rose}
                    softColor={Palette.roseSoft}
                />
                <Pressable
                    onPress={handlePickFile}
                    style={({ pressed }) => [
                        styles.filePicker,
                        !!selectedFile && styles.filePickerSelected,
                        pressed && styles.pressed,
                    ]}>
                    <Text style={styles.filePickerIcon}>📄</Text>
                    <View style={styles.filePickerCopy}>
                        <Text style={styles.filePickerLabel}>
                            {selectedFile ? 'Arquivo selecionado' : 'Selecionar certificado'}
                        </Text>
                        <Text style={styles.filePickerValue} numberOfLines={1}>
                            {selectedFile ? selectedFile.name : '.PFX ou .P12'}
                        </Text>
                    </View>
                </Pressable>

                {selectedFile && (
                    <>
                        <TextField
                            label="Senha do certificado"
                            value={selectedFilePassword}
                            onChangeText={setSelectedFilePassword}
                            placeholder="Digite a senha do arquivo"
                            secureTextEntry
                        />
                        <AppButton
                            label="Salvar arquivo selecionado"
                            onPress={() => void handleSaveSelectedFile()}
                            loading={loadingId === selectedFile.name}
                            icon="💾"
                            gradient={['#F59E0B', '#F97316', '#F43F5E']}
                        />
                    </>
                )}
            </Card>

            <Card>
                <SectionHeader
                    icon="🗂️"
                    title="Certificados disponíveis"
                    subtitle="Gerencie os certificados locais e os já enviados."
                    color={Palette.amber}
                    softColor={Palette.amberSoft}
                    action={<Badge label={String(localCertificates.length + certificates.filter((certificate) => !certificate.localFileName).length)} tone="warning" />}
                />

                <View style={styles.list}>
                    {localCertificates.map((localCertificate) => {
                        const configured = certificates.find((certificate) => certificate.localFileName === localCertificate.name);
                        const editing = editingId === localCertificate.name;
                        const loading = loadingId === localCertificate.name;

                        return (
                            <View key={localCertificate.name} style={styles.card}>
                                <View style={styles.cardHeader}>
                                    <View style={styles.cardTitleContainer}>
                                        <View style={styles.certIconTile}>
                                            <Text style={styles.certIcon}>📜</Text>
                                        </View>
                                        <View style={styles.cardTitleCopy}>
                                            <Text style={styles.cardTitle}>{localCertificate.name}</Text>
                                            <Badge
                                                label={configured ? `Status: ${configured.status}` : 'Ainda não configurado'}
                                                tone={configured ? (configured.status === 'active' ? 'success' : 'info') : 'warning'}
                                            />
                                        </View>
                                    </View>
                                    <ActionPill
                                        label={editing ? 'Fechar' : 'Editar'}
                                        icon={editing ? '✕' : '✏️'}
                                        color={Palette.indigo}
                                        softColor={Palette.indigoSoft}
                                        onPress={() => setEditingId(editing ? null : localCertificate.name)}
                                    />
                                </View>

                                {configured && (() => {
                                    const client = clients.find((item) => item.id === configured.clientId);
                                    const clientName = configured.clientName ?? client?.legalName;
                                    const clientCnpj = configured.clientCnpj ?? client?.cnpj;
                                    return (
                                        <View style={styles.infoBox}>
                                            <Text style={styles.cardClient}>
                                                Cliente: {clientName ?? 'Não identificado'}
                                                {clientCnpj ? ` (${clientCnpj})` : ''}
                                            </Text>
                                            <Text style={styles.cardDetails}>
                                                Validade: {new Date(configured.expiresAt).toLocaleDateString()}
                                            </Text>
                                        </View>
                                    );
                                })()}

                                {configured && renderClientSelector(configured)}

                                {editing && (
                                    <View style={styles.editor}>
                                        <TextField
                                            label="Senha do certificado"
                                            value={passwords[localCertificate.name] ?? ''}
                                            onChangeText={(value) =>
                                                setPasswords((current) => ({ ...current, [localCertificate.name]: value }))
                                            }
                                            placeholder="Digite a senha do arquivo"
                                            secureTextEntry
                                        />
                                        <AppButton
                                            label={loading ? 'Salvando...' : configured ? 'Atualizar certificado' : 'Salvar certificado'}
                                            onPress={() => void handleSaveLocal(localCertificate)}
                                            loading={loading}
                                            icon="💾"
                                            gradient={['#F59E0B', '#F97316', '#F43F5E']}
                                        />
                                    </View>
                                )}
                            </View>
                        );
                    })}

                    {certificates
                        .filter((certificate) => !certificate.localFileName)
                        .map((certificate) => (
                            <View key={certificate.id} style={styles.card}>
                                <View style={styles.cardHeader}>
                                    <View style={styles.cardTitleContainer}>
                                        <LinearGradient colors={['#F59E0B', '#F43F5E']} style={styles.certIconTile}>
                                            <Text style={styles.certIcon}>🔐</Text>
                                        </LinearGradient>
                                        <View style={styles.cardTitleCopy}>
                                            <Text style={styles.cardTitle}>{certificate.subject ?? 'Certificado personalizado'}</Text>
                                            <Badge label={`Status: ${certificate.status}`} tone="success" />
                                        </View>
                                    </View>
                                </View>
                                <View style={styles.infoBox}>
                                    <Text style={styles.cardClient}>
                                        Cliente: {certificate.clientName ?? 'Não identificado'}
                                        {certificate.clientCnpj ? ` (${certificate.clientCnpj})` : ''}
                                    </Text>
                                    <Text style={styles.cardDetails}>
                                        Validade: {new Date(certificate.expiresAt).toLocaleDateString()}
                                    </Text>
                                </View>
                                {renderClientSelector(certificate)}
                            </View>
                        ))}
                </View>
            </Card>

            {errorMessage && (
                <View style={styles.error}>
                    <Text style={styles.errorText}>⚠️ {errorMessage}</Text>
                </View>
            )}

            <AppButton
                label="Limpar certificados salvos"
                variant="danger"
                icon="🧹"
                onPress={handleClear}
            />
        </Screen>
    );
}

const styles = StyleSheet.create({
    pressed: {
        opacity: 0.86,
        transform: [{ scale: 0.99 }],
    },
    clientForm: {
        gap: 12,
        padding: 14,
        borderRadius: 18,
        backgroundColor: Palette.orangeSoft,
        borderWidth: 1,
        borderColor: '#FFE0BF',
    },
    list: {
        gap: 12,
    },
    card: {
        padding: 14,
        borderRadius: 18,
        backgroundColor: Palette.surfaceMuted,
        borderWidth: 1,
        borderColor: Palette.border,
        gap: 12,
    },
    cardHeader: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        justifyContent: 'space-between',
        gap: 12,
    },
    cardTitleContainer: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
    },
    cardTitleCopy: {
        flex: 1,
        gap: 5,
    },
    certIconTile: {
        width: 40,
        height: 40,
        borderRadius: 13,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: Palette.amberSoft,
    },
    certIcon: {
        fontSize: 19,
        lineHeight: 25,
    },
    cardTitle: {
        color: Palette.ink,
        fontSize: 15,
        fontWeight: '800',
    },
    infoBox: {
        gap: 3,
        backgroundColor: Palette.surface,
        borderRadius: 12,
        paddingHorizontal: 12,
        paddingVertical: 9,
        borderWidth: 1,
        borderColor: Palette.border,
    },
    cardClient: {
        color: Palette.indigo,
        fontSize: 13,
        fontWeight: '800',
    },
    cardDetails: {
        color: Palette.inkSoft,
        fontSize: 13,
    },
    associationBox: {
        gap: 10,
        padding: 12,
        borderRadius: 16,
        backgroundColor: Palette.surface,
        borderWidth: 1,
        borderColor: Palette.border,
    },
    associationLabel: {
        fontSize: 13,
        fontWeight: '800',
        color: Palette.ink,
    },
    clientList: {
        gap: 8,
    },
    clientOption: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        borderWidth: 1.5,
        borderColor: Palette.border,
        borderRadius: 14,
        padding: 12,
        backgroundColor: Palette.surface,
    },
    clientOptionSelected: {
        borderColor: Palette.orange,
        backgroundColor: Palette.orangeSoft,
    },
    radio: {
        width: 18,
        height: 18,
        borderRadius: 999,
        borderWidth: 2,
        borderColor: Palette.borderStrong,
        alignItems: 'center',
        justifyContent: 'center',
    },
    radioSelected: {
        borderColor: Palette.orange,
    },
    radioDot: {
        width: 8,
        height: 8,
        borderRadius: 999,
        backgroundColor: Palette.orange,
    },
    clientOptionText: {
        flex: 1,
        color: Palette.ink,
        fontSize: 13,
        fontWeight: '600',
    },
    clientOptionTextSelected: {
        fontWeight: '800',
    },
    emptyInline: {
        backgroundColor: Palette.surfaceMuted,
        borderRadius: 14,
        padding: 14,
    },
    emptyInlineText: {
        color: Palette.inkSoft,
        fontSize: 13,
        lineHeight: 19,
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
        backgroundColor: Palette.roseSoft,
        borderColor: Palette.rose,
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
    editor: {
        gap: 12,
    },
    error: {
        padding: 14,
        borderRadius: 16,
        backgroundColor: Palette.dangerSoft,
        borderWidth: 1,
        borderColor: '#FFD1D1',
    },
    errorText: {
        color: Palette.danger,
        fontSize: 13,
        fontWeight: '600',
    },
});
